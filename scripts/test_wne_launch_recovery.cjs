'use strict';
// Browser recovery: isolated fictional account/document, never an external write.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{
 for(const width of [393,1280]){
  const q=await open({title:'Recovery scenario',html:'<p>Newer saved cloud text.</p>',width});
  try{
   const {page,f,editor}=q;
   const saved=await q.child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());
   const draft=structuredClone(saved);draft.chapters[0].html='<p>Unfinished local writing.</p>';
   const key='dd-wne-draft-v2:'+q.USER+':'+q.DOC;
   const raw=JSON.stringify({revision:0,manuscript:draft});
   await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
   await page.reload({waitUntil:'domcontentloaded'});
   const notice=f.locator('dialog.wne-m34-prompt[open]');
   await notice.getByText('Two versions found',{exact:true}).waitFor();
   await notice.getByRole('button',{name:'OK',exact:true}).click();
   assert.equal(await editor.getAttribute('contenteditable'),'false');
   assert.match(await editor.textContent(),/Newer saved cloud text/);
   let child=await page.locator('#writer').elementHandle().then(h=>h.contentFrame());
   assert.equal(await child.evaluate(()=>window.wneSaveBeforeNavigation('QA conflict')),false);
   assert.equal(await child.evaluate(()=>window.__trialState.saves),0);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),raw);
   await f.locator('[data-ribbon="file"]').click();
   assert.equal(await f.locator('#wne-recover-browser-draft').isVisible(),false);
   const dlPromise=page.waitForEvent('download');
   await f.locator('#wne-download-browser-draft').click();
   const dl=await dlPromise;
   assert.match(dl.suggestedFilename(),/^WNE-Browser-Recovery-.*\.zip$/);
   const bytes=Array.from(fs.readFileSync(await dl.path()));
   const archive=await child.evaluate(async bytes=>{
    const z=await JSZip.loadAsync(new Uint8Array(bytes));
    const d=await JSZip.loadAsync(await z.file('Recovered-draft.docx').async('uint8array'));
    return {raw:await z.file('browser-draft.json').async('string'),word:await d.file('word/document.xml').async('string')};
   },bytes);
   assert.equal(archive.raw,raw);assert.match(archive.word,/Unfinished local writing/);assert.doesNotMatch(archive.word,/Newer saved cloud text/);
   await notice.getByRole('button',{name:'OK',exact:true}).click();
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),raw);
   // The File menu might stay open for custom recovery actions; only open if closed.
   if(await f.locator('#wne-file-menu').isHidden())await f.locator('[data-ribbon="file"]').click();
   await f.locator('#wne-discard-browser-draft').click();
   await notice.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),raw);
   assert.equal(await editor.getAttribute('contenteditable'),'false');
   if(await f.locator('#wne-file-menu').isHidden())await f.locator('[data-ribbon="file"]').click();
   await f.locator('#wne-discard-browser-draft').click();
   await notice.getByRole('button',{name:'Discard draft',exact:true}).click();
   await child.waitForFunction(()=>document.querySelector('#editor').isContentEditable);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
   assert.equal(await child.evaluate(()=>window.__trialState.saves),0);
   // Matching revision: cancelling the initial recovery is non-destructive too.
   const same=JSON.stringify({revision:1,manuscript:draft});
   await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key,raw:same});
   await page.reload({waitUntil:'domcontentloaded'});
   await notice.getByText('Unfinished browser draft',{exact:true}).waitFor();
   await notice.getByRole('button',{name:'Cancel',exact:true}).click();
   assert.equal(await editor.getAttribute('contenteditable'),'false');
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),same);
   child=await page.locator('#writer').elementHandle().then(h=>h.contentFrame());
   await f.locator('[data-ribbon="file"]').click();
   await f.locator('#wne-recover-browser-draft').click();
   await notice.getByRole('button',{name:'Restore draft',exact:true}).click();
   await child.waitForFunction(()=>document.querySelector('#editor').isContentEditable&&document.querySelector('#status').textContent==='Saved to cloud');
   assert.match(await editor.textContent(),/Unfinished local writing/);
   assert.equal(await child.evaluate(()=>window.__trialState.saves),1);
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
   assert.deepEqual(q.metrics.errors,[]);assert.equal(q.metrics.publishAttempts,0);
   console.log('PASS '+width+'px: stale draft preserved, real ZIP/Word download, cancel safe, discard explicit, matching revision restores');
  }finally{await q.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
