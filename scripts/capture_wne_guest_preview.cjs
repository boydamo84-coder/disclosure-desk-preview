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
(async()=>{
 const q=await open({title:'Field observation report — DEMO',width:1440,height:1050,sections});
 try{
  await q.page.locator('#writerBtn').click();
  await q.child.evaluate(()=>{const size=document.querySelector('#size');size.value='14';size.dispatchEvent(new Event('change',{bubbles:true}));});
  await q.save();
  await q.page.waitForTimeout(1700);
  const tabs=q.f.locator('[data-ribbon=home]');if(await tabs.getAttribute('aria-expanded')==='true')await tabs.click();
  const hide=q.page.getByRole('button',{name:'Hide menu',exact:true});if(await hide.count()&&await hide.isVisible())await hide.click();
  await q.child.evaluate(()=>{if(document.documentElement.dataset.theme==='dark')document.getElementById('theme').click()});
  await q.page.waitForTimeout(300);
  await q.page.screenshot({path:path.resolve(__dirname,'../research/wne-demo-workspace.png'),animations:'disabled'});
  if(q.metrics.errors.length||q.metrics.blockedAttempts.length)throw Error(JSON.stringify(q.metrics));
  console.log('Captured real Writer interface using synthetic sample only');
 }finally{await q.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
