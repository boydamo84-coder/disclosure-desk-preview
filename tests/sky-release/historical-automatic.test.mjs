import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createRequire} from 'node:module';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {predictCelestial,prepareFile,predict,prepare,SPACE_AGE} from '../../research-tools/sky/sky-core.mjs';
const require=createRequire(import.meta.url),engine=require('../../research-tools/sky/vendor/astronomy-engine/astronomy.browser.min.js');
const directory=new URL('../../research-tools/sky/history-v1/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',directory)));
const obs={latitude:51.4779,longitude:0,heightM:0,utc:'1947-07-08T12:00:00Z'};
test('historical celestial positions independently compared with JPL Horizons',()=>{
 const r=predictCelestial(obs,engine);assert.equal(r.available,true);assert.equal(r.objects.length,9);
 for(const [name,az,el] of [['Sun',177.709877,61.054673],['Moon',287.507075,-29.348658],['Venus',209.080289,59.269635]]){
  const b=r.objects.find(x=>x.title===name);assert.ok(Math.abs(b.azimuth-az)<.02,name);assert.ok(Math.abs(b.elevation-el)<.02,name);
 }
 assert.equal(predictCelestial({...obs,utc:'1899-12-31T23:59:59Z'},engine).available,false);
 assert.equal(predictCelestial({...obs,utc:'2101-01-01T00:00:00Z'},engine).available,false);
});
test('cache shards match exact manifest, date bounds, validated TLEs and size limits',()=>{
 let count=0;const seen=new Set();
 for(const [year,m] of Object.entries(manifest.years)){
  const b=fs.readFileSync(new URL(m.file,directory));assert.equal(b.length,m.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),m.sha256);
  const raw=gunzipSync(b);assert.ok(raw.length<1_000_000);const p=prepareFile(raw.toString());assert.equal(p.invalid,0);assert.equal(p.entries.length,m.records);
  for(const r of p.entries){assert.ok(r.epoch>=Date.UTC(Number(year),0,1)-86400000&&r.epoch<Date.UTC(Number(year)+1,0,1));seen.add(r.id+'|'+r.epoch)}
  count+=p.entries.length;
 }
 assert.equal(Object.keys(manifest.years).length,25);assert.equal(seen.size,44951);assert.equal(count,45069);
});
test('sample historical date and pre-Sputnik guard; Mir is excluded after reentry',()=>{
 const cat=prepareFile(gunzipSync(fs.readFileSync(new URL('1980.tle.gz',directory))).toString());
 const historical=predict(cat,{...obs,utc:'1980-12-26T12:00:00Z'});assert.ok(historical.uniqueUsable<=1);
 const mir=prepareFile(gunzipSync(fs.readFileSync(new URL('2001.tle.gz',directory))).toString());
 const only={...mir,entries:mir.entries.filter(r=>r.id==='16609')};
 assert.equal(predict(only,{...obs,utc:'2001-03-23T12:00:00Z'}).uniqueUsable,0);
 const bad={OBJECT_NAME:'fake',NORAD_CAT_ID:5,EPOCH:'1947-07-08T11:00:00Z',INCLINATION:34.2682,RA_OF_ASC_NODE:348.7242,ECCENTRICITY:.1859667,ARG_OF_PERICENTER:331.7664,MEAN_ANOMALY:19.3264,MEAN_MOTION:10.82419157,BSTAR:.000028098,MEAN_MOTION_DOT:.00000023,MEAN_MOTION_DDOT:0};
 assert.equal(prepare([bad]).entries.length,0);assert.equal(predict(cat,obs).uniqueUsable,0);assert.ok(Date.parse(obs.utc)<SPACE_AGE);
});
