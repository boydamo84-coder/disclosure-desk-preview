/* Export adapter for the EXISTING W.NE Research Edition File menu.
   Uses the last confirmed Supabase save; original Python exporter remains unchanged.
   Images/tables follow the already developed browser DOCX module and regression tests.
*/
(()=>{
'use strict';
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function printDocument(doc){
 const formatter=window.WNEDocumentFormat;
 const layout=formatter.layout(doc.wne_layout);
 const font=formatter.fonts.includes(doc.font)?doc.font:'Georgia';
 const size=Number.isInteger(doc.size)&&doc.size>=8&&doc.size<=72?doc.size:12;
 const sections=doc.chapters.map((c,i)=>{
  const template=formatter.exportContent(c.html);
  const heading=document.createElement('h2');heading.id='wne-print-section-'+i;heading.textContent=c.title;
  for(const [n,element] of Array.from(template.content.querySelectorAll('h1,h2,h3,h4,h5,h6')).entries())element.id=heading.id+'-'+n;
  // Keep an imported image-only paragraph with its immediately following caption.
  for(const image of template.content.querySelectorAll('p')){
   const caption=image.nextElementSibling;
   if(!image.querySelector('img')||image.textContent.trim()||!caption||!/^\s*(figure|fig\.|image|photo|plate)\s*\d+/i.test(caption.textContent))continue;
   const group=document.createElement('div');group.className='wne-print-figure-group';image.before(group);group.append(image,caption);
  }
  for(const table of template.content.querySelectorAll('table'))if(table.rows.length<=10)table.classList.add('wne-print-small-table');
  // A numbered references section often contains title, URL and notes in
  // separate pasted paragraphs. Group each entry and compact blank separators
  // in this print-only copy. Never rewrite the manuscript.
  if(/^(references|bibliography|sources)(?:\s|$)/i.test(c.title)){
   const previous=[...template.content.childNodes];let entry=null;
   for(const node of previous){
    const txt=(node.textContent||'').trim();
    if(node.nodeType===1&&/^\[\d{1,3}\]\s+/.test(txt)){
     entry=document.createElement('div');entry.className='wne-print-reference';node.before(entry);entry.append(node);
    }else if(entry){
     if(node.nodeType===1&&!txt&&!node.querySelector('img,table,figure,hr'))node.remove();
     else entry.append(node);
    }
   }
  }
  const section=document.createElement('section');
  if(doc.wne_structure!=='single')section.append(heading);
  section.append(template.content);
  return section;
 });
 const entries=sections.flatMap(section=>Array.from(section.querySelectorAll('h1,h2,h3,h4,h5,h6')));
 for(const section of sections)for(const toc of section.querySelectorAll('[data-wne-toc]')){
  const title=document.createElement('strong');title.textContent='Table of contents';
  const list=document.createElement('ol');
  for(const entry of entries){
   const item=document.createElement('li'),link=document.createElement('a');
   link.href='#'+entry.id;link.textContent=entry.textContent;
   item.append(link);list.append(item);
  }
  toc.replaceChildren(title,list);
 }
 const body=sections.map(section=>section.outerHTML).join('');
 const cssText=value=>'"'+String(value).replace(/[\\<>"\u0000-\u001f]/g,c=>'\\'+c.codePointAt(0).toString(16)+' ')+'"';
 const page='@page{size:'+layout.paper+' '+layout.orientation+';margin:'+[layout.marginTop,layout.marginRight,layout.marginBottom,layout.marginLeft].map(n=>n+'mm').join(' ')+';'+
  (layout.header?'@top-center{content:'+cssText(layout.header)+';font:9pt Georgia}':'')+
  (layout.footer?'@bottom-center{content:'+cssText(layout.footer)+';font:9pt Georgia}':'')+
  (layout.pageNumbers?'@bottom-right{content:counter(page);font:9pt Georgia}':'')+'}';
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(formatter.exportName(doc))+'</title><style>'+page+'[data-wne-page-break]{border:0;border-top:1px dashed #83939e}@media print{[data-wne-page-break]{break-after:page;border:0;margin:0}[data-wne-toc] a{color:#234e72}}*{box-sizing:border-box}body{font:'+size+'px/1.45 '+font+',serif;overflow-wrap:anywhere;margin:0 auto;max-width:920px;padding:26px;background:#081927;color:#ebdfca}header{border-bottom:2px solid #b79a64;padding:6px 0 18px;margin-bottom:28px;display:flex;gap:12px;align-items:center}.monogram{border:1px solid #b79a64;border-radius:7px;padding:10px;font:bold 15px Georgia;color:#d6b47d}.brand{color:#e3c18a;font:700 13px Georgia;letter-spacing:2px}.sub{font:9px Georgia;color:#b7ad97;letter-spacing:1px}h1,h2{color:#dfbd81;break-after:avoid}h1{font-size:24pt}h2{font-size:16pt}a{color:#eed09a;overflow-wrap:anywhere}.dd-comparison-block,figure{border:1px solid #475968;border-radius:9px;padding:12px;margin:18px 0;break-inside:auto}.dd-comparison-block{background:#10293c}.dd-comparison-block:before{content:"CASE COMPARISON";display:block;color:#dec28d;font:bold 10px Georgia;letter-spacing:2px;margin-bottom:12px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10pt;overflow-wrap:anywhere}th,td{border:1px solid #4f6a7a;padding:8px;vertical-align:top}th{background:#29495f;color:#e7c990}td{background:#152d3f}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.dd-comparison-block>p:first-child{break-after:avoid-page}.wne-print-reference{margin:9px 0;break-inside:avoid-page}.wne-print-reference>p,.wne-print-reference>div{margin:2px 0}.wne-print-small-table{break-inside:avoid-page}img{max-width:100%;height:auto}[data-wne-font-size="10"]{font-size:10px}[data-wne-font-size="11"]{font-size:11px}[data-wne-font-size="12"]{font-size:12px}[data-wne-font-size="13"]{font-size:13px}[data-wne-font-size="14"]{font-size:14px}[data-wne-font-size="14.6667"]{font-size:14.6667px}[data-wne-font-size="18.6667"]{font-size:18.6667px}[data-wne-font-size="15"]{font-size:15px}[data-wne-font-size="16"]{font-size:16px}[data-wne-font-size="18"]{font-size:18px}[data-wne-font-size="20"]{font-size:20px}[data-wne-font-size="22"]{font-size:22px}[data-wne-font-size="24"]{font-size:24px}[data-wne-font-size="28"]{font-size:28px}[data-wne-font-size="32"]{font-size:32px}[data-wne-font-size="36"]{font-size:36px}[data-wne-font-size="48"]{font-size:48px}[data-wne-font-size="64"]{font-size:64px}[data-wne-paragraph-style="Title"]{font-size:22pt;font-weight:bold}[data-wne-paragraph-style="Caption"]{font-size:9pt;font-style:italic}figcaption{font-size:9pt;color:#c9b68c}@media screen{.print-controls{padding:12px;background:#233d50;margin-bottom:20px}.print-controls button{padding:8px 14px;margin-right:12px}}@media print{body{font:'+size+'px/1.42 '+font+',serif;max-width:none;padding:0;background:#fff;color:#152533;orphans:3;widows:3}header{margin-bottom:16px;padding-bottom:12px}h1,h2,h3{color:#243c50;break-after:avoid-page}h1{font-size:22pt}h2{font-size:15pt;margin:18px 0 8px}p{margin:7px 0;orphans:3;widows:3}a{color:#234e72}.brand,.monogram{color:#604a27}.sub,figcaption{color:#425566}.dd-comparison-block,figure{background:#fff;border:0;border-radius:0;padding:0;margin:12px 0}.dd-comparison-block:before{display:none}table{font-size:9.5pt;table-layout:fixed}td,th{background:#fff;color:#152533;border-color:#8995a0;padding:6px}th{background:#e7edf0;color:#20384b}figure,.wne-print-figure-group{break-inside:avoid-page;page-break-inside:avoid}.wne-print-figure-group img,figure img{max-height:75vh;object-fit:contain}.print-controls{display:none!important}}'+(layout.brandedPrint?'':'@media print{body,h1,h2,h3,figcaption{color:#111}a{color:#111}th{background:#eee;color:#111}td,th{border-color:#777;color:#111}}')+'</style></head><body><div class="print-controls"><button onclick="window.print()">Print / Save as PDF</button><span>Open the print dialog for exact page count and page boundaries · turn off browser headers/footers if not wanted</span></div>'+(layout.brandedPrint?'<header><span class="monogram">DD</span><span><span class="brand">DISCLOSURE DESK</span><br><span class="sub">RESEARCH STUDIO · INVESTIGATION REPORT</span></span></header>':'')+(doc.wne_structure==='single'?'':'<h1>'+esc(doc.bookTitle)+'</h1>')+body+'</body></html>';
}
async function androidExport(type,filename,blob){
 if(blob.size>8*1024*1024)throw Error('Android export exceeds 8 MB. Use the website to export this document.');
 const encoded=await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result).split(',')[1]);
  reader.onerror=()=>reject(Error('Export could not be read'));
  reader.readAsDataURL(blob);
 });
 window.DDWNEAndroid.postMessage(JSON.stringify({type,filename,data:encoded}));
}
function download(blob,filename){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
window.WNEOpenPrintPreview=()=>{
 // Open synchronously on the click, detach the opener before any content loads.
 const preview=window.open('about:blank','_blank');
 if(!preview)throw Error('Allow popups to open the print/PDF preview');
 try{preview.opener=null;preview.document.title='Preparing PDF…';preview.document.body.textContent='Preparing your saved report…';return preview}catch(e){preview.close();throw e}
};
window.WNEHostedExport=async (path,preview)=>{
 const api=window.WNECloudIntegration;
 if(!api?.readSavedDocument)throw Error('Cloud integration is unavailable');
 const doc=await api.readSavedDocument();
 if(path==='/api/research/export-docx'){
  if(!window.DDResearchDocx?.exportFile)throw Error('Word export module unavailable');
  const blob=await window.DDResearchDocx.exportFile(doc);
  const filename=window.WNEDocumentFormat.exportName(doc)+'.docx';
  if(window.DDWNEAndroid)await androidExport('docx',filename,blob);else download(blob,filename);
  return;
 }
 if(path==='/research-print'){
  const blob=new Blob([printDocument(doc)],{type:'text/html'});
  if(window.DDWNEAndroid){await androidExport('print',window.WNEDocumentFormat.exportName(doc),blob);return;}
  const url=URL.createObjectURL(blob);
  const w=preview;
  if(!w||w.closed){URL.revokeObjectURL(url);throw Error('Print preview was closed. Open Export PDF again.')}
  try{w.location.replace(url)}catch(e){URL.revokeObjectURL(url);throw e}
  setTimeout(()=>URL.revokeObjectURL(url),120000);return;
 }
 throw Error('Unrecognised export');
};
})();
