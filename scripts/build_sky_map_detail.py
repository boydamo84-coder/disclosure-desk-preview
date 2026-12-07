"""Build the fixed, public-domain Natural Earth 1:50m basemap for the local sky map."""
import gzip, hashlib, json, pathlib, sys
src=pathlib.Path(sys.argv[1])
out=pathlib.Path(__file__).resolve().parents[1]/"research-tools/sky/map-v2"
out.mkdir(exist_ok=True)
layers={"land":"ne_50m_land","lakes":"ne_50m_lakes","rivers":"ne_50m_rivers_lake_centerlines","countries":"ne_50m_admin_0_boundary_lines_land","regions":"ne_50m_admin_1_states_provinces_lines"}
paths={}; provenance={}
# Round to about 100 m at equator for compact paths; source scale is much coarser.
def fmt(v):
    return f"{v:.3f}".rstrip("0").rstrip(".") or "0"
def part(points,closed):
    coords=[]
    for lon,lat,*_ in points:
        x,y=round(lon+180,3),round(90-lat,3)
        if not (0<=x<=360 and 0<=y<=180):raise ValueError("Off-world coordinate")
        if not coords or coords[-1]!=(x,y):coords.append((x,y))
    if closed and len(coords)>1 and coords[-1]==coords[0]:coords.pop()
    if len(coords)<(3 if closed else 2):return ""
    return "M"+"L".join(fmt(x)+","+fmt(y) for x,y in coords)+("Z" if closed else "")
for layer,name in layers.items():
    file=src/(name+".geojson"); raw=file.read_bytes(); data=json.loads(raw);parts=[]
    for feature in data["features"]:
        g=feature["geometry"];t=g["type"];c=g["coordinates"]
        if t=="Polygon":parts.extend(part(r,True) for r in c)
        elif t=="MultiPolygon":parts.extend(part(r,True) for p in c for r in p)
        elif t=="LineString":parts.append(part(c,False))
        elif t=="MultiLineString":parts.extend(part(line,False) for line in c)
        else:raise ValueError(t)
    paths[layer]="".join(parts)
    provenance[layer]={"file":file.name,"source":"https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/"+file.name,"sha256":hashlib.sha256(raw).hexdigest(),"features":len(data["features"])}
payload=json.dumps({"version":2,"paths":paths},separators=(",",":")).encode()
gz=gzip.compress(payload,compresslevel=9,mtime=0)
(out/"world.json.gz").write_bytes(gz)
manifest={"version":2,"source":"https://www.naturalearthdata.com/","licence":"Public domain","scale":"1:50 million; modern generalised geographic reference, not a street or historical boundary map; regional boundaries cover selected countries","adaptation":"Equirectangular geometry, three-decimal rounded coordinates, path layers and gzip; no provider requests from the browser.","retrieved":"2026-12-07","sources":provenance,"file":"world.json.gz","bytes":len(gz),"uncompressedBytes":len(payload),"sha256":hashlib.sha256(gz).hexdigest()}
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("map compressed",len(gz),"raw",len(payload), {k:len(v) for k,v in paths.items()})
