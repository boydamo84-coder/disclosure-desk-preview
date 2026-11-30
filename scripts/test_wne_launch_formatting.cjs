'use strict';
const assert=require('node:assert/strict');
const {open}=require('./fixtures/wne-research-qa2.cjs');
const qlog=(key,data)=>console.log(key,JSON.stringify(data));
(async()=>{
const q=await open({html:'<p>Vary style nominal</p><p>select whole styled word</p><p>Scope</p><p>Appendix</p>'});
const {f,child,editor}=q;
const choose=async(text)=>assert(await q.selectText(text));
const m=f.locator('dialog.wne-word-dialog');
const tab=async key=>{const b=f.locator('[data-ribbon="'+key+'"]');if(await b.getAttribute('aria-expanded')!=='true')await b.click()};
const tool=key=>f.locator('[data-action="'+key+'"]').click();
const snapshot=async(label)=>{await q.save();qlog(label,{dom:await editor.innerHTML(),saved:(await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument())).chapters[0].html});};
try{
 for(const id of ['bold','italic','underline']){
  await choose('Vary style');await f.locator('#'+id).click();await snapshot('after '+id);
 }
 await choose('Vary style');await tab('home');await tool('formatting');
 await m.getByLabel('Selected text font').selectOption('Courier New');await m.getByRole('button',{name:'Apply font',exact:true}).click();
 await snapshot('after apply font');
 await choose('Vary style');await f.locator('#dd-research-selected-size').selectOption('24');
 await snapshot('after apply size');
 await f.locator('#undo').click();await snapshot('after undo size');
 await f.locator('#redo').click();await snapshot('after redo size');
 await choose('Scope');await tab('home');await tool('formatting');await m.getByLabel('Paragraph style').selectOption('h1');await m.getByRole('button',{name:'Apply style',exact:true}).click();
 await choose('Scope');await child.evaluate(()=>getSelection().collapseToEnd());
 await tab('insert');await tool('insert-layout');await m.getByRole('button',{name:'Insert table of contents',exact:true}).click();
 await snapshot('after TOC in H1');
 const saved=(await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument())).chapters[0].html;
 assert.match(saved,/<b><i><u><span style="font-family:Courier New"><span data-wne-font-size="24">Vary style<\/span>/);
 assert.match(saved,/<h1>Scope<\/h1><div data-wne-toc="true">/);
 assert.deepEqual(q.metrics.errors,[]);assert.equal(q.metrics.publishAttempts,0);
 qlog('metrics',q.metrics);
}finally{await q.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
