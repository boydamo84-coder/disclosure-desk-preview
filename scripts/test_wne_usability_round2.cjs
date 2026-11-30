'use strict';
const assert=require('node:assert/strict');
const {open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{
 const q=await open({title:'Round two independent retest',width:1366,height:768,sections:[
  {id:'a',title:'Project timeline',html:'<p>Draft timeline.</p><p>Two paragraph replacement.</p><p>Continue here.</p><p><span data-wne-font-size="24">Large words</span></p><table data-wne-table="ordinary"><tbody><tr><td>A</td><td>B</td><td>C</td></tr><tr><td>D</td><td>E</td><td>F</td></tr></tbody></table>'},
  {id:'b',title:'Evidence appendix',html:'<p>Draft evidence.</p>'}
 ]});
 const {page,child,f,editor}=q,loc=s=>f.locator(s),key=k=>page.keyboard.press(k);
 const menu=async name=>{
  const button=loc('[data-ribbon='+name+']');
  if(await button.getAttribute('aria-expanded')!=='true')await button.click();
 };
 try{
  assert(await page.locator('body.mode-writer').count());
  for(const name of ['file','home','insert','citations','review','view']){
   await menu(name);const button=loc('[data-ribbon='+name+']'),panel=loc(name==='file'?'#wne-file-menu':'#dd-word-context-v1');
   assert(await panel.isVisible(),name+' open');
   await button.click();assert(!(await panel.isVisible()),name+' close');
   assert.equal(await button.getAttribute('aria-expanded'),'false');
   await button.click();assert(await panel.isVisible(),name+' reopen');
  }
  console.log('PASS six ribbon menus toggle and reopen');
  await menu('review');await loc('[data-action=find]').click();
  await loc('#wne-find-query').fill('Draft');await loc('#wne-find-replace').fill('Final');
  await loc('#wne-find-scope').selectOption('all');await loc('#wne-replace-all').click();
  await loc('dialog[open]').getByRole('button',{name:'Continue',exact:true}).click();
  await child.waitForFunction(()=>document.querySelector('#editor').textContent.includes('Final timeline.'));
  await loc('#wne-find-close').click();await q.selectText('Final timeline.');
  await child.evaluate(()=>getSelection().collapseToEnd());
  await page.keyboard.insertText(' Signed by investigator.');
  for(const [k,needle,absent] of [['Control+z','Final timeline.','Signed by investigator.'],['Control+z','Draft timeline.','Final timeline.'],['Control+y','Final timeline.','Signed by investigator.'],['Control+y','Signed by investigator.','Draft timeline.']]){
   await key(k);assert((await editor.textContent()).includes(needle),k+' '+needle);assert(!(await editor.textContent()).includes(absent),k+' '+absent);
  }
  await q.save();let saved=await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());
  assert.match(saved.chapters[0].html,/Signed by investigator/);assert.match(saved.chapters[1].html,/Final evidence/);
  console.log('PASS mixed local/global undo and redo including persisted result');
  await q.selectText('Two paragraph replacement.');
  await page.keyboard.type('One replacement sentence for grouping.',{delay:12});
  await key('Control+z');assert.match(await editor.textContent(),/Two paragraph replacement\./);
  assert.doesNotMatch(await editor.textContent(),/One replacement sentence/);
  await key('Control+y');assert.match(await editor.textContent(),/One replacement sentence for grouping\./);
  console.log('PASS typing replacement atomic undo/redo');
  await q.selectText('Continue here.');await menu('home');await loc('[data-action=clipboard]').click();
  const clip=loc('dialog[open]');await clip.getByLabel('Paste plain text').fill('Clipboard test.');
  await clip.getByRole('button',{name:'Insert pasted text'}).click();
  assert.match(await editor.textContent(),/Clipboard test\./);await editor.focus();await key('Control+z');
  assert.match(await editor.textContent(),/Continue here\./);
  console.log('PASS explicit clipboard plain-text paste is undoable');
  const dictionary=await child.evaluate(async()=>{
   const url='/api/proofread/dictionary',post=async action=>(await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,word:'demoword'})})).json();
   await post('add');const added=(await (await fetch(url)).json()).words;
   await post('remove');const removed=(await (await fetch(url)).json()).words;
   return {added,removed};
  });
  assert(dictionary.added.includes('demoword')&&!dictionary.removed.includes('demoword'));
  console.log('PASS account-local personal dictionary list and removal');
  await q.selectText('Large words');assert.equal(await loc('#dd-research-selected-size').inputValue(),'24');
  await q.selectText('A'); // select by explicit table cell instead of matching prose.
  await child.evaluate(()=>{const c=document.querySelector('#editor td');document.querySelector('#editor').focus();const r=document.createRange();r.selectNodeContents(c);r.collapse(true);getSelection().removeAllRanges();getSelection().addRange(r)});
  await menu('insert');await loc('[data-action=table]').click();
  await loc('dialog[open]').getByRole('button',{name:'Select cells / rows / columns'}).click();
  const d=loc('dialog[open]');await d.getByLabel('Last row').selectOption('2');await d.getByLabel('Last column').selectOption('2');
  assert.deepEqual(await d.locator('.wne-cell-selection-preview td.selected').allTextContents(),['A','B','D','E']);
  await d.getByRole('button',{name:'Clear selected cells'}).click();
  await loc('dialog[open]').getByRole('button',{name:'Continue',exact:true}).click();
  await child.waitForFunction(()=>document.querySelector('#editor td').textContent==='');
  assert.deepEqual(await editor.locator('td').allTextContents(),['','','C','','','F']);
  await editor.focus();await key('Control+z');assert.deepEqual(await editor.locator('td').allTextContents(),['A','B','C','D','E','F']);
  console.log('PASS rectangle highlights exact cells; clear and undo preserve intervening cells');
  await q.selectText('Large words');await child.evaluate(()=>{void window.WNEDialogs.notice('Synthetic save failure')});
  await loc('dialog[open]').waitFor();
  for(let i=0;i<4;i++){await key('Tab');assert(await child.evaluate(()=>!!document.activeElement.closest('dialog[open]')))}
  await key('Escape');assert.equal(await child.evaluate(()=>document.activeElement.id),'editor');
  console.log('PASS modal Tab trap and editor focus restore');
  assert.equal(await loc('#chapters .chapter.current').getAttribute('aria-current'),'true');
  assert.equal(await loc('#chapters .chapter.current').textContent(),'Project timeline');
  await page.setViewportSize({width:852,height:393});await page.waitForTimeout(300);
  assert.match(await page.locator('#editorHeaderTools').textContent(),/Show tools/);
  const visible=await child.evaluate(()=>innerHeight-document.querySelector('#editor').getBoundingClientRect().top);
  assert(visible>90,'landscape editing viewport '+visible);
  console.log('PASS landscape editor space',visible);
  assert.deepEqual(q.metrics.blockedAttempts,[]);
 }finally{assert.deepEqual(q.metrics.errors,[]);await q.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
