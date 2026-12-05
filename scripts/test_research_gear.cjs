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

// Buying-guide data is public editorial content, not injected commerce.
const cards=[...gear.matchAll(/<article class="panel gear-card">([\s\S]*?)<\/article>/g)];
assert.equal(cards.length,12);
let storeCount=0;
for(const [,card] of cards){
 assert.equal((card.match(/class="gear-example"/g)||[]).length,1);
 assert.equal((card.match(/class="gear-video-link"/g)||[]).length,1);
 assert(card.includes('gear-example-price'));
 const stores=[...card.matchAll(/class="gear-store-link" href="([^"]+)" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"/g)];
 assert(stores.length>=1,'Every card has a concrete store or manufacturer destination');
 storeCount+=stores.length;
 for(const [,link] of stores){
  const u=new URL(link.replaceAll('&amp;','&'));assert.equal(u.protocol,'https:');
  assert.equal(u.search,'','No affiliate/tracking query parameters');
 }
 const v=card.match(/https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})/);
 assert(v,'Every card has a named video');
 assert(card.includes('https://i.ytimg.com/vi/'+v[1]+'/hqdefault.jpg'));
}
assert.equal(storeCount,24);
assert.equal((gear.match(/class="gear-product-photo"/g)||[]).length,2);
assert.equal((gear.match(/CC BY-SA 4\.0/g)||[]).length,2);
assert(gear.includes('5 December 2026'));
assert(gear.includes('not an official product photograph'));
console.log('PASS 12 real product examples, 24 direct non-affiliate merchant links, linked YouTube previews and two credited CC BY-SA photos');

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
