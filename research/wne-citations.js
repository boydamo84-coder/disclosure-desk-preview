/* W.NE browser-local citation collections. No automatic public disclosure.
   Anchored citation identity is saved in the document; legacy plain [n] stays unchanged. */
(()=>{
'use strict';
const prefix='wne_research_references_v1',linkKey='wne_research_doc_project_links_v1';
const safeJSON=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
const safeURL=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1800?u.href:null}catch{return null}};
const project=()=>{const id=new URLSearchParams(location.search).get('id'),v=safeJSON(linkKey,{})[id];return typeof v==='string'&&/^p_[a-z0-9-]{1,60}$/.test(v)?v:'legacy'};
const key=p=>p==='legacy'?prefix:prefix+'_'+p;
const ledger=(p=project())=>{const entries=safeJSON(key(p),[]);return Array.isArray(entries)?entries.slice(0,500):[]};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let last=null;
const editor=()=>document.getElementById('editor');
const active=()=>typeof data!=='undefined'?data?.active:null;
const capture=()=>{
 const sel=window.getSelection(),ed=editor();
 if(!ed||!sel?.rangeCount||!ed.contains(sel.getRangeAt(0).commonAncestorContainer))return null;
 const range=sel.getRangeAt(0).cloneRange();range.collapse(false);
 return {range,active:active()};
};
document.addEventListener('selectionchange',()=>{const found=capture();if(found)last=found});
const position=()=>capture()||last;
function restore(saved=position()){
 const ed=editor();if(!ed?.isContentEditable)throw Error('Open an editable section first.');
 ed.focus();
 let range;
 if(saved?.active===active()&&saved.range.startContainer.isConnected&&ed.contains(saved.range.startContainer))range=saved.range.cloneRange();
 else{range=document.createRange();range.selectNodeContents(ed);range.collapse(false);}
 const sel=getSelection();sel.removeAllRanges();sel.addRange(range);return ed;
}
// Numbers are document-local; a source URL is the durable identity. Never
// renumber existing anchors or reuse numbers found in older text/bibliographies.
function numbering(){
 const doc=window.wneCaptureDocument(),byURL=new Map(),byNumber=new Map();let highest=0;
 for(const chapter of doc.chapters){
  const parsed=new DOMParser().parseFromString(chapter.html,'text/html');
  for(const a of parsed.querySelectorAll('a[data-wne-citation]')){
   const url=safeURL(a.getAttribute('href')),n=Number(a.dataset.wneCitation);
   if(!url||!Number.isInteger(n)||n<1||n>500)continue;
   if((byNumber.has(n)&&byNumber.get(n)!==url)||(byURL.has(url)&&byURL.get(url)!==n))
    throw Error('Conflicting old citations: review their numbers and source links before adding new ones.');
   byURL.set(url,n);byNumber.set(n,url);highest=Math.max(highest,n);
  }
  for(const match of (parsed.body.textContent||'').matchAll(/\[([1-9]\d{0,2})\]/g)){const n=Number(match[1]);if(n<=500)highest=Math.max(highest,n)}
 }
 return {existing:()=>new Map(byURL),next(value){const url=safeURL(value);if(!url)throw Error('A valid HTTPS source link is required.');
  if(byURL.has(url))return byURL.get(url);
  if(highest>=500)throw Error('This document has reached its citation numbering limit (500). Existing citations are unchanged.');
  const number=++highest;byURL.set(url,number);byNumber.set(number,url);return number;
 }};
}
function numberFor(url){return numbering().next(url)}
function register(source,p=project(),numbers=numbering()){
 if(p!==project())throw Error('Choose the document’s linked reference collection first.');
 const url=safeURL(source.url),title=String(source.title||'').trim().slice(0,400);if(!url||!title)throw Error('A title and a public HTTPS source link are required.');
 const number=numbers.next(url);
 const entries=ledger(p),idx=entries.findIndex(r=>safeURL(r?.url)===url);
 if(idx<0&&entries.length>=500)throw Error('Reference collection is full.');
 const record=idx>=0?entries[idx]:{title,url,publisher:String(source.publisher||new URL(url).hostname).slice(0,100),addedAt:new Date().toISOString()};
 if(idx<0)localStorage.setItem(key(p),JSON.stringify([...entries,record]));
 return {title:String(record.title||title).slice(0,400),url,number,publisher:String(record.publisher||new URL(url).hostname)};
}
function anchor(ref){
 const a=document.createElement('a');a.href=ref.url;a.dataset.wneCitation=String(ref.number);a.title=ref.title;a.textContent='['+ref.number+']';return a;
}
function insert(ref,style,saved){
 const ed=restore(saved),prefix=style==='academic'?'':escape(ref.title.replace(/[.!?]+$/,''))+'. Source: '+escape(ref.publisher)+'. ';
 if(!document.execCommand('insertHTML',false,prefix+anchor(ref).outerHTML))throw Error('Editor did not accept this citation.');
 ed.dispatchEvent(new Event('input',{bubbles:true}));
}
function bibliography(){
 const refs=documentReferences();
 if(!refs.length)throw Error('No linked citations in this document yet. Insert saved sources or a comparison first; older plain-text citations must be reviewed manually.');
 const range=position(),ed=restore(range),html='<h2>References</h2>'+refs.map(r=>'<p>['+r.number+'] '+escape(r.title)+' — <a href="'+escape(r.url)+'">'+escape(r.url)+'</a></p>').join('');
 if(!document.execCommand('insertHTML',false,html))throw Error('Bibliography could not be inserted.');
 ed.dispatchEvent(new Event('input',{bubbles:true}));
 return refs.length;
}
function documentReferences(){
 const doc=window.wneCaptureDocument(),refs=new Map(),urls=new Map();
 const saved=new Map(ledger().map(r=>[safeURL(r?.url),r]));
 for(const chapter of doc.chapters){
  const parsed=new DOMParser().parseFromString(chapter.html,'text/html');
  for(const a of parsed.querySelectorAll('a[data-wne-citation]')){
   const url=safeURL(a.getAttribute('href')),n=Number(a.dataset.wneCitation),title=a.getAttribute('title')||url;
   if(!url||!Number.isInteger(n)||n<1||n>500)continue;
   if((refs.has(n)&&refs.get(n).url!==url)||(urls.has(url)&&urls.get(url)!==n))throw Error('Conflicting citation numbers detected. Check the document’s reference collection before generating a bibliography.');
   refs.set(n,{...saved.get(url),url,title,number:n});urls.set(url,n);
  }
 }
 return [...refs.values()].sort((a,b)=>a.number-b.number);
}
const line = value => typeof value==='string' ? value.replace(/[\u0000-\u001f\u007f-\u009f]+/g,' ').trim() : '';
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function sourceDate(value){
 const date=line(value);
 if(!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(date))return '';
 const full=(date+'-01-01').slice(0,10),parsed=new Date(full+'T00:00:00Z');
 return Number.isFinite(parsed.valueOf())&&parsed.toISOString().slice(0,10)===full ? date : '';
}
const texChars={'\\':'\\textbackslash{}','{':'\\{','}':'\\}','#':'\\#','$':'\\$','%':'\\%','&':'\\&','_':'\\_','~':'\\textasciitilde{}','^':'\\textasciicircum{}'};
const tex=value=>value.replace(/[\\{}#$%&_~^]/g,ch=>texChars[ch]);
function exportReferences(format,scope){
 if(!['apa','bibtex','ris'].includes(format)||!['document','collection'].includes(scope))throw Error('Choose a reference format and scope.');
 const refs=scope==='collection'?ledger():documentReferences(),seen=new Set(),records=[];
 for(const ref of refs){
  const url=safeURL(ref?.url),title=line(ref?.title);
  if(!url||!title||seen.has(url))continue;
  seen.add(url);
  const publisher=line(ref.publisher);
  records.push({title,url,date:sourceDate(ref.date),publisher:publisher===new URL(url).hostname?'':publisher,
   locator:line(ref.locator),attribution:line(ref.attribution),basis:line(ref.basis)});
 }
 if(!records.length)throw Error(scope==='document'?'This document has no linked citations to export.':'This reference collection is empty.');
 if(format==='apa'){
  records.sort((a,b)=>a.title.localeCompare(b.title,'en'));
  return records.map(r=>{
   const [year,month,day]=r.date.split('-');
   const date=year+(month?', '+months[Number(month)-1]:'')+(day?' '+Number(day):'');
   const title=/[.!?]$/.test(r.title)?r.title:r.title+'.';
   return [title,'('+(date||'n.d.')+').',r.publisher?r.publisher.replace(/\.$/,'')+'.':'',r.url].filter(Boolean).join(' ');
  }).join('\n\n')+'\n';
 }
 return records.map((r,i)=>{
  const note=[r.locator,r.attribution,r.basis].filter(Boolean).join(' · ');
  if(format==='ris'){
   return [['TY','ELEC'],['TI',r.title],['PY',r.date.slice(0,4)],['DA',r.date.replace(/-/g,'/')],['PB',r.publisher],['UR',r.url],['N1',note]]
    .filter(([,value])=>value).map(([tag,value])=>tag+'  - '+value).join('\r\n')+'\r\nER  - ';
  }
  const fields=[['title',tex(r.title)],['year',r.date.slice(0,4)],['date',r.date],['howpublished',tex(r.publisher)],
   ['url',r.url.replace(/[{}\\]/g,ch=>'%'+ch.charCodeAt(0).toString(16).toUpperCase())],['note',tex(note)]];
  return '@misc{wne'+(i+1)+',\n'+fields.filter(([,value])=>value).map(([key,value])=>'  '+key+' = {'+value+'}').join(',\n')+'\n}';
 }).join(format==='ris'?'\r\n\r\n':'\n\n')+(format==='ris'?'\r\n':'\n');
}
function publicCandidates(){
 let used=new Map();try{used=numbering().existing()}catch{}
 return ledger().flatMap(r=>{
  const url=safeURL(r?.url),title=String(r?.title||'').replace(/[\r\n|]/g,' ').trim().slice(0,400);
  return title&&url?[{title,url,number:used.get(url)||null}]:[];
 });
}
window.DDWNECitations=Object.freeze({project,ledger,safeURL,register,anchor,insert,position,bibliography,exportReferences,publicCandidates,numbering,numberFor});
})();
