/* W.NE v0.9.74 — preserve real paragraph / line boundaries in Writer spelling.
 * CSS Custom Highlight never changes editor DOM, preserving formatting and cursor.
 * Hosted Research Edition sends bounded text to the authenticated Supabase spelling relay.
 */
(()=>{'use strict';
const editor=document.getElementById('editor');
const bridge=window.WNEWordDocument;
const manuscript=bridge.current;
const select=document.getElementById('wne-language');
const toggle=document.getElementById('wne-spellcheck');
const panel=document.getElementById('wne-spell-panel');
const label=document.getElementById('wne-spell-word');
const options=document.getElementById('wne-spell-choices');
const add=document.getElementById('wne-spell-add');
const dismiss=document.getElementById('wne-spell-dismiss');
const bar=document.getElementById('wne-language-bar');
if(!editor||!select||!toggle||!panel||!bar||document.documentElement.dataset.wneOffline==='true')return;
const supportsHighlight=Boolean(window.CSS&&CSS.highlights&&window.Highlight&&window.Range);
const status=document.createElement('span');status.id='wne-spell-status';status.setAttribute('role','status');
const retry=document.createElement('button');retry.type='button';retry.textContent='↻ Recheck writing';
retry.title='Retry LanguageTool writing checks';retry.style.cssText='padding:5px 8px;border-radius:7px;border:1px solid #a9926d;background:transparent;color:inherit;font-size:12px';
// Keep navigation inside the existing word suggestion popup, not in a tall
// permanent strip above the manuscript. Identical layout on mobile/desktop.
const review=document.createElement('nav');
review.id='wne-spell-review';review.setAttribute('aria-label','Writing findings navigation');
const reviewPosition=document.createElement('span');reviewPosition.id='wne-spell-review-position';
reviewPosition.setAttribute('aria-live','polite');
reviewPosition.textContent='No findings';
const settingsToggle=document.getElementById('wne-spell-toggle');
const count=document.createElement('span');count.id='wne-spell-count';count.setAttribute('aria-live','polite');
if(settingsToggle)settingsToggle.insertBefore(count,settingsToggle.lastElementChild);
function reviewButton(id,label,title){
 const button=document.createElement('button');button.id=id;button.type='button';
 button.textContent=label;button.title=title;button.setAttribute('aria-label',title);button.disabled=true;return button;
}
const previous=reviewButton('wne-spell-review-prev','‹','Previous writing finding');
const next=reviewButton('wne-spell-review-next','›','Next writing finding');
retry.id='wne-spell-review-retry';retry.textContent='↻ Recheck';
review.append(previous,reviewPosition,next);
panel.insertBefore(review,options);
const full=document.createElement('button');
full.type='button';full.id='wne-spell-full';full.textContent='Check entire document';
const startReview=document.createElement('button');
startReview.type='button';startReview.id='wne-spell-start-review';startReview.textContent='Start review';
startReview.onclick=()=>{if(matches.length){jumpReview(1);panel.querySelector('button:not([disabled])')?.focus()}else scanDocument(false,true)};
const fullResults=document.createElement('div');fullResults.id='wne-spell-full-results';fullResults.setAttribute('aria-live','polite');
const ignoreOnce=reviewButton('wne-spell-ignore-once','Ignore once','Ignore this occurrence');
const ignoreAll=reviewButton('wne-spell-ignore-all','Ignore all','Ignore matching findings in this document session');
dismiss.before(ignoreOnce,ignoreAll);
const manageDictionary=document.createElement('button');manageDictionary.type='button';manageDictionary.textContent='Personal dictionary';manageDictionary.id='wne-spell-dictionary-manager';
manageDictionary.onclick=async()=>{
 const origin=document.activeElement,d=document.createElement('dialog');d.className='dd-m34-dialog';d.setAttribute('aria-label','Personal dictionary');
 const heading=document.createElement('h2');heading.textContent='Personal dictionary';
 const intro=document.createElement('p');intro.textContent='Words ignored for this signed-in account on this device. Remove a word to check it again.';
 const list=document.createElement('div'),msg=document.createElement('p');msg.setAttribute('role','status');
 const close=document.createElement('button');close.textContent='Close';close.type='button';close.onclick=()=>d.close();
 d.append(heading,intro,list,msg,close);document.body.append(d);
 d.addEventListener('close',()=>{d.remove();origin?.focus({preventScroll:true})});d.showModal();close.focus();
 const load=async()=>{
  msg.textContent='Loading dictionary…';
  try{
   const response=await fetch('/api/proofread/dictionary'),payload=await response.json();if(!response.ok||!payload.ok)throw Error(payload.error||'Dictionary unavailable');
   list.replaceChildren();
   for(const word of payload.words){
    const row=document.createElement('div'),label=document.createElement('span'),remove=document.createElement('button');
    label.textContent=word+' ';remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+word+' from dictionary');
    remove.onclick=async()=>{remove.disabled=true;try{
     const r=await fetch('/api/proofread/dictionary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'remove',word})}),p=await r.json();
     if(!r.ok||!p.ok)throw Error(p.error||'Could not remove word');
     if(batch)batch.cancelled=true;fullResults.replaceChildren();schedule(100);row.remove();msg.textContent='Removed '+word;close.focus();
    }catch(e){msg.textContent=e.message;remove.disabled=false}};
    row.append(label,remove);list.append(row);
   }
   msg.textContent=payload.words.length?payload.words.length+' saved words':'No words added yet.';
  }catch(e){msg.textContent=e.message}
 };
 await load();
};
bar.append(status,startReview,retry,full,manageDictionary,fullResults);
let batch=null;
const ignoredWords=new Set(), ignoredOccurrences=new Set();
const findingKey=item=>item.category+'\n'+String(item.word).toLocaleLowerCase(select.value);
const occurrenceKey=(item,part)=>part+'\n'+item.start+'\n'+findingKey(item);

let matches=[],timer=0,generation=0,selected=null,requestActive=false,serviceUnavailable=false,activeReviewIndex=-1;
function statusMessage(message){status.textContent=message;}
function findingStatus(){
 const labels=['Spelling','Grammar','Punctuation','Style'];
 statusMessage(labels.map(label=>matches.filter(m=>m.category===label).length+' '+label.toLowerCase()).join(' · '));
}
function markBatchStale(){
 if(!fullResults.children.length)return;
 if(!fullResults.querySelector('[data-stale]')){
  const notice=document.createElement('p');notice.dataset.stale='true';notice.textContent='Results are from the last full-document check. Recheck to refresh counts.';
  fullResults.prepend(notice);
 }
}
function enabled(){return toggle.checked && ['en-GB','en-US'].includes(select.value) && editor.getAttribute('contenteditable')==='true';}
function updateReview(){
 const ready=matches.length>0&&enabled();
 ignoreOnce.disabled=!selected;ignoreAll.disabled=!selected;
 previous.disabled=!ready;next.disabled=!ready;
 const active=activeReviewIndex>=0&&activeReviewIndex<matches.length;
 reviewPosition.textContent=!ready?'No findings'
  :active?(activeReviewIndex+1)+' / '+matches.length
  :matches.length+' findings';
 count.textContent=ready?'· '+matches.length+' finding'+(matches.length===1?'':'s'):'';
}
function clearHighlights(){
 if(supportsHighlight){
  CSS.highlights.delete('wne-spelling');CSS.highlights.delete('wne-grammar');
  CSS.highlights.delete('wne-punctuation');CSS.highlights.delete('wne-review-active');
 }
 matches=[];activeReviewIndex=-1;updateReview();
}
function hidePanel(){
 panel.hidden=true;selected=null;activeReviewIndex=-1;
 if(supportsHighlight)CSS.highlights.delete('wne-review-active');
 updateReview();
}
function nodes(){const list=[],walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);while(walker.nextNode())list.push(walker.currentNode);return list;}
// Writer's contenteditable stores Enter as <div>/<p>/<br> boundaries.
// element.textContent silently joins adjacent blocks ("shop" + "Dr" => "shopDr").
// Build a *read-only* spelling snapshot that includes these visible line breaks.
// Track each text node's virtual and original UTF-16 offsets, so no extra
// newlines are ever inserted into the manuscript or into the correction range.
function spellingSnapshot(root=editor){
  let text='',rawPosition=0;const spans=[];
  const block=/^(?:DIV|P|LI|UL|OL|BLOCKQUOTE|H[1-6]|PRE|SECTION|ARTICLE|TABLE|TR|TD)$/;
  function lineBreak(){if(text.length&&!text.endsWith('\n'))text+='\n';}
  function walk(node){
    if(node.nodeType===Node.TEXT_NODE){
      const value=node.nodeValue||'';
      if(value){const vStart=text.length;text+=value;
        spans.push({vStart,vEnd:text.length,rStart:rawPosition,rEnd:rawPosition+value.length});}
      rawPosition+=value.length;return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    if(node.tagName==='BR'){lineBreak();return;}
    const isBlock=node!==root&&block.test(node.tagName);
    if(isBlock)lineBreak();
    for(const child of node.childNodes)walk(child);
    if(isBlock)lineBreak();
  }
  for(const child of root.childNodes)walk(child);
  return {text,raw:root.textContent||'',spans};
}
function mapSpellingMatch(item,snapshot){
  const a=snapshot.spans.find(s=>item.start>=s.vStart&&item.start<s.vEnd);
  const b=snapshot.spans.find(s=>item.end>s.vStart&&item.end<=s.vEnd);
  if(!a||!b)return null;
  const start=a.rStart+item.start-a.vStart;
  const end=b.rStart+item.end-b.vStart;
  // Reject a match that traverses a visually separate paragraph / line.
  if(start<0||end<=start||snapshot.raw.slice(start,end)!==item.word)return null;
  return {...item,start,end};
}
function atOffset(index,all,preferNext=false){let cursor=0;for(let i=0;i<all.length;i++){const n=all[i],end=cursor+n.nodeValue.length;if(index>=cursor&&(index<end||(index===end&&(!preferNext||i===all.length-1))))return {node:n,index:index-cursor};cursor=end;}return null;}
function makeRange(first,last,all){const a=atOffset(first,all,true),b=atOffset(last,all,false);if(!a||!b)return null;try{const r=document.createRange();r.setStart(a.node,a.index);r.setEnd(b.node,b.index);return r;}catch{return null;}}
function paint(snapshot,items){clearHighlights();if(!enabled()||editor.textContent!==snapshot.raw)return;
  const all=nodes(),valid=[],ranges={Spelling:[],Grammar:[],Punctuation:[]};
  for(const item of items){if(!Number.isInteger(item.start)||!Number.isInteger(item.end)||item.start<0||item.end<=item.start||item.end>snapshot.text.length)continue;
    if(snapshot.text.slice(item.start,item.end)!==item.word)continue;
    const mapped=mapSpellingMatch(item,snapshot);
    if(!mapped||ignoredWords.has(findingKey(mapped))||ignoredOccurrences.has(occurrenceKey(mapped,manuscript()?.active)))continue;
    const r=makeRange(mapped.start,mapped.end,all);if(!r||r.toString()!==mapped.word)continue;
    const category=['Spelling','Grammar','Punctuation','Style'].includes(mapped.category)?mapped.category:'Spelling';
    valid.push({...mapped,category});ranges[category==='Style'?'Grammar':category].push(r);
  }
  matches=valid;
  if(supportsHighlight){
    if(ranges.Spelling.length)CSS.highlights.set('wne-spelling',makeHighlight(ranges.Spelling));
    if(ranges.Grammar.length)CSS.highlights.set('wne-grammar',makeHighlight(ranges.Grammar));
    if(ranges.Punctuation.length)CSS.highlights.set('wne-punctuation',makeHighlight(ranges.Punctuation));
  }
  statusMessage(`${matches.filter(m=>m.category==='Spelling').length} spelling · ${matches.filter(m=>m.category==='Grammar').length} grammar · ${matches.filter(m=>m.category==='Punctuation').length} punctuation · ${matches.filter(m=>m.category==='Style').length} style`);
  updateReview();
}
function makeHighlight(ranges){const highlight=new Highlight();for(const range of ranges)highlight.add(range);return highlight;}
function schedule(ms=700,retain=false){clearTimeout(timer);generation++;if(!retain)clearHighlights();hidePanel();
  if(!toggle.checked){statusMessage('Spellcheck off');return;}
  if(!['en-GB','en-US'].includes(select.value)){statusMessage('Browser dictionary for this language');return;}
  if(batch)return;
  if(serviceUnavailable){statusMessage('LanguageTool not ready — tap ↻ Check spelling');return;}
  if(editor.getAttribute('contenteditable')!=='true'){statusMessage('Waiting for Writer to unlock');return;}
  const snapshot=spellingSnapshot();if(snapshot.text.length<2){statusMessage('Ready · checks as you type');return;}
  if(snapshot.text.length>4000){statusMessage('Long section · choose Recheck or Check entire document');return;}
  const gen=generation;const language=select.value;
  timer=setTimeout(()=>scan(snapshot,language,gen,retain),ms);
}
async function check(text,language){
 const response=await fetch('/api/writer/live-spelling',{method:'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:JSON.stringify({text,language})});
 const result=await response.json();
 if(!response.ok||!result.ok)throw Error(result.error||'Spelling service unavailable');
 return Array.isArray(result.matches)?result.matches:[];
}
async function scan(snapshot,language,ticket,retain){
 if(requestActive||batch){if(!batch&&ticket===generation)schedule(300,retain);return;}
 requestActive=true;statusMessage('Checking writing…');
 try{
  const found=await check(snapshot.text,language);
  if(ticket===generation&&enabled()&&select.value===language&&spellingSnapshot().text===snapshot.text)paint(snapshot,found);
 }catch{
  if(ticket!==generation)return;
  serviceUnavailable=true;clearHighlights();statusMessage('LanguageTool unavailable · tap Recheck to retry');
 }finally{requestActive=false;}
}
function* chunks(text){
 let start=0;
 while(start<text.length){
  let end=Math.min(text.length,start+3900);
  if(end<text.length){
   const tail=text.slice(start+2900,end);
   const boundary=Math.max(tail.lastIndexOf('\n'),tail.lastIndexOf('. '),tail.lastIndexOf(' '));
   if(boundary>=0)end=start+2900+boundary+1;
   else if(/[\uDC00-\uDFFF]/.test(text[end]))end--;
  }
  yield {start,text:text.slice(start,end)};
  start=end;
 }
}
async function scanDocument(all,openFirst=false){
 if(batch){batch.cancelled=true;return}
 if(!enabled()||!manuscript())return;
 clearTimeout(timer);generation++;hidePanel();
 const run={owner:manuscript(),language:select.value,cancelled:false};batch=run;
 const doc=manuscript();
 const scope=all?doc.chapters.slice():doc.chapters.filter(part=>part.id===doc.active);
 const activeId=doc.active,activeHTML=editor.innerHTML;
 full.textContent='Cancel check';retry.disabled=true;
 fullResults.replaceChildren();
 serviceUnavailable=false;
 let complete=0, requests=0;
 try{
  while(requestActive&&!run.cancelled)await new Promise(resolve=>setTimeout(resolve,150));
  for(const part of scope){
   if(run.cancelled||!enabled()||manuscript()!==run.owner||select.value!==run.language)break;
   const holder=document.createElement('div');
   holder.innerHTML=part.id===activeId?activeHTML:part.html;
   const snapshot=spellingSnapshot(holder), found=[];
   for(const chunk of chunks(snapshot.text)){
    // One request at a time, staying within common LanguageTool free-tier limits.
    if(requests++)await new Promise(resolve=>setTimeout(resolve,3500));
    if(run.cancelled||!enabled()||manuscript()!==run.owner||select.value!==run.language)break;
    statusMessage('Checking '+part.title+' · '+complete+' of '+scope.length+' sections complete');
    const response=await check(chunk.text,run.language);
    for(const item of response)if(Number.isInteger(item.start)&&Number.isInteger(item.end)&&
      item.start>=0&&item.end>item.start&&item.end<=chunk.text.length)
     found.push({...item,start:item.start+chunk.start,end:item.end+chunk.start});
   }
   if(run.cancelled||manuscript()!==run.owner||!enabled()||select.value!==run.language)break;
   complete++;
   if(manuscript().active===part.id && spellingSnapshot().text===snapshot.text)paint(snapshot,found);
   const visibleFound=found.filter(item=>{
    const mapped=mapSpellingMatch(item,snapshot);
    return mapped&&!ignoredWords.has(findingKey(mapped))&&!ignoredOccurrences.has(occurrenceKey(mapped,part.id));
   });
   if(all&&visibleFound.length){
    const button=document.createElement('button');button.type='button';button.textContent=part.title+' · '+visibleFound.length;
    button.onclick=async()=>{
     if(manuscript()!==run.owner||select.value!==run.language)return;
     if(manuscript().active!==part.id)await bridge.switchSection(part.id);
     if(manuscript().active!==part.id||spellingSnapshot().text!==snapshot.text){
      statusMessage('Section changed · recheck it to refresh suggestions');
      return;
     }
     clearTimeout(timer);generation++;paint(snapshot,found);jumpReview(1);
    };
    fullResults.append(button);
   }
  }
  if(openFirst&&matches.length){jumpReview(1);panel.querySelector('button:not([disabled])')?.focus()}
  statusMessage(complete===scope.length?'Checked '+complete+' of '+scope.length+' sections':'Stopped after '+complete+' of '+scope.length+' sections');
 }catch{
  statusMessage('Checking stopped after '+complete+' of '+scope.length+' sections · service unavailable, retry later');
 }finally{batch=null;full.textContent='Check entire document';retry.disabled=false;}
}
function caretAtPoint(x,y){
  try{
    if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);if(r)return {node:r.startContainer,index:r.startOffset};}
    if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(p)return {node:p.offsetNode,index:p.offset};}
  }catch{}
  return null;
}
function globalOffset(at){if(!at||!editor.contains(at.node))return -1;let n=0;
  for(const node of nodes()){if(node===at.node)return n+at.index;n+=node.nodeValue.length;}
  return -1;
}
function show(item,jump=false){
 const index=matches.indexOf(item),range=makeRange(item.start,item.end,nodes());
 if(index<0||!range||range.toString()!==item.word){hidePanel();schedule(0);return;}
 activeReviewIndex=index;
 if(supportsHighlight)CSS.highlights.set('wne-review-active',new Highlight(range));
 if(jump){
  // Scroll without moving the browser selection or focusing contenteditable:
  // that prevents an unexpected mobile keyboard from opening.
  const host=range.startContainer.parentElement;
  if(host)host.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
 }
 selected={...item,snapshot:editor.textContent};label.textContent=`${item.category||'Spelling'} · ${item.word}`;options.replaceChildren();
  const explanation=panel.querySelector('p');if(explanation)explanation.textContent=item.message||'Suggestions from LanguageTool. Nothing changes without your approval.';
  for(const replacement of item.suggestions||[]){const btn=document.createElement('button');btn.type='button';btn.className='wne-spell-suggestion';btn.textContent=replacement;
    btn.addEventListener('click',()=>replace(item,replacement));options.append(btn);}
  add.hidden=item.category!=='Spelling';
  if(!options.childElementCount){const p=document.createElement('span');p.textContent='No suggested replacement; edit the word manually.';options.append(p);}
  panel.hidden=false;updateReview();
}
function jumpReview(direction){
 if(!enabled()||!matches.length)return;
 const index=activeReviewIndex<0?(direction>0?0:matches.length-1)
  :(activeReviewIndex+direction+matches.length)%matches.length;
 show(matches[index],true);
}
previous.addEventListener('click',()=>jumpReview(-1));
next.addEventListener('click',()=>jumpReview(1));
updateReview();
let wneCorrecting=false;

function retainOtherHighlights(item,replacement,before){
  const expected=before.slice(0,item.start)+replacement+before.slice(item.end);
  if(editor.textContent!==expected){
    clearHighlights();
    return false;
  }

  const delta=replacement.length-(item.end-item.start);
  const all=nodes(),kept=[],ranges={Spelling:[],Grammar:[],Punctuation:[]};

  for(const m of matches){
    if(m===item || (m.start<item.end && m.end>item.start))continue;

    const shift=m.start>=item.end?delta:0;
    const next={...m,start:m.start+shift,end:m.end+shift};
    const range=makeRange(next.start,next.end,all);

    if(!range || range.toString()!==next.word){
      clearHighlights();
      return false;
    }

    kept.push(next);
    ranges[['Grammar','Style'].includes(next.category)?'Grammar':next.category==='Punctuation'?'Punctuation':'Spelling'].push(range);
  }

  matches=kept;activeReviewIndex=-1;updateReview();findingStatus();markBatchStale();
  for(const [category,key] of [['Spelling','wne-spelling'],['Grammar','wne-grammar'],['Punctuation','wne-punctuation']]){
    if(ranges[category].length)CSS.highlights.set(key,makeHighlight(ranges[category]));
    else CSS.highlights.delete(key);
  }
  return true;
}

function replace(item,replacement){
  if(!selected||!enabled()||editor.textContent!==selected.snapshot){hidePanel();schedule(0);return;}
  const r=makeRange(item.start,item.end,nodes());if(!r||r.toString()!==item.word){hidePanel();schedule(0);return;}
  editor.focus({preventScroll:true});const selection=window.getSelection();selection.removeAllRanges();selection.addRange(r);
  // Browser edit command sends an input event, so Writer's existing autosave,
  // character formatting and undo chain remain in control of the edit.
  const before=editor.textContent;
  let edited=false;
  wneCorrecting=true;
  try{
    edited=document.execCommand('insertText',false,replacement);
  }finally{
    wneCorrecting=false;
  }

  hidePanel();
  if(!edited){
    clearHighlights();
    statusMessage('Could not safely replace text — please type the correction manually');
    schedule(0);
    return;
  }

  lastText=editor.textContent||'';
  const retained=retainOtherHighlights(item,replacement,before);
  if(retained&&matches.length){show(matches.find(match=>match.start>=item.start)||matches[0],true);return;}
  schedule(150,retained);
}
editor.addEventListener('click',(event)=>{
  if(!matches.length||!enabled()||!supportsHighlight)return;
  const point=caretAtPoint(event.clientX,event.clientY),pos=globalOffset(point);
  const choice=matches.find(m=>pos>=m.start&&pos<=m.end);
  if(choice)show(choice);else hidePanel();
});
editor.addEventListener('input',()=>{markBatchStale();ignoredOccurrences.clear();if(!wneCorrecting)schedule(700)});
editor.addEventListener('compositionstart',()=>{clearTimeout(timer);generation++;clearHighlights();hidePanel()});
editor.addEventListener('compositionend',()=>schedule(850));
select.addEventListener('change',()=>{if(batch)batch.cancelled=true;fullResults.replaceChildren();serviceUnavailable=false;schedule(400)});
toggle.addEventListener('change',()=>{serviceUnavailable=false;schedule(400)});
retry.addEventListener('click',()=>scanDocument(false));
full.addEventListener('click',()=>scanDocument(true));
document.addEventListener('keydown',event=>{
 if(event.key!=='F7'||!enabled())return;
 event.preventDefault();
 document.querySelector('[data-ribbon="review"]')?.click();
 if(settingsToggle?.getAttribute('aria-expanded')==='false')settingsToggle.click();
 startReview.click();
});
function ignore(everywhere){
 if(!selected)return;
 if(everywhere)ignoredWords.add(findingKey(selected));
 else ignoredOccurrences.add(occurrenceKey(selected,manuscript()?.active));
 const old=activeReviewIndex, snapshot=spellingSnapshot(), current=matches;
 const byRaw=(pos,end)=>snapshot.spans.find(span=>end?pos>span.rStart&&pos<=span.rEnd:pos>=span.rStart&&pos<span.rEnd);
 const rawMatches=current.flatMap(item=>{
  const a=byRaw(item.start,false),b=byRaw(item.end,true);
  return a&&b?[{...item,start:a.vStart+item.start-a.rStart,end:b.vStart+item.end-b.rStart}]:[];
 });
 hidePanel();paint(snapshot,rawMatches);markBatchStale();
 if(matches.length)show(matches[Math.min(old,matches.length-1)],true);
}
ignoreOnce.addEventListener('click',()=>ignore(false));
ignoreAll.addEventListener('click',()=>ignore(true));
window.addEventListener('dd-wne-account-changed',()=>{if(batch)batch.cancelled=true;ignoredWords.clear();ignoredOccurrences.clear();fullResults.replaceChildren()});

dismiss.addEventListener('click',hidePanel);
add.addEventListener('click',async()=>{
  const item=selected;if(!item)return;
  try{
    const response=await fetch('/api/proofread/dictionary',{method:'POST',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'add',word:item.word})});
    const payload=await response.json();if(!response.ok||!payload.ok)throw Error(payload.error||'Dictionary not saved');
    if(batch)batch.cancelled=true;fullResults.replaceChildren();hidePanel();serviceUnavailable=false;schedule(100);statusMessage(`Added “${item.word}” to personal dictionary on this device · recheck entire document for updated results`);
  }catch(err){statusMessage(err.message||'Dictionary error');}
});
// Switching chapters replaces editor contents outside input events.
// A MutationObserver notices only changes to actual chapter text, not CSS highlights.
let lastText='';const observer=new MutationObserver(()=>{
  const current=editor.textContent;
  if(current!==lastText){lastText=current;schedule(700);}
});
observer.observe(editor,{childList:true,characterData:true,subtree:true});
setTimeout(()=>{lastText=editor.textContent||'';schedule(500)},1200);
})();
