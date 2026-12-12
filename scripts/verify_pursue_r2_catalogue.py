import concurrent.futures as cf
import json, pathlib, re, urllib.request as ur, urllib.parse as up
from collections import Counter
BASE="https://uap-evidence.boyddigitalstudios.workers.dev"
OUT=pathlib.Path("release09-acquisition");OUT.mkdir(exist_ok=True)
def get(url, headers=None):
    return ur.urlopen(ur.Request(url,headers={"User-Agent":"DisclosureDesk evidence verification/1.0",**(headers or {})}),timeout=25)
def main():
    files=[];seen=set();cursor=None
    for _ in range(20):
        with get(BASE+"/catalogue"+("?"+up.urlencode({"cursor":cursor}) if cursor else "")) as r:
            assert r.status==200
            page=json.load(r)
        for f in page["files"]:
            assert isinstance(f["key"],str) and f["key"] not in seen
            assert isinstance(f["bytes"],int) and f["bytes"]>0
            url=up.urlsplit(f["url"])
            assert url.scheme=="https" and url.netloc==up.urlsplit(BASE).netloc and url.path=="/file" and up.parse_qs(url.query)=={"key":[f["key"]]}
            assert f["name"]==f["key"].split("/")[-1]
            seen.add(f["key"]);files.append(f)
        cursor=page.get("nextCursor")
        if not cursor:break
    else:raise ValueError("Catalogue pagination exceeds limit")
    assert files
    def probe(f):
        try:
            with ur.urlopen(ur.Request(f["url"],method="HEAD",headers={"Origin":"https://uapdisclosuredesk.com"}),timeout=25) as r:
                assert r.status==200 and int(r.headers["Content-Length"])==f["bytes"]
                assert r.headers.get("Access-Control-Allow-Origin")=="*"
                mime=r.headers["Content-Type"]
            with get(f["url"],{"Range":"bytes=0-31"}) as r:
                assert r.status==206 and r.headers["Content-Range"]==f"bytes 0-{min(31,f['bytes']-1)}/{f['bytes']}"
                b=r.read(32)
                assert len(b)==min(32,f["bytes"])
                ext=f["name"].rsplit(".",1)[-1].lower()
                if ext=="pdf":assert b.startswith(b"%PDF-")
                if ext in ("mp4","m4v","mov"):assert b[4:8] in (b"ftyp",b"moov",b"mdat",b"wide",b"free")
            return {**f,"mime":mime,"verified":True}
        except Exception as e:return {**f,"verified":False,"error":str(e)}
    with cf.ThreadPoolExecutor(max_workers=6) as ex:results=list(ex.map(probe,files))
    (OUT/"r2-catalogue.json").write_text(json.dumps(results,indent=2))
    print("CATALOGUE",len(results),"files",sum(f["bytes"] for f in results),"bytes",dict(Counter(f["name"].rsplit(".",1)[-1].lower() for f in results)),flush=True)
    for f in results:print("R2_RECORD "+json.dumps(f,separators=(",",":")),flush=True)
    print("VERIFIED",sum(f["verified"] for f in results),"of",len(results),flush=True)
    assert all(f["verified"] for f in results),"Some files failed access/format verification"
if __name__=="__main__":main()
