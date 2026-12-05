'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve('.release-staging/public-site');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const gear=read('research-gear.html'),home=read('index.html'),forum=read('assets/community-discussions.js'),dock=read('assets/site-dock.js'),secondary=read('assets/secondary-editorial-nav.js');
for(const id of ['low','medium','high']){
 assert(gear.includes('id="budget-'+id+'"'));
 assert(gear.includes('href="#budget-'+id+'"'));
}
assert.equal((gear.match(/class="panel gear-card"/g)||[]).length,12);
assert.equal((gear.match(/not hands-on tested/g)||[]).length,12);
assert(gear.includes('No affiliate links are active at present'));
assert(gear.includes('dd_tab=discussionsPage&amp;dd_equipment=1'));
assert(home.includes('data-tab="researchGear"'));
assert(home.includes("if(tab==='researchGear'){window.location.assign('/research-gear');return;}"));
assert(home.includes('href="/research-gear" data-home-icon="researchGear"'));
assert(dock.includes("researchGear:'Research Gear'"));
assert(secondary.includes("'/research-gear': 'researchGear'"));
assert(read('sitemap.xml').includes('https://uapdisclosuredesk.com/research-gear'));
const start=forum.indexOf('async function openDeepLink(){'),end=forum.indexOf('function onIdentityChange(',start);
assert(start>=0&&end>start);
const func=forum.slice(start,end);
const actual={id:'12345678-1234-1234-1234-123456789abc',title:'Equipment',slug:'equipment'};
const other={id:'22345678-1234-1234-1234-123456789abc',title:'Other',slug:'other'};
async function run(params,sections){
 const opened=[],messages=[];
 const ctx={URLSearchParams,location:{search:params},isId:x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x),deepLinkHandled:false,section:null,thread:null,sections,openSection:async s=>opened.push(s.id),say:s=>messages.push(s)};
 vm.createContext(ctx);await vm.runInContext(func+'\nopenDeepLink()',ctx);
 return {opened,messages,handled:ctx.deepLinkHandled};
}
(async()=>{
 assert.deepEqual((await run('?dd_equipment=1',[actual,other])).opened,[actual.id]);
 assert.deepEqual((await run('?dd_section='+other.id,[actual,other])).opened,[other.id]);
 for(const items of [[],[other],[actual,{...actual,id:other.id}]]){
  const res=await run('?dd_equipment=1',items);assert.deepEqual(res.opened,[]);assert.equal(res.handled,false);assert(/not available/.test(res.messages[0]));
 }
 assert.deepEqual((await run('?dd_equipment=wrong',[actual])).opened,[]);
 console.log('PASS Research Gear: 12 options, three budget bands, transparent assessment, navigation and exact forum resolution with ambiguity/unavailable handling');
})().catch(e=>{console.error(e);process.exitCode=1});
