import * as pdfjs from './pdfjs-5.6.205.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs-worker-5.6.205.mjs';
const $ = id => document.getElementById(id);
const source = $('official-pdf').href;
const canonical = 'https://uapdisclosuredesk.com/baass-ten-month-report';
const limit = 100 * 1024 * 1024;
const EXPECTED_PAGES = 538;
const archivedHash='e77a2ce47520686fe2cacc55ce8fdf7820a7614a4eefe9cc0c75b19dff7f4472';
let doc, task, renderTask, renderGeneration=0, loadGeneration=0, searchGeneration=0, aborter;
let textAllowed=false;
let page=1, zoom=1, matches=[], matchIndex=-1, activeQuery='', textCache=new Map(), searchRunning=false, scanned=0, missing=0;
const clean = value => String(value??'').normalize('NFKC').replace(/\s+/g,' ').trim();
const pattern = q => new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu');
const status = (id, value) => { $(id).textContent = value; };
function readLink() {
  const p = new URLSearchParams(location.hash.slice(1));
  const n=Number(p.get('page'));
  return {page:Number.isInteger(n)&&n>0?Math.min(n,EXPECTED_PAGES):1,q:clean(p.get('q')).slice(0,120)};
}
function shareLink() {
  const p=new URLSearchParams({page:String(page)});
  if($('include-query').checked && activeQuery) p.set('q',activeQuery);
  return canonical+'#'+p.toString();
}
async function copy() {
  const url=shareLink();
  try { await navigator.clipboard.writeText(url);status('share-status','Disclosure Desk link copied.'); }
  catch { status('share-status','Copy this link: '+url); }
}
$('copy-page').onclick=copy;
$('share-report').onclick=async()=>{
  try{if(navigator.share){await navigator.share({title:'BAASS Ten Month Report · Disclosure Desk',url:canonical});return;}}catch(e){if(e.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(canonical);status('report-share-status','Disclosure Desk report link copied.');}catch{status('report-share-status','Copy this link: '+canonical);}
};
$('share-page').onclick=async()=>{
  const url=shareLink();
  if(navigator.share) { try{await navigator.share({title:'BAASS Ten Month Report · Disclosure Desk',text:'DOW-UAP-D172 · PDF page '+page,url});return;}catch(e){if(e.name==='AbortError')return;} }
  await copy();
};
function nav() {
  $('prev-page').disabled=!doc||page<=1;$('next-page').disabled=!doc||page>=doc.numPages;
  $('page-number').value=page;$('page-number').max=doc?.numPages||EXPECTED_PAGES;
  $('page-total').textContent='of '+(doc?.numPages||EXPECTED_PAGES);
  $('prev-match').disabled=matchIndex<=0;
  $('next-match').disabled=!matches.length||matchIndex>=matches.length-1;
}
async function getText(n,current=doc) {
  if(textCache.has(n))return textCache.get(n);
  const p=await current.getPage(n);
  const content=await p.getTextContent();
  const string=clean(content.items.map(i=>i.str||'').join(' '));
  if(current===doc)textCache.set(n,string);
  return string;
}
async function render(n) {
  if(!doc)return; const current=doc; const generation=++renderGeneration;
  if(renderTask){renderTask.cancel();try{await renderTask.promise;}catch{}}
  page=Math.max(1,Math.min(doc.numPages,n));nav();status('page-status','Rendering PDF page '+page+'…');
  $('pdf-page').hidden=true;status('page-text','Loading readable text…');
  try{
    const pdfPage=await current.getPage(page);
    if(generation!==renderGeneration||current!==doc)return;
    const natural=pdfPage.getViewport({scale:1});
    const width=Math.max(250,$('page-pane').clientWidth-20);
    const scale=Math.min(3.0,width/natural.width*zoom);
    const viewport=pdfPage.getViewport({scale});
    let pixelRatio=Math.min(devicePixelRatio||1,2);
    pixelRatio=Math.min(pixelRatio,Math.sqrt(6_000_000/(viewport.width*viewport.height)));
    const canvas=$('pdf-page');
    canvas.width=Math.ceil(viewport.width*pixelRatio);canvas.height=Math.ceil(viewport.height*pixelRatio);
    canvas.style.width=Math.ceil(viewport.width)+'px';canvas.style.height=Math.ceil(viewport.height)+'px';
    canvas.hidden=false;
    const pending=pdfPage.render({canvas,viewport,transform:pixelRatio===1?null:[pixelRatio,0,0,pixelRatio,0,0]});
    renderTask=pending;await pending.promise;
    if(generation!==renderGeneration||current!==doc)return;
    status('page-status','PDF page '+page+' of '+doc.numPages);
    const text=textAllowed?await getText(page,current):'';
    if(generation===renderGeneration&&current===doc) status('page-text',textAllowed?(text||'No readable text layer on this page; inspect the page image.'):'Text copying is restricted by this PDF. Use search to find matching page numbers.');
  }catch(e){
    if(generation===renderGeneration&&current===doc&&e.name!=='RenderingCancelledException'){
      $('pdf-page').hidden=true;status('page-status','This page could not be rendered. You can still try text search or open the original PDF.');
      try{const text=textAllowed?await getText(page,current):'';if(generation===renderGeneration)status('page-text',textAllowed?(text||'No readable text layer.'):'Text copying is restricted by this PDF.');}catch{if(generation===renderGeneration)status('page-text','Text unavailable.');}
    }
  }
}
function searchSummary() {
  const found=matches.length;
  let result = found ? (matchIndex>=0?(matchIndex+1)+' of ':'')+found+' matching pages' : (searchRunning?'No matching pages yet':'No matching pages');
  if(searchRunning)result+=' · searched '+scanned+' of '+doc.numPages+' pages';
  else result+=' · '+scanned+' pages searched';
  if(missing)result+=' · '+missing+' pages without readable text or inaccessible';
  status('search-status',result);nav();
}
function showMatch(i) {
  if(i<0||i>=matches.length)return;
  matchIndex=i;const m=matches[i]; const box=$('search-snippet');box.replaceChildren();
  const lbl=document.createElement('strong');lbl.textContent='PDF page '+m.page+' · '+m.count+' occurrence'+(m.count===1?'':'s');box.append(lbl);
  if(textAllowed){box.append(document.createTextNode(' · '+m.before));const mark=document.createElement('mark');mark.textContent=m.hit;box.append(mark,document.createTextNode(m.after));}box.hidden=false;
  searchSummary();render(m.page);
}
async function search(q,preferredPage=0) {
  if(!doc)return; q=clean(q).slice(0,120);const generation=++searchGeneration;const current=doc;
  activeQuery=q;matches=[];matchIndex=-1;scanned=0;missing=0;$('search-snippet').hidden=true;
  if(!q){searchRunning=false;$('stop-search').hidden=true;status('search-status','Enter a keyword or phrase.');nav();return;}
  searchRunning=true;$('stop-search').hidden=false;status('search-status','Searching document text…');nav();
  const re=pattern(q);
  // Bounded batches reduce worker round-trips while keeping memory and cancellation predictable.
  const batchSize=6;
  for(let first=1;first<=current.numPages;first+=batchSize){
    if(generation!==searchGeneration||current!==doc)return;
    const stop=Math.min(current.numPages,first+batchSize-1);
    const texts=await Promise.all(Array.from({length:stop-first+1},(_,i)=>getText(first+i,current).catch(()=>'')));
    if(generation!==searchGeneration||current!==doc)return;
    for(let i=0;i<texts.length;i++){
      const n=first+i,text=texts[i];scanned=n;if(!text)missing++;
      const hits=[...text.matchAll(re)];
      if(hits.length){
        const h=hits[0],start=h.index,end=start+h[0].length;
        matches.push({page:n,count:hits.length,...(textAllowed?{before:(start>95?'…':'')+text.slice(Math.max(0,start-95),start),hit:h[0],after:text.slice(end,end+95)+(text.length>end+95?'…':'')}: {})});
        if(preferredPage===n)showMatch(matches.length-1); else if(!preferredPage&&matchIndex<0)showMatch(0);
      }
    }
    searchSummary();await new Promise(r=>setTimeout(r,0));
  }
  if(generation===searchGeneration){searchRunning=false;$('stop-search').hidden=true;searchSummary();}
}
const findQuery=()=>search($('document-query').value);
$('find-query').addEventListener('click',findQuery);
$('search-form').onsubmit=e=>{e.preventDefault();findQuery();};
$('document-query').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();findQuery();}});
$('stop-search').onclick=()=>{searchGeneration++;searchRunning=false;$('stop-search').hidden=true;searchSummary();status('search-status',$('search-status').textContent+' · stopped early');};
$('prev-match').onclick=()=>showMatch(matchIndex-1);$('next-match').onclick=()=>showMatch(matchIndex+1);
$('prev-page').onclick=()=>render(page-1);$('next-page').onclick=()=>render(page+1);
$('page-number').onchange=()=>{const n=Number($('page-number').value);if(Number.isInteger(n))render(n);else nav();};
$('zoom-in').onclick=()=>{zoom=Math.min(3,zoom*1.25);render(page);};
$('zoom-out').onclick=()=>{zoom=Math.max(.5,zoom/1.25);render(page);};
$('zoom-fit').onclick=()=>{zoom=1;render(page);};
let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(doc&&zoom===1)render(page);},150);});
function clear() {
  searchGeneration++;renderGeneration++;loadGeneration++;
  aborter?.abort();aborter=null;renderTask?.cancel();renderTask=null;
  const old=task;task=null;doc=null;if(old)old.destroy().catch(()=>{});
  textCache=new Map();matches=[];matchIndex=-1;searchRunning=false;activeQuery='';zoom=1;textAllowed=false;
  $('reader').hidden=true;$('cancel-load').hidden=true;$('stop-search').hidden=true;
  $('pdf-page').width=1;$('pdf-page').height=1;$('pdf-page').hidden=true;
  $('local-pdf').value='';$('load-source').disabled=false;status('page-text','');status('search-snippet','');$('search-snippet').hidden=true;status('share-status','');status('search-status','');status('page-status','');$('document-query').value='';$('include-query').checked=false;page=1;nav();
}
function begin() {clear();const token=loadGeneration;$('load-source').disabled=true;$('cancel-load').hidden=false;return token;}
async function loadBytes(bytes,token,origin) {
  if(token!==loadGeneration)return;
  if(bytes.byteLength>limit||bytes.byteLength===0)throw Error('PDF exceeds size limit or is empty');
  let archiveMatch=false;try{const digest=await crypto.subtle.digest('SHA-256',bytes);archiveMatch=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===archivedHash;}catch{}
  if(token!==loadGeneration)return;
  task=pdfjs.getDocument({data:bytes,isEvalSupported:false,useWasm:false,enableXfa:false,disableFontFace:false,useSystemFonts:true});
  const loaded=await task.promise;if(token!==loadGeneration)return;
  if(loaded.numPages!==EXPECTED_PAGES){await task.destroy();task=null;throw Error('This reader expects the reported 538-page report. This file has '+loaded.numPages+' pages.');}
  let permissions;try{permissions=await loaded.getPermissions();}catch{}
  if(token!==loadGeneration)return;
  textAllowed=permissions===null||Array.isArray(permissions)&&permissions.includes(pdfjs.PermissionFlag.COPY);
  doc=loaded;$('page-text-details').hidden=!textAllowed;$('reader').hidden=false;$('cancel-load').hidden=true;$('load-source').disabled=false;
  status('load-status',origin+' · '+doc.numPages+' PDF pages. '+(archiveMatch?'Checksum matches the independent archived copy; government copy not independently authenticated.':'Page count checked; file not independently authenticated.')+' '+(textAllowed?'':'Text copying restricted: find matching pages only.')+'');
  const deep=readLink();$('document-query').value=deep.q;
  $('reader').scrollIntoView({block:'start',behavior:'instant'});await render(deep.page);
  if(deep.q&&token===loadGeneration)search(deep.q,deep.page);
}
function error(token,e,remote=false){
  if(token!==loadGeneration)return;
  clear();status('load-status',remote?'The government host did not allow this in-page download. Open the official PDF link, save it to your device, then choose the downloaded PDF.':(e?.message||'Could not open PDF. Choose the downloaded report.'));
}
$('load-source').onclick=async()=>{
  const token=begin();aborter=new AbortController();const signal=aborter.signal;status('load-status','Requesting original government PDF…');
  try{
    const response=await fetch(source,{mode:'cors',credentials:'omit',signal,referrerPolicy:'no-referrer'});
    if(!response.ok||!response.body)throw Error('Source unavailable');
    const length=Number(response.headers.get('content-length')||0);if(length>limit)throw Error('File too large');
    const stream=response.body.getReader();let total=0;const chunks=[];
    while(true){const {done,value}=await stream.read();if(done)break;total+=value.byteLength;if(total>limit){await stream.cancel();throw Error('File too large');}chunks.push(value);if(token!==loadGeneration)return;status('load-status','Downloading PDF · '+(total/1048576).toFixed(1)+' MB'+(length?' of '+(length/1048576).toFixed(1)+' MB':''));}
    const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}await loadBytes(bytes,token,'Loaded from the official source');
  }catch(e){error(token,e,true);}
};
$('local-pdf').onchange=async()=>{const file=$('local-pdf').files[0];if(!file)return;const token=begin();status('load-status','Opening local PDF privately…');try{if(file.size>limit)throw Error('File exceeds 100 MB.');await loadBytes(new Uint8Array(await file.arrayBuffer()),token,'Opened local copy');}catch(e){error(token,e);}};
$('cancel-load').onclick=()=>{clear();status('load-status','Loading cancelled.');};
$('close-document').onclick=()=>{clear();status('load-status','Document closed. File and search cleared from this reader.');$('load-source').focus();};
const deep=readLink();if(deep.page!==1||deep.q)status('load-status','Shared link: PDF page '+deep.page+(deep.q?' · keyword: '+deep.q:'')+'. Open the report to continue.');
