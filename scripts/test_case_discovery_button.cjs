'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
assert(html.includes('id="ddCaseDiscoveryCheck"'));
assert(html.includes('ddBindCaseDiscovery(body,r);'));
const start=html.indexOf('let ddDossierUpdateRequest;'),end=html.indexOf('function ddBindCaseConnections(',start);
const button={},status={textContent:'',isConnected:true},links={children:[],replaceChildren(){this.children=[]},append(...a){this.children.push(...a)}},results={};
const body={querySelector(s){return ({'#ddCaseDiscoveryCheck':button,'#ddCaseDiscoveryStatus':status,'#ddCaseDiscoveryManual':links,'#ddCaseDiscoveryResults':results})[s]}};
let hits=0,loadHits=0;
const snapshot={version:1,generatedOn:'2026-12-06',cases:{}};
const ctx={URL,AbortSignal,document:{createTextNode:s=>s,createElement:()=>({})},ddConnectionEvidence:{aliases:{alias:'case'}},ddResearchPackIndex:null,window:{DDDiscoveryUpdates:{
 load:async(canonical)=>{assert.equal(canonical,'case');loadHits++;return {value:snapshot,fallback:false}},
 render:(document,host,status,value,canonical,editorial,fallback)=>{assert.equal(host,results);assert.equal(value,snapshot);assert.equal(canonical,'case');assert.equal(editorial.reviewedOn,'2026-12-05');assert.equal(fallback,false);status.textContent='Rendered cached results'}
}},fetch:async(path,opts)=>{
 hits++;assert.equal(path,'/data/archive-research/update-index.json');assert.equal(opts.cache,'no-cache');
 return {ok:true,json:async()=>({version:1,cases:{case:{reviewedOn:'2026-12-05',sourceCount:7}}})};
}};
vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);
(async()=>{
 ctx.ddBindCaseDiscovery(body,{id:'alias',title:'Public case',city:'Town'});
 assert.equal(links.children.filter(x=>x.href).length,5);
 assert(!links.children.filter(x=>x.href).some(x=>x.href.includes('Town')),'Unverified place not used in manual query');
 await button.onclick();assert.equal(button.disabled,false);assert.equal(status.textContent,'Rendered cached results');assert.equal(hits,1);
 await button.onclick();assert.equal(hits,1);assert.equal(loadHits,2);
 ctx.window.DDDiscoveryUpdates.load=async()=>{throw Error('offline')};await button.onclick();assert.match(status.textContent,/temporarily unavailable/);
 assert.equal(button.disabled,false);
 console.log('PASS per-case update button, canonical aliases, cached published status, manual links and offline failure');
})().catch(e=>{console.error(e);process.exitCode=1});
