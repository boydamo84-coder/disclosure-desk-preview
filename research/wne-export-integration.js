/* Export adapter for the EXISTING W.NE Research Edition File menu.
   Uses the last confirmed Supabase save; original Python exporter remains unchanged.
   Images/tables follow the already developed browser DOCX module and regression tests.
*/
(()=>{
'use strict';
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function printDocument(doc){
 const clean=window.DOMPurify?.sanitize;
 if(!clean)throw Error('HTML sanitizer unavailable; PDF export refused');
 const font=['Georgia','Arial','Times New Roman','Courier New'].includes(doc.font)?doc.font:'Georgia';
 const size=Number.isInteger(doc.size)&&doc.size>=8&&doc.size<=72?doc.size:12;
 const body=doc.chapters.map(c=>{
  const template=document.createElement('template');
  template.innerHTML=clean(c.html,{ALLOWED_TAGS:['p','br','b','strong','i','em','u','s','blockquote','h1','h2','h3','ul','ol','li','table','thead','tbody','tr','td','th','a','div','span','hr','img','figure','figcaption'],ALLOWED_ATTR:['href','colspan','rowspan','src','alt','width','height','data-wne-font-size','class']});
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
  return '<section><h2>'+esc(c.title)+'</h2>'+template.innerHTML+'</section>';
 }).join('');
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(doc.bookTitle)+'</title><style>@page{size:A4;margin:18mm}*{box-sizing:border-box}body{font:'+size+'px/1.45 '+font+',serif;overflow-wrap:anywhere;margin:0 auto;max-width:920px;padding:26px;background:#081927;color:#ebdfca}header{border-bottom:2px solid #b79a64;padding:6px 0 18px;margin-bottom:28px;display:flex;gap:12px;align-items:center}.monogram{border:1px solid #b79a64;border-radius:7px;padding:10px;font:bold 15px Georgia;color:#d6b47d}.brand{color:#e3c18a;font:700 13px Georgia;letter-spacing:2px}.sub{font:9px Georgia;color:#b7ad97;letter-spacing:1px}h1,h2{color:#dfbd81;break-after:avoid}h1{font-size:24pt}h2{font-size:16pt}a{color:#eed09a;overflow-wrap:anywhere}.dd-comparison-block,figure{border:1px solid #475968;border-radius:9px;padding:12px;margin:18px 0;break-inside:auto}.dd-comparison-block{background:#10293c}.dd-comparison-block:before{content:"CASE COMPARISON";display:block;color:#dec28d;font:bold 10px Georgia;letter-spacing:2px;margin-bottom:12px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:10pt;overflow-wrap:anywhere}th,td{border:1px solid #4f6a7a;padding:8px;vertical-align:top}th{background:#29495f;color:#e7c990}td{background:#152d3f}thead{display:table-header-group}tr{break-inside:avoid;page-break-inside:avoid}.dd-comparison-block>p:first-child{break-after:avoid-page}.wne-print-reference{margin:9px 0;break-inside:avoid-page}.wne-print-reference>p,.wne-print-reference>div{margin:2px 0}.wne-print-small-table{break-inside:avoid-page}img{max-width:100%;height:auto}[data-wne-font-size="10"]{font-size:10px}[data-wne-font-size="11"]{font-size:11px}[data-wne-font-size="12"]{font-size:12px}[data-wne-font-size="13"]{font-size:13px}[data-wne-font-size="14"]{font-size:14px}[data-wne-font-size="15"]{font-size:15px}[data-wne-font-size="16"]{font-size:16px}[data-wne-font-size="18"]{font-size:18px}[data-wne-font-size="20"]{font-size:20px}[data-wne-font-size="22"]{font-size:22px}[data-wne-font-size="24"]{font-size:24px}figcaption{font-size:9pt;color:#c9b68c}@media screen{.print-controls{padding:12px;background:#233d50;margin-bottom:20px}.print-controls button{padding:8px 14px;margin-right:12px}}@media print{body{font:'+size+'px/1.42 '+font+',serif;max-width:none;padding:0;background:#fff;color:#152533;orphans:3;widows:3}header{margin-bottom:16px;padding-bottom:12px}h1,h2,h3{color:#243c50;break-after:avoid-page}h1{font-size:22pt}h2{font-size:15pt;margin:18px 0 8px}p{margin:7px 0;orphans:3;widows:3}a{color:#234e72}.brand,.monogram{color:#604a27}.sub,figcaption{color:#425566}.dd-comparison-block,figure{background:#fff;border:0;border-radius:0;padding:0;margin:12px 0}.dd-comparison-block:before{display:none}table{font-size:9.5pt;table-layout:fixed}td,th{background:#fff;color:#152533;border-color:#8995a0;padding:6px}th{background:#e7edf0;color:#20384b}figure{break-inside:avoid} .print-controls{display:none!important}}</style></head><body><div class="print-controls"><button onclick="window.print()">Print / Save as PDF</button><span>Print-friendly report · navy and gold header, readable light paper</span></div><header><span class="monogram">DD</span><span><span class="brand">DISCLOSURE DESK</span><br><span class="sub">RESEARCH STUDIO · INVESTIGATION REPORT</span></span></header><h1>'+esc(doc.bookTitle)+'</h1>'+body+'</body></html>';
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
  download(blob,'WNE-Research-Report.docx');return;
 }
 if(path==='/research-print'){
  const url=URL.createObjectURL(new Blob([printDocument(doc)],{type:'text/html'}));
  const w=preview;
  if(!w||w.closed){URL.revokeObjectURL(url);throw Error('Print preview was closed. Open Export PDF again.')}
  try{w.location.replace(url)}catch(e){URL.revokeObjectURL(url);throw e}
  setTimeout(()=>URL.revokeObjectURL(url),120000);return;
 }
 throw Error('Unrecognised export');
};
})();
