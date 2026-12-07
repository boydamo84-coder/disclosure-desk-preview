import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import bridge from '../../research-tools/sky/case-context.js';
import * as sky from '../../research-tools/sky/sky-core.mjs';
import * as locationCore from '../../research-tools/sky/location-core.mjs';
const html=fs.readFileSync(new URL('../../research-tools/sky/what-was-in-the-sky.html',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../../research-tools/sky/sky-ui.mjs',import.meta.url),'utf8').replace(/^import .*\n/gm,'');
const a='1 00005U 58002B   00179.78495062  .00000023  00000-0  28098-4 0  4753',b='2 00005  34.2682 348.7242 1859667 331.7664  19.3264 10.82419157413667';
function harness(hash=''){
 const make=()=>({textContent:'',value:'',hidden:false,checked:false,children:[],events:{},addEventListener(k,v){this.events[k]=v},setAttribute(){},append(...args){this.children.push(...args)},replaceChildren(){this.children=[]},click(){this.onclick?.()},requestSubmit(){this.events.submit({preventDefault(){}})}});
 const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],make()]));nodes.result.hidden=true;nodes.height.value='0';
 const blobs=[];
 const ctx={...sky,...locationCore,globalThis:null,DDHistoricalSky:bridge,location:{hash},document:{getElementById:id=>nodes[id],createElement:make,createElementNS:make},Blob:class{constructor(content){blobs.push(JSON.parse(content[0]))}},URL:{createObjectURL:()=> 'blob:local',revokeObjectURL(){}},setTimeout:fn=>fn()};ctx.globalThis=ctx;
 vm.runInNewContext(ui,ctx);return {nodes,blobs};
}
test('case launch preserves uncertainty, source and blank time/coordinates',()=>{
 const {nodes}=harness('#case=featured-trans-en-provence-1981');
 assert.equal(nodes.caseContext.hidden,false);assert.match(nodes.caseDate.textContent,/8 January 1981/);assert.match(nodes.caseArea.textContent,/Trans-en-Provence/);
 assert.equal(nodes.obsDate.value,'');assert.equal(nodes.lat.value,'');assert.equal(nodes.lon.value,'');assert.equal(nodes.fixture.hidden,true);assert.equal(nodes.caseSource.hidden,false);
 const u=harness('#case=r01-document').nodes;assert.equal(u.obsDate.value,'');assert.match(u.caseCaution.textContent,/Catalogue dates/);
 assert.match(harness('#case=featured-roswell-1947').nodes.caseCaution.textContent,/predates/);
});
test('standalone fixture, step and edit invalidation',()=>{
 const {nodes}=harness();nodes.fixture.click();nodes.observation.requestSubmit();assert.match(nodes.summary.textContent,/1 predicted above horizon/);assert.equal(nodes.result.hidden,false);
 nodes.nextMinute.click();assert.match(nodes.summary.textContent,/18:51:20/);
 nodes.observation.events.input();assert.equal(nodes.result.hidden,true);nodes.export.click();
});
test('case import, calculation and opt-in export through UI event handlers',async()=>{
 const {nodes,blobs}=harness('#case=featured-trans-en-provence-1981');
 nodes.orbitalFile.files=[{size:140,text:async()=>a+'\n'+b}];await nodes.orbitalFile.events.change();
 assert.match(nodes.fileStatus.textContent,/1 valid orbital entries/);
 nodes.lat.value='0';nodes.lon.value='150';nodes.obsDate.value='2000-06-27';nodes.obsTime.value='18:50:20';nodes.timeMode.value='utc';nodes.observation.requestSubmit();
 assert.match(nodes.summary.textContent,/1 predicted above horizon/);
 nodes.export.click();assert.equal('archiveCaseId' in blobs[0],false);assert.equal('observer' in blobs[0],false);
 nodes.shareCase.checked=true;nodes.shareLocation.checked=true;nodes.export.click();assert.equal('archiveCaseId' in blobs[1],false);assert.equal(blobs[1].observer.longitude,150);assert.match(nodes.caseResultCaution.textContent,/outside the reported case period/);
});
test('unknown case may be included only as explicitly unverified context',async()=>{
 const {nodes,blobs}=harness('#case=r01-document');
 nodes.orbitalFile.files=[{size:140,text:async()=>a+'\n'+b}];await nodes.orbitalFile.events.change();
 nodes.lat.value='0';nodes.lon.value='150';nodes.obsDate.value='2000-06-27';nodes.obsTime.value='18:50:20';nodes.timeMode.value='utc';nodes.observation.requestSubmit();
 nodes.shareCase.checked=true;nodes.export.click();assert.equal(blobs[0].archiveCaseId,'r01-document');assert.match(blobs[0].caseAssociation,/not a verified match/);
});
test('out-of-order file reads do not overwrite the most recent import',async()=>{
 const {nodes}=harness();let finish;nodes.orbitalFile.files=[{size:100,text:()=>new Promise(resolve=>finish=resolve)}];const old=nodes.orbitalFile.events.change();
 nodes.orbitalFile.files=[{size:2,text:async()=>'[]'}];await nodes.orbitalFile.events.change();finish(a+'\n'+b);await old;assert.match(nodes.fileStatus.textContent,/0 valid orbital entries/);
});
test('featured case suggestions provide approximate landmark but never invent date or time',async()=>{
 const {nodes}=harness('#case=featured-rendlesham-1980');assert.equal(nodes.useCaseDetails.hidden,false);
 await nodes.useCaseDetails.onclick();
 assert.equal(nodes.lat.value,'52.0844');assert.equal(nodes.lon.value,'1.4302');assert.equal(nodes.timeZone.value,'Europe/London');
 assert.equal(nodes.obsDate.value,'');assert.equal(nodes.obsTime.value,'');assert.match(nodes.casePrefillStatus.textContent,/Approximate locality reference/);
});
