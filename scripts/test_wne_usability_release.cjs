'use strict';
const assert=require('node:assert/strict');
const {open}=require('./fixtures/wne-research-qa2.cjs');
const results=[];
async function test(name,fn){try{results.push({name,ok:true,detail:await fn()})}catch(error){results.push({name,ok:false,error:String(error.stack||error)})}}
(async()=>{
 const q=await open({title:'Usability regression',width:393,height:640,sections:[
 {id:'a',title:'First',html:'<p>First needle. <strong><em>Styled phrase.</em></strong></p><h2>Start heading</h2><p>Second needle in first section.</p>'+Array.from({length:35},(_,n)=>'<p>Paragraph '+n+' '+('A continuous writing sample has readable lines across the page. '.repeat(5))+'</p>').join('')},
 {id:'b',title:'Second',html:'<p>Another needle.</p>'}
 ]});
 const {page,child,f,editor}=q,button=id=>f.locator('#'+id);
 try{
  await test('Mobile default editor, tools labels, no duplicate Home, explicit Split retained',async()=>{
   assert(await page.locator('body.mode-writer').count());assert(!(await page.locator('#dd-documents-btn').isVisible()));
   const layout=await child.evaluate(()=>({viewport:innerHeight,top:document.querySelector('#editor').getBoundingClientRect().top,chrome:document.querySelector('#wne-m39-sticky-controls').getBoundingClientRect().height}));
   assert(layout.viewport-layout.top>90,JSON.stringify(layout));
   await page.locator('#editorHeaderTools').click();assert.match(await page.locator('#editorHeaderTools').textContent(),/Show tools/);
   await page.locator('#editorHeaderTools').click();assert.match(await page.locator('#editorHeaderTools').textContent(),/Hide tools/);
   await page.setViewportSize({width:852,height:393});await page.waitForTimeout(300);assert(await page.locator('body.mode-writer').count());
   await page.locator('#bothBtn').click();await page.setViewportSize({width:393,height:640});await page.waitForTimeout(250);assert(await page.locator('body.mode-both').count());
   await page.locator('#writerBtn').click();
   if(await page.locator('#editorHeaderTools').getAttribute('aria-expanded')==='false')await page.locator('#editorHeaderTools').click();
   return layout;
  });
  await test('Page guides do not enter document data; explicit break precedes heading',async()=>{
   await child.waitForFunction(()=>document.querySelectorAll('.wne-page-guide').length>1);
   assert(await q.selectText('Start heading'));await child.evaluate(()=>getSelection().collapseToStart());
   await page.keyboard.press('Control+Enter');
   assert.equal(await editor.locator('hr[data-wne-page-break] + h2').textContent(),'Start heading');
   await q.save();
   const saved=await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());
   assert.match(saved.chapters[0].html,/<hr data-wne-page-break="true"><h2>Start heading/);
   assert.doesNotMatch(saved.chapters[0].html,/wne-page-guide/);
   return {guides:await f.locator('.wne-page-guide').count()};
  });
  await test('Document font change participates in standard undo and redo',async()=>{
   await button('font').selectOption('Arial');await q.selectText('First needle');
   await page.keyboard.press('Control+z');
   assert.equal(await button('font').inputValue(),'Georgia');
   assert.match(await editor.textContent(),/First needle/);
   await page.keyboard.press('Control+y');assert.equal(await button('font').inputValue(),'Arial');
   await q.save();return 'Font only undone and redone';
  });
  await test('Apply spacing retains selection and typing focus',async()=>{
   await q.selectText('First needle');await child.evaluate(()=>getSelection().collapseToEnd());
   if(await f.locator('[data-ribbon=home]').getAttribute('aria-expanded')!=='true')await f.locator('[data-ribbon=home]').click();await f.locator('[data-action=formatting]').click();
   const d=f.locator('dialog.wne-word-dialog[open]');
   await d.getByLabel('Line spacing').selectOption('2');
   await d.getByRole('button',{name:'Apply spacing'}).click();
   assert.equal(await child.evaluate(()=>document.activeElement.id),'editor');
   await page.keyboard.insertText(' typed');
   assert.match(await editor.textContent(),/First needle typed/);
   return 'Caret and paragraph retained';
  });
  await test('Private comment anchor survives save',async()=>{
   await q.selectText('Styled phrase.');await f.locator('[data-ribbon=review]').click();
   await f.locator('[data-action=review-edits]').click();
   const d=f.locator('dialog.wne-word-dialog[open]');await d.getByLabel('New comment').fill('Check source.');
   await d.getByRole('button',{name:'Add private comment'}).click();
   await q.save();const saved=await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());
   const id=Object.keys(saved.wne_comments)[0];assert.equal(saved.wne_comments[id],'Check source.');
   assert(saved.chapters[0].html.includes('data-wne-comment="'+id+'"'));return id;
  });
  await test('Ctrl+H and whole-document next/prev, single replace and ordinary global undo/redo',async()=>{
   await q.selectText('First needle');await page.keyboard.press('Control+h');
   assert(await button('wne-findbar').isVisible());
   await button('wne-find-scope').selectOption('all');await button('wne-find-query').fill('needle');
   await button('wne-find-next').click();await button('wne-find-next').click();
   await child.waitForFunction(()=>document.querySelector('#chapter-title').value==='Second');
   assert.equal(await button('wne-find-scope').inputValue(),'all');assert.equal(await child.evaluate(()=>getSelection().toString()),'needle');
   await button('wne-find-replace').fill('marker');await button('wne-replace-one').click();
   assert.match(await editor.textContent(),/Another marker/);
   await button('wne-find-replace').fill('target');await button('wne-replace-all').click();await f.getByRole('button',{name:'Continue',exact:true}).click();
   await q.save();let saved=await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());
   assert.match(saved.chapters[0].html,/target/);assert.match(saved.chapters[1].html,/marker/);
   await button('wne-find-close').click();await editor.click();await page.keyboard.press('Control+z');await q.save();
   saved=await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());assert.match(saved.chapters[0].html,/First needle/);
   await page.keyboard.press('Control+y');await q.save();saved=await child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());assert.match(saved.chapters[0].html,/First target/);
   return 'Whole document undo/redo retained previous single replacement';
  });
  await test('Visible save status, keyboard File menu and copy complete document',async()=>{
   assert(await f.locator('#wne-save-summary').isVisible());
   await q.ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:q.base});
   await f.locator('[data-ribbon=file]').click();
   await child.waitForFunction(()=>document.querySelector('#wne-file-menu').contains(document.activeElement));
   await page.keyboard.press('ArrowDown');
   assert(await child.evaluate(()=>document.querySelector('#wne-file-menu').contains(document.activeElement)));
   await button('wne-copy-all').click();
   const copied=await child.evaluate(()=>navigator.clipboard.readText());
   assert.match(copied,/First target/);assert.match(copied,/Another marker/);
   return 'Clipboard includes both sections';
  });
  await test('Word formatting and proportional image survive DOCX import/export',async()=>{
   const details=await child.evaluate(async()=>{
    const d=window.docx;
    const image=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAFAAAAAoCAIAAADmAupWAAAAT0lEQVR4nO3PAQ3AIADAMEALIvCBfy938Sd7q2Cb+9zxJ+vrgLcZrjNcZ7jOcJ3hOsN1husM1xmuM1xnuM5wneE6w3WG6wzXGa4zXGe47gHGBAD/GESUJAAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0));
    const file=await d.Packer.toBlob(new d.Document({sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:1440,bottom:1440,left:1440,right:1440}}},headers:{default:new d.Header({children:[new d.Paragraph('Header fixture')]})},footers:{default:new d.Footer({children:[new d.Paragraph({children:[new d.TextRun('Footer fixture '),new d.TextRun({children:[d.PageNumber.CURRENT]})]})]})},children:[
     new d.Paragraph({text:'Office fixture',heading:d.HeadingLevel.TITLE}),
     new d.Paragraph({alignment:d.AlignmentType.RIGHT,children:[new d.TextRun({text:'Red run',color:'CC2233',size:36})]}),
     new d.Paragraph({children:[new d.ImageRun({type:'png',data:image,transformation:{width:80,height:40}})]}),
     new d.Paragraph({children:[new d.PageBreak()]}),new d.Paragraph('After the break')
    ]}]}));
    const result=await DDResearchDocx.importFile(new File([file],'Office fixture.docx'));
    const zip=await JSZip.loadAsync(await DDResearchDocx.exportFile(result.document));
    const xml=await zip.file('word/document.xml').async('string');
    const imageSize=/<wp:extent cx="(\d+)" cy="(\d+)"/.exec(xml);
    return {layout:result.document.wne_layout,html:result.document.chapters[0].html.replace(/data:image[^"]+/g,'[image]'),ratio:Number(imageSize?.[1])/Number(imageSize?.[2]),titleCount:(xml.match(/Office fixture/g)||[]).length};
   });
   assert.equal(details.layout.paper,'Letter');assert.equal(details.layout.header,'Header fixture');assert.match(details.layout.footer,/Footer fixture/);assert(details.layout.pageNumbers);
   assert.match(details.html,/text-align: right/);assert.match(details.html,/data-wne-font-size="24"/);assert.match(details.html,/data-wne-page-break/);
   assert.equal(details.ratio,2);assert.equal(details.titleCount,1);
   return {layout:details.layout,ratio:details.ratio,titleCount:details.titleCount};
  });
  assert.deepEqual(q.metrics.errors,[]);assert.equal(q.metrics.publishAttempts,0);
 }finally{console.log(JSON.stringify({results,metrics:q.metrics},null,2));await q.close();if(results.some(r=>!r.ok))process.exitCode=1}
})().catch(e=>{console.error(e);process.exitCode=1});
