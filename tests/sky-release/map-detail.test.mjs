import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {layoutMapPlaces,validatePlaceRows,validateBasemap,clampView,landmarks} from '../../research-tools/sky/location-core.mjs';
const base=new URL('../../research-tools/sky/',import.meta.url);
const cities=[...landmarks,...Array.from({length:8},(_,i)=>validatePlaceRows(JSON.parse(gunzipSync(fs.readFileSync(new URL('places-v1/cities-'+i+'.json.gz',base)))))).flat()];
const ros=cities.find(p=>p.id===5488441);
test('detailed modern basemap is bounded, hash checked and contains valid geography layers only',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('map-v2/manifest.json',base))),raw=fs.readFileSync(new URL('map-v2/world.json.gz',base)),decoded=gunzipSync(raw);
 assert.equal(manifest.bytes,raw.length);assert.equal(manifest.uncompressedBytes,decoded.length);assert.equal(createHash('sha256').update(raw).digest('hex'),manifest.sha256);
 const p=validateBasemap(JSON.parse(decoded));assert.equal(Object.keys(p).length,5);for(const d of Object.values(p))assert.match(d,/^M[MLZ0-9.,]+$/);
 assert.throws(()=>validateBasemap({version:2,paths:{...p,land:'<script>bad</script>'}}),/Invalid map path/);
});
test('Roswell map has selected city, neighboring towns and accessible nearby options at phone sizes',()=>{
 for(const width of [270,320,800]){
  const view=clampView(ros.lon+180,90-ros.lat,8),r=layoutMapPlaces(cities,view,width,width/2,ros.id);
  assert.ok(r.labels.some(l=>l.place.id===ros.id));assert.ok(r.labels.length>=5);
  assert.ok(r.labels.some(l=>['Alamogordo','Hobbs','Ruidoso','Artesia'].includes(l.name)));
  assert.equal(r.nearby[0].id,ros.id);assert.equal(r.nearby.length,6);
  for(const row of r.labels){assert.ok(Math.abs(row.fontSize*r.scale-(row.chosen?13:12))<1e-9);assert.ok(row.box.x>=0&&row.box.y>=0&&row.box.x+row.box.w<=width&&row.box.y+row.box.h<=width/2);}
  for(let i=0;i<r.labels.length;i++)for(let j=i+1;j<r.labels.length;j++){
   const a=r.labels[i].box,b=r.labels[j].box;
   assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
  }
 }
});
test('world view and Belfast local zoom render relevant labels without off-map positions',()=>{
 const world=layoutMapPlaces(cities,clampView(180,90,360),320,160);assert.ok(world.labels.length>5);
 const b=cities.find(p=>p.id===2655984),view=clampView(b.lon+180,90-b.lat,2);
 const r=layoutMapPlaces(cities,view,320,160,b.id);
 assert.ok(r.labels.some(l=>l.place.id===b.id));assert.ok(r.labels.some(l=>l.place.name!=='Belfast'));
 for(const l of r.labels){assert.ok(l.x>=view.x&&l.x<=view.x+view.w&&l.y>=view.y&&l.y<=view.y+view.h);}
 assert.deepEqual(layoutMapPlaces(cities,view,0,0).labels,[]);
});
