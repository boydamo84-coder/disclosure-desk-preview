import test from 'node:test';
import assert from 'node:assert/strict';
import * as sat from '../../research-tools/sky/vendor/satellite-js/index.mjs';
import {prepare,predict,parseObservation,polar,separation,snapshot} from '../../research-tools/sky/sky-core.mjs';
const fixture={OBJECT_NAME:'VANGUARD 1 (verification fixture)',NORAD_CAT_ID:5,EPOCH:'2000-06-27T18:50:19.733Z',INCLINATION:34.2682,RA_OF_ASC_NODE:348.7242,ECCENTRICITY:0.1859667,ARG_OF_PERICENTER:331.7664,MEAN_ANOMALY:19.3264,MEAN_MOTION:10.82419157,BSTAR:0.000028098,MEAN_MOTION_DOT:0.00000023,MEAN_MOTION_DDOT:0};
const obs={latitude:0,longitude:150,heightM:0,utc:'2000-06-27T18:50:20Z'};
const near=(a,b,e)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b} within ${e}`);
test('Vallado SGP4 reference position at epoch and 360 minutes',()=>{
 const rec=sat.twoline2satrec('1 00005U 58002B   00179.78495062  .00000023  00000-0  28098-4 0  4753','2 00005  34.2682 348.7242 1859667 331.7664  19.3264 10.82419157413667');
 const published=[[0,7022.46529266,-1400.08296755,0.03995155],[360,-7154.03120202,-3783.17682504,-3536.19412294]];
 for(const [t,x,y,z] of published){const p=sat.sgp4(rec,t).position;near(p.x,x,0.00001);near(p.y,y,0.00001);near(p.z,z,0.00001);}
});
test('OMM produces nearby overhead candidate',()=>{
 const a=predict(prepare([fixture]),obs);
 assert.equal(a.above.length,1);assert.equal(a.errors,0);assert.equal(a.above[0].id,'5');
 assert.ok(a.above[0].elevation>89);near(a.above[0].rangeKm,782.7,1);
});
test('opposite longitude is below horizon',()=>{const r=predict(prepare([fixture]),{...obs,longitude:-30});assert.equal(r.above.length,0);assert.equal(r.below,1);assert.equal(r.hasCoverage,true);});
test('stale and future elements excluded',()=>{
 const c=prepare([fixture]);
 for(const utc of ['2000-06-29T18:50:20Z','2000-06-27T18:50:19Z']){const r=predict(c,{...obs,utc});assert.equal(r.epochExcluded,1);assert.equal(r.hasCoverage,false);}
});
test('newest eligible epoch only; duplicate numeric ID canonicalized',()=>{
 const c=prepare([fixture,{...fixture,NORAD_CAT_ID:'00005'},{...fixture,EPOCH:'2000-06-27T17:50:19.733Z'}]);
 assert.equal(c.invalid,1);assert.equal(c.entries.length,2);const r=predict(c,obs);assert.equal(r.uniqueUsable,1);
 assert.equal(r.above[0].epoch,fixture.EPOCH);
});
test('malformed orbit and incompatible reference systems rejected',()=>{
 const bad=[null,{}, {...fixture,NORAD_CAT_ID:'<script>'},{...fixture,EPOCH:'2000-02-31T02:00:00Z'},{...fixture,ECCENTRICITY:2},{...fixture,REF_FRAME:'ITRF'},{...fixture,MEAN_MOTION:''},{...fixture,TIME_SYSTEM:'TAI'}];
 const c=prepare(bad);assert.equal(c.entries.length,0);assert.equal(c.invalid,bad.length);
 assert.throws(()=>prepare({}));assert.throws(()=>prepare(Array(20001)));
});
test('coordinate/time/range validation',()=>{
 for(const patch of [{latitude:''},{latitude:91},{longitude:181},{heightM:9001},{utc:'2000-02-31T00:00:00Z'},{utc:'2000-06-27T18:50'},{azimuth:12},{azimuth:360,elevation:90}])assert.throws(()=>parseObservation({...obs,...patch}));
});
test('true-north projection and separation incl azimuth wrap and zenith',()=>{
 const n=polar(0,0),e=polar(90,0),s=polar(180,0),w=polar(270,0),z=polar(1,90);
 near(n.y,-100,1e-8);near(e.x,100,1e-8);near(s.y,100,1e-8);near(w.x,-100,1e-8);near(Math.hypot(z.x,z.y),0,1e-8);
 near(separation({azimuth:359,elevation:0},{azimuth:1,elevation:0}),2,1e-8);
 near(separation({azimuth:0,elevation:90},{azimuth:180,elevation:90}),0,1e-6);
});
test('target angular separation returned; default snapshot excludes location',()=>{
 const r=predict(prepare([fixture]),{...obs,azimuth:0,elevation:90});
 assert.ok(r.above[0].separation<1);
 const out=snapshot(r);assert.equal('observer' in out,false);assert.equal(snapshot(r,{includeLocation:true}).observer.longitude,150);
 assert.ok(out.caution.includes('not observed objects'));
});
test('repeated independent calculations are deterministic',()=>{
 const c=prepare([fixture]);assert.deepEqual(predict(c,obs),predict(c,obs));
});
test('adjusting date, time and location changes predictions without carrying state',()=>{
 const c=prepare([fixture]),initial=predict(c,obs);
 const shifted=predict(c,{...obs,utc:'2000-06-27T18:51:20Z'});
 assert.equal(shifted.utc,'2000-06-27T18:51:20.000Z');
 assert.notEqual(initial.above[0].azimuth,shifted.above[0].azimuth);
 assert.notEqual(initial.above[0].elevation,shifted.above[0].elevation);
 assert.equal(predict(c,{...obs,latitude:0,longitude:-30}).above.length,0);
 assert.deepEqual(predict(c,obs),initial);
});
