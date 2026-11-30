'use strict';
const assert=require('node:assert/strict'),{open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{const q=await open({title:'Guarded import/recovery check',html:'<p>Existing private report.</p>',width:1360,height:900});const {page,child,f}=q;
 try{
  await q.selectText('Existing private report.');await child.evaluate(()=>getSelection().collapseToEnd());await page.keyboard.insertText(' UNSAVED LOCAL CHANGE');
  await child.evaluate(()=>{window.__trialState.row.revision++});
  await page.waitForTimeout(1800);const warning=f.locator('dialog[open]');if(await warning.count())await warning.getByRole('button',{name:'OK',exact:true}).click();
  assert.match(await f.locator('#status').textContent(),/SAVE FAILED/);
  // Invoke actual Home handler. Simulate the host's ordinary clean URL
  // transform, then click each visible action while save is unconfirmed.
  await page.evaluate(()=>document.getElementById('dd-documents-btn').click());
  await page.locator('#dd-documents-dialog').waitFor({state:'visible'});
  const start=page.url();
  for(const route of ['import','restore-library','restore-copy']){
   if(route==='restore-library')await page.locator('#dd-home-backup-details > summary').click();
   // Select by canonical pathname to avoid ambiguous localized labels.
   const id=await page.evaluate(route=>{const el=[...document.querySelectorAll('#dd-documents-dialog a[href]')].find(a=>new URL(a.href).pathname.replace(/\.html$/,'')==='/research/'+route);if(!el)throw Error('Missing '+route);el.href='/research/'+route;el.dataset.cleanUrlProbe=route;return route},route);
   await page.locator('[data-clean-url-probe="'+id+'"]').click();
   await page.waitForFunction(()=>document.getElementById('dd-documents-status').textContent.includes('not confirmed'));
   assert.equal(page.url(),start);assert.match(await f.locator('#editor').textContent(),/UNSAVED LOCAL CHANGE/);
   console.log('PASS clean URL guard',route);
  }
  assert.equal(q.metrics.publishAttempts,0);assert.deepEqual(q.metrics.errors,[]);
 }finally{await q.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
