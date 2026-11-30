'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{
 const q=await open({title:'Mobile accessibility and revision',width:393,height:640,sections:[
  {id:'a',title:'Morning',html:'<p>Original text stays intact.</p>'},
  {id:'b',title:'Evening',html:'<p>Evening is unchanged.</p>'}
 ]});
 const {f,editor,page,child,ctx}=q;
 const results=[];
 const act=async(name,fn)=>{try{results.push({name,pass:true,detail:await fn()})}catch(e){results.push({name,pass:false,error:e.message})}};
 try{
  await act('Selected word count',async()=>{
   assert(await q.selectText('Original text'));
   await child.waitForFunction(()=>document.getElementById('wne-selected-count').textContent.includes('2 selected'));
   return await f.locator('#wne-selected-count').textContent();
  });
  await act('Undo and redo after visiting another section',async()=>{
   assert(await q.selectText('Original text'));
   await page.keyboard.press('End');await page.keyboard.insertText(' Early note.');
   const switchTo=async(name,text)=>{
    await f.locator('#drawer').tap();
    await f.getByRole('button',{name,exact:true}).tap();
    await child.waitForFunction(t=>document.getElementById('editor').textContent.includes(t),text);
   };
   await switchTo('Evening','Evening is unchanged.');
   await switchTo('Morning','Early note.');
   await f.locator('#undo').tap();assert.doesNotMatch(await editor.textContent(),/Early note/);
   await f.locator('#redo').tap();assert.match(await editor.textContent(),/Early note/);
   await q.save();
   return await editor.textContent();
  });
  await act('Clipboard PNG opens image insert and persists',async()=>{
   assert(await q.selectText('Early note'));
   await page.keyboard.press('End');await page.keyboard.press('Enter');
   await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:q.base});
   await child.evaluate(async(bytes)=>await navigator.clipboard.write([new ClipboardItem({'image/png':new Blob([new Uint8Array(bytes)],{type:'image/png'})})]),Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAFAAAAAoCAIAAADmAupWAAAAT0lEQVR4nO3PAQ3AIADAMEALIvCBfy938Sd7q2Cb+9zxJ+vrgLcZrjNcZ7jOcJ3hOsN1husM1xmuM1xnuM5wneE6w3WG6wzXGa4zXGe47gHGBAD/GESUJAAAAABJRU5ErkJggg==','base64')));
   await page.keyboard.press('Control+v');
   await f.locator('#dd-image-dialog').waitFor({timeout:3000});
   await f.locator('#dd-image-caption').fill('Clipboard image');
   await f.locator('#dd-image-confirm').tap();
   await editor.locator('figure').filter({hasText:'Clipboard image'}).waitFor();
   await q.save();
   return await editor.locator('figure img').count();
  });
  await act('Page break keyboard shortcut',async()=>{
   assert(await q.selectText('Early note'));
   await page.keyboard.press('End');await page.keyboard.press('Control+Enter');
   const count=await editor.locator('hr[data-wne-page-break]').count();
   assert.equal(count,1);return count;
  });
 }finally{console.log(JSON.stringify({results,metrics:q.metrics},null,2));await q.close();if(results.some(r=>!r.pass)||q.metrics.errors.length||q.metrics.publishAttempts)process.exitCode=1}
})().catch(e=>{console.error(e);process.exitCode=1});
