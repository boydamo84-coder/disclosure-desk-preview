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
 const doc=window.wneCaptureDocument(),refs=new Map(),urls=new Map();
 for(const chapter of doc.chapters){
  const parsed=new DOMParser().parseFromString(chapter.html,'text/html');
  for(const a of parsed.querySelectorAll('a[data-wne-citation]')){
   const url=safeURL(a.getAttribute('href')),n=Number(a.dataset.wneCitation),title=a.getAttribute('title')||url;
   if(!url||!Number.isInteger(n)||n<1||n>500)continue;
   if((refs.has(n)&&refs.get(n).url!==url)||(urls.has(url)&&urls.get(url)!==n))throw Error('Conflicting citation numbers detected. Check the document’s reference collection before generating a bibliography.');
   refs.set(n,{url,title,number:n});urls.set(url,n);
  }
 }
 if(!refs.size)throw Error('No linked citations in this document yet. Insert saved sources or a comparison first; older plain-text citations must be reviewed manually.');
 const range=position(),ed=restore(range),html='<h2>References</h2>'+[...refs.values()].sort((a,b)=>a.number-b.number).map(r=>'<p>['+r.number+'] '+escape(r.title)+' — <a href="'+escape(r.url)+'">'+escape(r.url)+'</a></p>').join('');
 if(!document.execCommand('insertHTML',false,html))throw Error('Bibliography could not be inserted.');
 ed.dispatchEvent(new Event('input',{bubbles:true}));
 return refs.size;
}
function publicCandidates(){
 let used=new Map();try{used=numbering().existing()}catch{}
 return ledger().flatMap(r=>{
  const url=safeURL(r?.url),title=String(r?.title||'').replace(/[\r\n|]/g,' ').trim().slice(0,400);
  return title&&url?[{title,url,number:used.get(url)||null}]:[];
 });
}
window.DDWNECitations=Object.freeze({project,ledger,safeURL,register,anchor,insert,position,bibliography,publicCandidates,numbering,numberFor});
})();
