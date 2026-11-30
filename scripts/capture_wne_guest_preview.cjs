'use strict';
// Reproducible synthetic screenshot of the actual deployed-candidate editor.
// The QA fixture blocks all non-fixture network traffic and production writes.
const {open}=require('./fixtures/wne-research-qa2.cjs');
const fs=require('node:fs/promises'),path=require('node:path');
const sections=[{id:'overview',title:'Observation summary',html:`
<p style="margin-bottom:4px"><strong>Fictional training example</strong> · 18 October 2026 · Report DD-DEMO-01</p>
<p style="margin-bottom:8px">Two fictional observers reported a steady white light moving northeast at 21:20. Duration: under two minutes. <strong>Identification: unresolved.</strong></p>
<h2>Evidence record</h2><table data-wne-table="ordinary"><thead><tr><th>Reference</th><th>Description</th><th>Review status</th></tr></thead><tbody><tr><td>DEMO-01</td><td>Observer notes</td><td><strong>Recorded</strong></td></tr><tr><td>DEMO-02</td><td>Local weather notes</td><td>To compare</td></tr><tr><td>DEMO-03</td><td>Flight activity enquiry</td><td>Pending</td></tr></tbody></table>
<h2>Next steps</h2><ul><li>Confirm the time and direction from both accounts.</li><li>Compare visibility conditions and routine air activity.</li><li>Keep observations separate from interpretations.</li></ul><p><em>Illustrative content only — this is not an actual UAP incident.</em></p>`},
{id:'evidence',title:'Evidence and sources',html:'<h1>Evidence and sources</h1><p>Record original source details and uncertainty here. Fictional example only.</p>'},
{id:'analysis',title:'Analysis and next steps',html:'<h1>Analysis and next steps</h1><p>List competing explanations and the information needed to evaluate them.</p>'}];
async function prepare(q,fontSize=14){
 await q.page.locator('#writerBtn').click();
 await q.child.evaluate(fontSize=>{const size=document.querySelector('#size');size.value=String(fontSize);size.dispatchEvent(new Event('change',{bubbles:true}));},fontSize);
 await q.save();
 await q.page.waitForTimeout(1000);
 const tabs=q.f.locator('[data-ribbon=home]');if(await tabs.getAttribute('aria-expanded')==='true')await tabs.click();
 const hide=q.page.getByRole('button',{name:'Hide menu',exact:true});if(await hide.count()&&await hide.isVisible())await hide.click();
 await q.child.evaluate(()=>{if(document.documentElement.dataset.theme==='dark')document.getElementById('theme').click()});
}
(async()=>{
 const q=await open({title:'Case investigation briefing — DEMO',width:1440,height:900,sections});
 try{
  await prepare(q);
  await q.page.locator('#bothBtn').click();
  const library=q.page.frameLocator('#bible');
  await library.locator('#title').waitFor({state:'visible'});
  // Seed only fictional local notes in the isolated browser, via the exact existing
  // portable data format. The real app renders the cards; no DOM mock-up or network writes.
  await library.locator('body').evaluate(()=>{
   const key='wne_research_edition_bible_v1',entries=[
    {id:'demo-note-01',kind:'Evidence & Claims',title:'DEMO-01 · Observer statement',note:'Fictional example: record the time, direction and duration of a reported white light.',url:'',verification:'Source documented',createdAt:'2026-10-18T21:20:00Z'},
    {id:'demo-note-02',kind:'Sources & Links',title:'DEMO-02 · Weather comparison',note:'Fictional example: compare cloud cover and visibility before drawing conclusions.',url:'',verification:'Investigating',createdAt:'2026-10-18T21:25:00Z'},
    {id:'demo-note-03',kind:'Open Questions',title:'DEMO-03 · Flight activity enquiry',note:'Fictional example: source request pending. A gap in evidence is not confirmation.',url:'',verification:'Unresolved',createdAt:'2026-10-18T21:30:00Z'}
   ];const raw=JSON.stringify({version:1,entries});localStorage.setItem(key,raw);window.dispatchEvent(new StorageEvent('storage',{key,newValue:raw}));
  });
  await library.locator('#entries').getByText('DEMO-03 · Flight activity enquiry',{exact:true}).waitFor({state:'visible'});
  const count=await library.locator('#count').textContent();if(!count.includes('3 of 3'))throw Error('Sample notes not rendered: '+count);
  await library.locator('#count').evaluate(e=>e.parentElement.scrollIntoView({block:'start',behavior:'instant'}));
  await q.child.evaluate(()=>{document.activeElement?.blur();for(const el of document.querySelectorAll('*'))if(el.scrollTop>0)el.scrollTop=0;window.scrollTo(0,0)});
  await q.page.waitForTimeout(300);
  await q.page.screenshot({path:path.resolve(__dirname,'../research/wne-demo-workspace.png'),animations:'disabled'});
  if(q.metrics.errors.length||q.metrics.blockedAttempts.length)throw Error(JSON.stringify(q.metrics));
 }finally{await q.close()}
 const mobile=await open({title:'Case investigation briefing — DEMO',width:393,height:720,sections});
 try{
  await prepare(mobile,12);
  await mobile.child.evaluate(()=>{document.activeElement?.blur();for(const el of document.querySelectorAll('*'))if(el.scrollTop>0)el.scrollTop=0;window.scrollTo(0,0)});
  await mobile.page.waitForTimeout(200);
  await mobile.page.screenshot({path:path.resolve(__dirname,'../research/wne-demo-workspace-mobile.png'),animations:'disabled',clip:{x:0,y:0,width:393,height:660}});
  if(mobile.metrics.errors.length||mobile.metrics.blockedAttempts.length)throw Error(JSON.stringify(mobile.metrics));
 }finally{await mobile.close()}
 console.log('Captured real Writer and Research Library UI plus mobile editor image using isolated fictional sample only');
})().catch(e=>{console.error(e);process.exitCode=1});
