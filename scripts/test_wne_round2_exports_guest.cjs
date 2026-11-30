'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const {open}=require('./fixtures/wne-research-qa2.cjs');
const JSZip=require('../research/vendor-jszip-3.10.1.js');
(async()=>{
 const q=await open({title:'Plain client report',width:1366,height:850,html:'<p>A normal private document.</p>'});
 const {child,f,page,ctx,editor}=q,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wne-export-round2-'));
 try{
  const results=await child.evaluate(async()=>{
   const d=window.docx,canvas=document.createElement('canvas');canvas.width=800;canvas.height=400;
   const c=canvas.getContext('2d');c.fillStyle='#244964';c.fillRect(0,0,800,400);c.fillStyle='white';c.font='42px sans-serif';c.fillText('SYNTHETIC SAMPLE',100,200);
   const bytes=Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]),x=>x.charCodeAt(0));
   const source=new d.Document({sections:[{properties:{page:{margin:{top:1440,right:1080,bottom:1260,left:900}}},children:[
    new d.Paragraph('Client report'),new d.Paragraph({children:[new d.ImageRun({data:bytes,type:'png',transformation:{width:336,height:168}})]}),new d.Paragraph('Figure 1. Sample evidence image'),new d.Paragraph('Keep this text.')] }]});
   const word=await d.Packer.toBlob(source),imported=await window.DDResearchDocx.importFile(new File([word],'Client report.docx'));
   const rtf=await window.DDResearchDocx.importFile(new File([String.raw`{\rtf1\ansi Plain {\b Bold} and {\i italic}.\par New line}`],'memo.rtf'));
   const holder=document.createElement('div');holder.innerHTML=imported.document.chapters[0].html;
   const width=holder.querySelector('img')?.dataset.wneImageWidth;
   const doc=window.WNEWordDocument.current();
   doc.wne_layout=imported.document.wne_layout;doc.wne_structure='single';doc.bookTitle='Plain client report';
   const copy=document.getElementById('editor').cloneNode(true);copy.innerHTML=holder.innerHTML;window.WNEWordTools.replaceSection(copy);
   const blob=await window.DDResearchDocx.exportFile({...doc,chapters:[{id:'qa-1',title:'Document',html:holder.innerHTML}]});
   return {width,layout:doc.wne_layout,rtf:rtf.document.chapters[0].html,exportBytes:Array.from(new Uint8Array(await blob.arrayBuffer()))};
  });
  assert.equal(results.width,'336');assert(Math.abs(results.layout.marginTop-25.4)<.02);
  assert(Math.abs(results.layout.marginLeft-15.875)<.02);assert.match(results.rtf,/<b>Bold<\/b>/);assert.match(results.rtf,/<i>italic<\/i>/);
  const zip=await JSZip.loadAsync(Buffer.from(results.exportBytes)),xml=await zip.file('word/document.xml').async('string');
  assert.match(xml,/cx="3200400"/);assert.match(xml,/w:top="1440"/);assert.match(xml,/w:left="900"/);
  console.log('PASS actual Word import/export preserves 3.5-inch image and individual margins; RTF bold and italic');
  await q.save();
  async function print(branded){
   await child.evaluate(value=>{window.WNEWordDocument.current().wne_layout.brandedPrint=value;window.WNEWordDocument.dirty()},branded);await q.save();
   const tab=f.locator('[data-ribbon=view]');if(await tab.getAttribute('aria-expanded')!=='true')await tab.click();
   const opened=ctx.waitForEvent('page');await f.locator('[data-action=page-preview]').click();const pop=await opened;await pop.waitForURL(/^blob:/);
   assert.equal(await pop.locator('header .brand').count(),branded?1:0);
   assert.equal(await pop.locator('.wne-print-figure-group img').count(),1);
   assert.match(await pop.locator('.wne-print-figure-group').textContent(),/Figure 1/);
   const file=path.join(tmp,branded?'branded.pdf':'plain.pdf');await pop.pdf({path:file,preferCSSPageSize:true,printBackground:true});await pop.close();
   const text=cp.execFileSync('pdftotext',[file,'-'],{encoding:'utf8'});
   assert.equal(text.includes('DISCLOSURE DESK'),branded);assert.match(text,/Figure 1. Sample evidence image/);
  }
  await print(false);await print(true);console.log('PASS actual Chromium PDF: neutral default, optional branding, grouped image and caption');
  // Guest preview is separate read-only sample content. No editor or private cloud data.
  const guest=await ctx.newPage();await guest.goto(q.base+'/research/guest-preview.html',{waitUntil:'domcontentloaded'});
  const img=guest.locator('.demo-preview img');await img.evaluate(el=>el.decode());
  assert.equal(await img.evaluate(el=>el.naturalWidth),1440);assert.equal(await guest.locator('[contenteditable=true],iframe').count(),0);
  assert(await guest.locator('body.editor-only').count());await guest.locator('[data-layout=library-only]').click();assert(await guest.locator('#library').isVisible());await guest.locator('[data-layout=editor-only]').click();
  await guest.setViewportSize({width:393,height:780});assert(await img.isVisible());assert(await guest.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await guest.locator('[data-section="1"]').click();assert.match(await guest.locator('#sample').textContent(),/Evidence/);
  assert.deepEqual(q.metrics.blockedAttempts,[]);await guest.close();console.log('PASS real guest screenshot loads, mobile reflow, read-only sample navigation');
 }finally{await q.close();fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
