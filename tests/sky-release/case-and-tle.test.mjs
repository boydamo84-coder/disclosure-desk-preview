import test from 'node:test';
import assert from 'node:assert/strict';
import bridge from '../../research-tools/sky/case-context.js';
import {prepareTle,prepareFile,predict,tleChecksum} from '../../research-tools/sky/sky-core.mjs';
const a='1 00005U 58002B   00179.78495062  .00000023  00000-0  28098-4 0  4753';
const b='2 00005  34.2682 348.7242 1859667 331.7664  19.3264 10.82419157413667';
const obs={latitude:0,longitude:150,heightM:0,utc:'2000-06-27T18:50:20Z'};
const withChecksum=s=>{const t=s.slice(0,68);return t+[...t].reduce((n,c)=>n+(/\d/.test(c)?Number(c):c==='-'?1:0),0)%10};
test('reviewed pilot contexts are distinct and not exact UTC or coordinates',()=>{
 const ids=['featured-rendlesham-1980','featured-nimitz-2004','featured-roswell-1947','featured-jal-1628','featured-trans-en-provence-1981'];
 for(const id of ids){const c=bridge.fromHash('#case='+id);assert.equal(c.reviewed,true);assert.match(c.source,/^https:\/\//);assert.equal(c.utc,undefined);assert.equal(c.latitude,undefined);assert.equal(c.longitude,undefined);}
 assert.equal(bridge.context(ids[2]).preSpaceAge,true);assert.equal(bridge.context(ids[4]).localDate,'1981-01-08');
});
test('unknown and document dated archive cases never auto-fill time/location',()=>{
 const r={id:'r01-something',title:'Private name',year:2026,documentYear:2006,lat:10,lon:20,pursue:true};
 const h=bridge.href(r);assert.equal(h,'/research-tools/sky/what-was-in-the-sky.html#case=r01-something');
 assert.deepEqual(bridge.fromHash(h.split('#')[1]),{id:r.id,reviewed:false});
});
test('private witness flags and malformed identifiers are refused',()=>{
 for(const r of [{id:'ok',isWitness:true},{id:'ok',witnessId:'x'},{id:'ok',private:true},{id:'x?lat=1'},{id:'<script>'},{id:'../a'},{id:''}])assert.equal(bridge.href(r),null);
 for(const hash of ['#case=a&lat=1','#case=a&case=b','#case=%3Cscript%3E','#case=../a','#payload=x'])assert.equal(bridge.fromHash(hash),null);
});
test('2LE and named 3LE both import and predict',()=>{
 assert.equal(tleChecksum(a),true);assert.equal(tleChecksum(b),true);
 for(const input of [a+'\n'+b,'0 VANGUARD 1\r\n'+a+'\r\n'+b]){const cat=prepareFile(input);assert.equal(cat.format,'TLE');assert.equal(cat.entries.length,1);const r=predict(cat,obs);assert.equal(r.above.length,1);assert.ok(r.above[0].elevation>89);assert.equal(r.above[0].id,'5');assert.ok(Math.abs(r.above[0].rangeKm-782.7)<1);}
});
test('checksum and mismatched identification checks',()=>{
 const bad=a.slice(0,68)+((Number(a[68])+1)%10);
 assert.equal(prepareTle(bad+'\n'+b).invalid,1);
 assert.equal(prepareTle(a+'\n'+withChecksum(b.replace('00005','00006'))).invalid,1);
});
test('epoch range, angle, type, malformed lines fail closed',()=>{
 for(const x of [withChecksum(a.slice(0,20)+'367.00000000'+a.slice(32)),withChecksum(a.slice(0,62)+'4'+a.slice(63))])assert.equal(prepareTle(x+'\n'+b).invalid,1);
 const badIncl=withChecksum(b.slice(0,8)+'181.0000'+b.slice(16));assert.equal(prepareTle(a+'\n'+badIncl).invalid,1);
 for(const text of [a,b,'arbitrary text','',a+'\n'+a]){if(text==='')assert.throws(()=>prepareFile(text));else assert.throws(()=>prepareTle(text));}
});
test('legacy data deduplicates and excludes future and stale records',()=>{
 const c=prepareTle(a+'\n'+b+'\n'+a+'\n'+b);assert.equal(c.invalid,1);assert.equal(c.entries.length,1);
 for(const utc of ['2000-06-27T18:50:19Z','2000-06-29T18:50:20Z'])assert.equal(predict(c,{...obs,utc}).hasCoverage,false);
});
test('OMM parser remains available',()=>assert.deepEqual(prepareFile('[]'),{entries:[],invalid:0,inputCount:0,format:'OMM JSON'}));

test('local date boundary does not create false precision; unrelated dates and pre-satellite event rejected as associations',()=>{
 const c=bridge.context('featured-trans-en-provence-1981');
 assert.equal(bridge.timeCompatibility(c,'1981-01-07T13:00:00Z'),'within-reported-period');
 assert.equal(bridge.timeCompatibility(c,'1981-01-09T01:00:00Z'),'within-reported-period');
 assert.equal(bridge.timeCompatibility(c,'1981-01-10T00:00:00Z'),'outside');
 assert.equal(bridge.timeCompatibility(bridge.context('featured-roswell-1947'),'1947-07-07T12:00:00Z'),'outside');
 assert.equal(bridge.timeCompatibility(bridge.context('r01-unknown'),'2000-06-27T18:50:20Z'),'unknown');
});
