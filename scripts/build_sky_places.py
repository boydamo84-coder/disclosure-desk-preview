"""Offline builder: GeoNames cities5000 + admin codes (CC BY 4.0), Natural Earth land (public domain)."""
import csv, gzip, hashlib, json, math, pathlib, sys, zipfile
src=pathlib.Path(sys.argv[1]); out=pathlib.Path(__file__).resolve().parents[1]/"research-tools/sky/places-v1";out.mkdir(exist_ok=True)
def load_codes(name):
    with (src/name).open(encoding="utf8") as f:return {r[0]:r[1] for r in csv.reader(f,delimiter="\t") if len(r)>=2}
a1,a2=load_codes("admin1CodesASCII.txt"),load_codes("admin2Codes.txt")
with zipfile.ZipFile(src/"cities5000.zip") as z:
    names=z.namelist();assert names==["cities5000.txt"] and z.getinfo(names[0]).file_size<30_000_000
    text=z.read(names[0]).decode("utf8")
rows=[]
for r in csv.reader(text.splitlines(),delimiter="\t"):
    if len(r)!=19 or r[6]!="P" or not r[1] or not r[8] or not r[17]:continue
    lat,lon=float(r[4]),float(r[5])
    if not (-90<=lat<=90 and -180<=lon<=180):continue
    # Keep readable names, region labels and source ID. No alternate-name bulk or private addresses.
    region=a1.get(r[8]+"."+r[10],"");district=a2.get(r[8]+"."+r[10]+"."+r[11],"")
    rows.append([int(r[0]),r[1],r[2] if r[2]!=r[1] else "",r[8],region,district,round(lat,4),round(lon,4),r[17],int(r[14] or 0)])
rows.sort(key=lambda r:r[0]);assert len({r[0] for r in rows})==len(rows)
shards=[]
for i in range(8):
    chunk=rows[i*9000:(i+1)*9000]
    assert chunk
    raw=json.dumps(chunk,ensure_ascii=False,separators=(",",":")).encode()
    data=gzip.compress(raw,compresslevel=9,mtime=0);name=f"cities-{i}.json.gz"
    (out/name).write_bytes(data)
    shards.append({"file":name,"rows":len(chunk),"bytes":len(data),"uncompressedBytes":len(raw),"sha256":hashlib.sha256(data).hexdigest()})
assert sum(x["rows"] for x in shards)==len(rows)
# Equirectangular geometry; coarse geographic land shape, not a street-level or historical political map.
land=json.loads((src/"land.geojson").read_text());parts=[]
for f in land["features"]:
    g=f["geometry"]; polygons=g["coordinates"] if g["type"]=="MultiPolygon" else [g["coordinates"]]
    for polygon in polygons:
        path=""
        for ring in polygon:
            path+="M"+"L".join(f"{lon+180:.3f},{90-lat:.3f}" for lon,lat,*_ in ring)+"Z"
        parts.append(f'<path d="{path}" fill-rule="evenodd"/>')
svg='<svg xmlns="http://www.w3.org/2000/svg" width="360" height="180" viewBox="0 0 360 180"><g fill="#27475a" stroke="#49687c" stroke-width=".15">'+"".join(parts)+'</g></svg>'
(out/"world-land.svg").write_text(svg)
manifest={"version":1,"placeSource":"https://download.geonames.org/export/dump/","licence":"CC BY 4.0","adaptation":"Selected populated places; reduced fields; administrative labels joined; coordinates rounded to four decimal places; reformatted and compressed.","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","mapSource":"https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/","mapLicence":"Public domain","retrieved":"2026-12-07","rows":len(rows),"columns":["GeoNames ID","name","ASCII alternative","country ISO","admin1","admin2","latitude","longitude","IANA timezone","population"],"sourceSha256":{n:hashlib.sha256((src/n).read_bytes()).hexdigest() for n in ["cities5000.zip","admin1CodesASCII.txt","admin2Codes.txt","land.geojson"]},"shards":shards}
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("Places:",len(rows),"compressed bytes:",sum(x["bytes"] for x in shards),"map bytes:",len(svg.encode()))
