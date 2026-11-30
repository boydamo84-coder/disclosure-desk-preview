/* W.NE Research Edition only: selected-text size without changing the report-wide
 * font setting. Stored as a restricted data attribute, never arbitrary CSS.
 * Existing contenteditable input listener remains responsible for cloud saving.
 */
(()=>{
'use strict';
const editor=document.getElementById('editor');
const bar=document.querySelector('.formatbar');
const wholeSize=document.getElementById('size');
if(!editor||!bar||!wholeSize||document.getElementById('dd-research-selected-size'))return;
const SIZES=window.WNEDocumentFormat.sizes;
const allowed=new Set(SIZES);
const blockedTags='figure,table,img,iframe,video,object,svg,form,.dd-comparison-block';
const blocks=new Set(['P','DIV','LI','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','PRE','TD','TH']);
const label=document.createElement('label');
label.id='dd-research-selected-size-label';
label.setAttribute('for','dd-research-selected-size');
label.textContent='Selection size';
const control=document.createElement('select');
control.id='dd-research-selected-size';
control.title='Select words first, then set the size of only those words';
control.setAttribute('aria-label','Selected text font size');
control.append(new Option('Select size…',''));const mixed=new Option('Mixed sizes','mixed');mixed.disabled=true;control.append(mixed);
for(const size of SIZES)control.append(new Option(Number((size*.75).toFixed(2))+' pt ('+Number(size.toFixed(2))+' px)',String(size)));
label.append(control);
bar.querySelector('#redo').after(label);
const status=document.createElement('span');
status.id='dd-research-selected-size-status';
status.setAttribute('role','status');
status.setAttribute('aria-live','polite');
label.insertAdjacentElement('afterend',status);
let remembered=null;
function inEditor(node){return !!node&&(node===editor||editor.contains(node))}
function blockOf(node){
 for(let n=node;n&&n!==editor;n=n.parentNode){
  if(n.nodeType===1&&blocks.has(n.tagName))return n;
 }
 return editor;
}
function prohibited(node){
 for(let n=node;n&&n!==editor;n=n.parentNode){
  if(n.nodeType===1 && n.matches?.(blockedTags))return true;
 }
 return false;
}
function validRange(range){
 if(!range||range.collapsed||!inEditor(range.startContainer)||!inEditor(range.endContainer))return false;
 if(!range.toString().trim()||prohibited(range.startContainer)||prohibited(range.endContainer))return false;
 if(blockOf(range.startContainer)!==blockOf(range.endContainer))return false;
 // Moving a full block into a span can invalidate the document structure.
 const fragment=range.cloneContents();
 if(fragment.querySelector('p,div,li,h1,h2,h3,h4,h5,h6,blockquote,pre,figure,table,img,hr,br ~ table,svg,iframe,video,object,form'))return false;
 return true;
}
function remember(){
 const selection=window.getSelection();
 if(!selection?.rangeCount)return;
 const range=selection.getRangeAt(0);
 if(inEditor(range.startContainer)&&inEditor(range.endContainer)){
  remembered=range.collapsed?null:range.cloneRange();
  if(document.activeElement!==control){
   const el=n=>n.nodeType===1?n:n.parentElement;
   const value=n=>Number(el(n)?.closest('[data-wne-font-size]')?.dataset.wneFontSize||wholeSize.value);
   const values=new Set([value(range.startContainer),value(range.endContainer)]);
   if(!range.collapsed){const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode()))if(range.intersectsNode(n)&&n.textContent.trim())values.add(value(n))}
   control.value=values.size>1?'mixed':allowed.has([...values][0])?String([...values][0]):'';
  }
 }
}
editor.addEventListener('pointerup',remember);
editor.addEventListener('keyup',remember);
editor.addEventListener('input',()=>{remembered=null});
document.addEventListener('selectionchange',remember);
control.addEventListener('pointerdown',remember);
control.addEventListener('touchstart',remember,{passive:true});
function apply(){
 const size=Number(control.value);
 if(!allowed.has(size)){status.textContent='Choose a supported text size.';return false}
 if(editor.contentEditable!=='true'){status.textContent='Open an editable research document first.';return false}
 const selection=window.getSelection();
 let range=null;
 if(selection?.rangeCount){
  const candidate=selection.getRangeAt(0);
  if(validRange(candidate))range=candidate.cloneRange();
 }
 if(!range&&validRange(remembered))range=remembered.cloneRange();
 if(!range){
  status.textContent='Select words inside one paragraph, then choose their size.';
  return false;
 }
 try{
  // Native insertHTML can move font-size onto a <b> ancestor; the
  // allowlisted save sanitizer then drops that size. Apply the exact Range
  // on a detached section instead, preserving all surrounding emphasis.
  const prefix=document.createRange();prefix.selectNodeContents(editor);prefix.setEnd(range.startContainer,range.startOffset);
  const textStart=prefix.toString().length,textEnd=textStart+range.toString().length;
  const pathTo=node=>{const path=[];for(let n=node;n!==editor;n=n.parentNode){if(!n.parentNode)throw Error('Selection changed');path.unshift(Array.from(n.parentNode.childNodes).indexOf(n));}return path;};
  const copy=editor.cloneNode(true);
  const at=path=>path.reduce((node,index)=>node.childNodes[index],copy);
  const target=document.createRange();
  target.setStart(at(pathTo(range.startContainer)),range.startOffset);
  target.setEnd(at(pathTo(range.endContainer)),range.endOffset);
  const selected=document.createElement('span');
  selected.dataset.wneFontSize=String(size);
  selected.append(target.extractContents());
  for(const nested of selected.querySelectorAll('[data-wne-font-size],span,font')){
   nested.removeAttribute('data-wne-font-size');
   nested.style.removeProperty('font-size');
   if(nested.tagName==='FONT')nested.removeAttribute('size');
  }
  if(selected.outerHTML.length>250000)throw Error('Selected text is too large to format at once.');
  target.insertNode(selected);
  if(!window.WNEWordTools?.replaceSection)throw Error('Undoable formatting tools are not ready.');
  window.WNEWordTools.replaceSection(copy);
  editor.focus({preventScroll:true});
  // innerHTML drops empty text nodes created by extractContents; a child-node
  // index would point at the wrong item. Rebuild from unchanged text offsets.
  const locate=(offset,end)=>{const w=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);let n,last;while((n=w.nextNode())){if(!n.length)continue;last=n;if(offset<n.length||(end&&offset===n.length))return [n,offset];offset-=n.length}return last&&offset===0?[last,last.length]:null};
  const start=locate(textStart,false),end=locate(textEnd,true);
  if(start&&end){const selectedRange=document.createRange();selectedRange.setStart(...start);selectedRange.setEnd(...end);const selection=getSelection();selection.removeAllRanges();selection.addRange(selectedRange);remembered=selectedRange.cloneRange()}else remembered=null;
  status.textContent='Selected text set to '+size+' px · Undo is available · saving.';
  return true;
 }catch(_){
  status.textContent='Font size could not be applied safely in this browser.';
  remembered=null;return false;
 }
}
control.addEventListener('change',apply);
window.DDResearchTextSize=Object.freeze({supportedSizes:SIZES.slice(),getSelectionRange:()=>remembered?.cloneRange()||null});
})();
