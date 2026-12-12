import concurrent.futures as cf, csv, hashlib, io, json, pathlib, re, urllib.parse as up, urllib.request as ur
from bs4 import BeautifulSoup
OUT=pathlib.Path("release09-acquisition"); OUT.mkdir(exist_ok=True)
PORTAL="https://www.war.gov/Portals/1/Interactive/2026/UFO/uap-data.csv"
MIRROR="https://wherearethey.info/event/pursue-release-09-2026"
EXPECTED={*(f"DOW-UAP-D{i:03}" for i in range(214,278)),*(f"DOW-UAP-PR{i}" for i in range(171,174)),*(f"FAA-UAP-D{i:03}" for i in range(1,13)),"NARA-UAP-D001","NARA-UAP-D002"}
assert len(EXPECTED)==81
def get(url, maxbytes=100_000_000):
    req=ur.Request(url,headers={"User-Agent":"Mozilla/5.0 (compatible; DisclosureDesk research catalogue)"})
    with ur.urlopen(req,timeout=35) as r:
        b=r.read(maxbytes+1)
        if len(b)>maxbytes: raise ValueError("response exceeds acquisition limit")
        return b,r.geturl()
def official(url):
    p=up.urlsplit(url)
    return p.scheme=="https" and p.hostname in ("www.war.gov","war.gov","www.dvidshub.net","dvidshub.net") and not p.username and not p.password
def mirror_record(item):
    id,page=item
    raw,_=get(page,2_000_000); s=BeautifulSoup(raw,"html.parser")
    title=s.find("h1").get_text(" ",strip=True)
    if not title.startswith(id): raise ValueError("wrong record "+id)
    a=[a for a in s.select("a[href]") if official(up.urljoin(page,a["href"])) and ("Official file" in a.get_text(" ",strip=True) or "DVIDS" in a.get_text(" ",strip=True))]
    if len(a)!=1: raise ValueError("source ambiguity "+id)
    source=up.urljoin(page,a[0]["href"])
    agency={"DOW":"Department of War","FAA":"Federal Aviation Administration","NARA":"National Archives"}[id.split("-")[0]]
    # Keep mirror date/location as provided, rather than inferring date from title.
    subtitle=next((t.strip() for t in s.stripped_strings if t.startswith("Official record (PURSUE) ·")),"")
    fields=subtitle.split(" · ")
    return {"key":"r09-"+id.lower(),"identifier":id,"title":title.replace(" — ",", ",1),"release":9,"kind":"Audio" if "-PR" in id else "Document","agency":agency,"source":source,"date":fields[1] if len(fields)>1 else "","location":fields[2] if len(fields)>2 else "","virin":"","metadata_source":page}
def main():
    try:
        raw,final=get(PORTAL,5_000_000)
        if not official(final):raise ValueError("unexpected CSV host")
        rows=list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
        print("OFFICIAL CSV",len(rows),"headers",list(rows[0]),flush=True)
        if len(rows)>=602 and all(x.encode() in raw for x in EXPECTED):
            (OUT/"official-uap-data.csv").write_bytes(raw)
            print("OFFICIAL CSV SHA256",hashlib.sha256(raw).hexdigest(),flush=True)
    except Exception as e: print("Official CSV unavailable:",str(e),flush=True)
    raw,_=get(MIRROR,4_000_000); soup=BeautifulSoup(raw,"html.parser")
    links={}
    for a in soup.select("a[href]"):
        u=up.urljoin(MIRROR,a["href"]); p=up.urlsplit(u)
        if p.hostname!="wherearethey.info" or not p.path.startswith("/record/"):continue
        id=p.path.split("/")[-1].upper()
        if id in EXPECTED:links[id]=u
    assert set(links)==EXPECTED,(len(links),sorted(EXPECTED-set(links)))
    with cf.ThreadPoolExecutor(max_workers=8) as ex: records=list(ex.map(mirror_record,sorted(links.items())))
    assert len({r["source"] for r in records})==81
    (OUT/"release09-records.json").write_text(json.dumps({"release":9,"date":"2026-12-11","metadataSource":MIRROR,"records":records},indent=2,ensure_ascii=False))
    for r in records: print("RECORD "+json.dumps(r,ensure_ascii=False),flush=True)
    print("PASS 81 exact release IDs and official source URLs discovered; mirror-derived metadata",flush=True)
    def acquire(r):
        if r["kind"]!="Document":return {"identifier":r["identifier"],"status":"official audio page linked; media not downloaded","source":r["source"]}
        try:
            raw,final=get(r["source"])
            if not official(final) or not raw.startswith(b"%PDF-"):raise ValueError("not an official PDF response")
            (OUT/(r["identifier"]+".pdf")).write_bytes(raw)
            return {"identifier":r["identifier"],"status":"downloaded","bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest(),"source":r["source"]}
        except Exception as e:return {"identifier":r["identifier"],"status":"unavailable","reason":str(e),"source":r["source"]}
    with cf.ThreadPoolExecutor(max_workers=8) as ex: downloads=list(ex.map(acquire,records))
    (OUT/"download-manifest.json").write_text(json.dumps(downloads,indent=2))
    print("DOWNLOAD SUMMARY",sum(x["status"]=="downloaded" for x in downloads),"of 78 official PDFs; remaining recorded in manifest",flush=True)
if __name__=="__main__":main()
