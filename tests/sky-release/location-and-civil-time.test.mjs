import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {landmarks,validatePlaceRows,searchPlaces,resolveTime,fieldsAtUTC,clampView,mapCoords,sourceRowContext} from '../../research-tools/sky/location-core.mjs';
const dir=new URL('../../research-tools/sky/places-v1/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));
test('fixed local gazetteer shards validate, are bounded and match the original manifest',()=>{
 const records=[],ids=new Set();
 for(const f of manifest.shards){const gz=fs.readFileSync(new URL(f.file,dir));assert.equal(gz.length,f.bytes);assert.equal(createHash('sha256').update(gz).digest('hex'),f.sha256);const decoded=gunzipSync(gz);assert.equal(decoded.length,f.uncompressedBytes);assert.ok(decoded.length<2_000_000);const shard=validatePlaceRows(JSON.parse(decoded));assert.equal(shard.length,f.rows);for(const r of shard){assert.ok(!ids.has(r.id));ids.add(r.id);records.push(r);}}
 assert.equal(ids.size,70200);assert.equal(manifest.rows,70200);assert.equal(manifest.shards.length,8);
 const places=[...landmarks,...records];
 const b=searchPlaces(places,'Belfast United Kingdom');assert.equal(b[0].id,2655984);assert.equal(b[0].zone,'Europe/London');
 const ros=searchPlaces(places,'Roswell');assert.ok(ros.some(p=>p.id===5488441));assert.ok(ros.some(p=>p.id===4219934));
 assert.equal(searchPlaces(places,'Roswell New Mexico')[0].id,5488441);
 assert.equal(searchPlaces(places,'Trans-en-Provence')[0].id,2972058);
 assert.equal(searchPlaces(places,'Rendlesham Forest')[0].id,'rendlesham-forest-visitor');
 assert.deepEqual(searchPlaces(places,'zzzzzzzzzzzzzzzzzzzzz'),[]);
});
test('historic local time and UTC conversions, half-hour and quarter-hour offsets',()=>{
 assert.equal(resolveTime('1980-12-26','03:00','local','Europe/London').utc,'1980-12-26T03:00:00.000Z');
 assert.equal(resolveTime('1980-07-26','03:00','local','Europe/London').utc,'1980-07-26T02:00:00.000Z');
 assert.equal(resolveTime('2000-01-01','00:15','local','Asia/Kathmandu').utc,'1999-12-31T18:30:00.000Z');
 assert.equal(resolveTime('2000-01-01','00:15','local','Australia/Adelaide').utc,'1999-12-31T13:45:00.000Z');
 assert.equal(resolveTime('1947-07-08','12:00','local','America/Denver').uncertain,true);
 assert.equal(resolveTime('1947-07-08','12:00','utc','').uncertain,false);
 assert.throws(()=>resolveTime('2024-02-30','10:00','utc',''),/valid observation/);
 assert.throws(()=>resolveTime('2024-02-29','','utc',''),/date and time/);
 assert.throws(()=>resolveTime('2024-02-29','10:00','local','bad/timezone'),/time zone/);
});
test('nonexistent and repeated local times never silently pick an instant; stepping preserves fold',()=>{
 const gap=resolveTime('2024-03-31','01:30','local','Europe/London');assert.equal(gap.utc,null);assert.equal(gap.candidates.length,0);
 const fold=resolveTime('2024-10-27','01:30','local','Europe/London');assert.equal(fold.utc,null);assert.deepEqual(fold.candidates,['2024-10-27T00:30:00.000Z','2024-10-27T01:30:00.000Z']);
 assert.equal(resolveTime('2024-10-27','01:30','local','Europe/London',fold.candidates[1]).utc,fold.candidates[1]);
 const after=fieldsAtUTC('2024-10-27T01:00:00Z','local','Europe/London');assert.equal(after.time,'01:00:00');assert.equal(resolveTime(after.date,after.time,'local','Europe/London',after.choice).utc,'2024-10-27T01:00:00.000Z');
 assert.equal(resolveTime('2011-12-30','12:00','local','Pacific/Apia').utc,null);
});
test('map projection clamps poles and date line, avoids off-world viewport',()=>{
 assert.deepEqual(mapCoords(0,0),{lat:90,lon:-180});assert.deepEqual(mapCoords(360,180),{lat:-90,lon:180});
 assert.deepEqual(mapCoords(180,90),{lat:0,lon:0});assert.deepEqual(clampView(180,90,360),{x:0,y:0,w:360,h:180});
 const edge=clampView(360,180,4);assert.equal(edge.x+edge.w,360);assert.equal(edge.y+edge.h,180);
 assert.equal(clampView(180,90,0).w,.25);
});
test('reviewed source rows expose only source-supported reported day and locality, never guessed time or coordinates',()=>{
 const registry=JSON.parse(fs.readFileSync(new URL('../../data/source-row-geography.json',import.meta.url)));
 let count=0;for(const r of registry.rows){const c=sourceRowContext(r.id,registry);if(!c)continue;count++;assert.equal(c.localDate,r.eventDate);assert.equal(c.placeQuery,r.locality);assert.equal(c.country,'GB');assert.equal(c.source,r.source);assert.equal('lat' in c,false);assert.equal('time' in c,false)}
 assert.equal(count,208);assert.equal(sourceRowContext('unknown',registry),null);
 assert.equal(sourceRowContext('x',{rows:[{...registry.rows[0],id:'x',source:'javascript:alert(1)'}]}),null);
});
test('pre-1970 local-time uncertainty and coordinate precision carry into private exports',async()=>{
 const {snapshot,predict,prepare}=await import('../../research-tools/sky/sky-core.mjs');
 const r=predict(prepare([]),{latitude:33.3944,longitude:-104.5249,heightM:0,utc:'1947-07-08T12:00:00Z'});
 r.researchBasis={position:'approximate locality centre',timeBasis:'local civil time converted using browser timezone rules',historicalTimeUncertain:true,zone:'America/Denver'};
 const hidden=snapshot(r),shared=snapshot(r,{includeLocation:true});
 assert.equal(hidden.observationBasis.position,'approximate locality centre');assert.equal(hidden.observationBasis.historicalTimeUncertain,true);assert.equal('observer' in hidden,false);assert.equal('timeZone' in hidden.observationBasis,false);
 assert.equal(shared.observationBasis.timeZone,'America/Denver');assert.equal(shared.observer.longitude,-104.5249);
});
