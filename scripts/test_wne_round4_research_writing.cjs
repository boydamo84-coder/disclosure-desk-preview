'use strict';
/* Browser acceptance of essentials, in isolated fixture accounts only.
 * Real keyboard/clipboard, native table drag, live DOM, no production writes. */
const assert=require('node:assert/strict');
const {open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{
 const q=await open({title:'Field observation memo',width:1360,height:850,html:'<p>Dear colleague,</p><p>Check evidence before drawing conclusions.</p><p>Formatting destination.</p><table data-wne-table="ordinary"><tbody><tr><td>North</td><td>Open</td><td>32</td></tr><tr><td>East</td><td>Review</td><td>18</td></tr><tr><td>South</td><td>Done</td><td>27</td></tr></tbody></table><p>Conclusion remains provisional.</p>'});
 const {page,child,editor,f,ctx}=q, key=k=>page.keyboard.press(k);
 const inspect=async()=>editor.evaluate(e=>[...e.querySelectorAll('td')].map(c=>({text:c.textContent,bold:!!c.querySelector('b,strong'),align:c.style.textAlign})));
 try{
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:q.base});
  await q.selectText('Check evidence before drawing conclusions.');
  await f.locator('#dd-research-selected-size').selectOption('18.6667');
  assert.equal(await child.evaluate(()=>getSelection().toString()),'Check evidence before drawing conclusions.');
  await key('Control+b');assert.match(await editor.innerHTML(),/<b>Check evidence before drawing conclusions\.<\/b>/);
  await q.selectText('Check evidence before drawing conclusions.');
  await f.locator('#wne-selected-font').selectOption('Calibri');
  await q.selectText('Check evidence before drawing conclusions.');
  await key('Control+c');
  await q.selectText('Formatting destination.');await child.evaluate(()=>getSelection().collapseToEnd());await key('Enter');await key('Control+v');
  const styled=await editor.evaluate(e=>{const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let matches=[],n;while((n=walker.nextNode()))if(n.textContent.includes('Check evidence before drawing conclusions.')){const s=getComputedStyle(n.parentElement);matches.push([s.fontFamily,s.fontSize,s.fontWeight])}return matches});
  assert.equal(styled.length,2);assert(styled.every(s=>s[0].includes('Calibri')&&Math.abs(parseFloat(s[1])-18.6667)<.1&&Number(s[2])>=600));
  console.log('PASS exact selection after size change; Ctrl+B; rich paste retains font, size, bold');
  const cells=editor.locator('td');
  await cells.nth(0).scrollIntoViewIfNeeded();await cells.nth(4).scrollIntoViewIfNeeded();
  const a=await cells.nth(0).boundingBox(),b=await cells.nth(4).boundingBox();
  await page.mouse.move(a.x+5,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+22,b.y+b.height/2,{steps:12});await page.mouse.up();
  await key('Control+c');assert.equal(await child.evaluate(()=>navigator.clipboard.readText()),'North\tOpen\nEast\tReview');
  await key('Control+b');assert.deepEqual((await inspect()).map(c=>c.bold),[true,true,false,true,true,false,false,false,false]);
  await f.locator('#wne-table-range-actions').getByRole('button',{name:'Centre',exact:true}).click();
  assert.deepEqual((await inspect()).map(c=>c.align),['center','center','','center','center','','','','']);
  await key('Control+z');await key('Control+z');assert((await inspect()).every(c=>!c.bold&&!c.align));
  console.log('PASS 2×2 direct drag, clipboard TSV, range formatting and exact undo');
  await q.save();assert.deepEqual(q.metrics.errors,[]);assert.equal(q.metrics.publishAttempts,0);
  await page.setViewportSize({width:852,height:393});await page.waitForTimeout(200);
  const tools=page.locator('#editorHeaderTools');if((await tools.textContent()).includes('Show tools'))await tools.click();
  const available=await child.evaluate(()=>{const e=document.querySelector('#editor').getBoundingClientRect();return innerHeight-e.top});
  assert(available>=90,'Expanded landscape editing space: '+available);console.log('PASS expanded landscape visible editing space',available);
 }finally{await q.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
