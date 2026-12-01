/* W.NE word-processing controls. Native edit commands keep section undo usable. */
(() => {
 'use strict';
 const editor = document.getElementById('editor');
 const format = window.WNEDocumentFormat;
 const bridge = window.WNEWordDocument;
 const manuscript = bridge.current;
 const paragraphs = 'p,div,h1,h2,h3,h4,h5,h6,li,blockquote,td,th';
 let savedRange, savedSection, inputVersion = 0, savedVersion = -1;
 let historyEntries=[], future=[], lastHTML=editor.innerHTML, replaying=false;
 let lastInputType='', lastInputAt=0, beforeSelection=null, lastSelection=null;
 function bookmark(range=currentRange()){
  if(!range)return null;
  const path=node=>{const indexes=[];while(node!==editor){if(!node?.parentNode)return null;indexes.unshift([...node.parentNode.childNodes].indexOf(node));node=node.parentNode}return indexes};
  const offset=(node,index)=>{const r=document.createRange();r.selectNodeContents(editor);r.setEnd(node,index);return r.toString().length};
  return {start:path(range.startContainer),end:path(range.endContainer),a:range.startOffset,b:range.endOffset,from:offset(range.startContainer,range.startOffset),to:offset(range.endContainer,range.endOffset)};
 }
 function restore(mark,focus=true){
  if(!mark)return false;
  try{
   const locate=path=>path.reduce((node,index)=>node.childNodes[index],editor);
   const start=locate(mark.start),end=locate(mark.end),r=document.createRange();
   r.setStart(start,mark.a);r.setEnd(end,mark.b);
   if(focus)select(r);else{const selection=getSelection();selection.removeAllRanges();selection.addRange(r)}
   return true;
  }catch(_){return false}
 }
 // One chronological history for edits, document defaults and multi-section replace.
 // Only changed sections are stored. Never replay against unexpected contents.
 let historyDocument=null,historySection=null;
 const bytes=item=>item.changes.reduce((total,c)=>total+2*(c.before.length+c.after.length),128);
 function trimHistory(){
  let total=historyEntries.reduce((sum,item)=>sum+bytes(item),0)+future.reduce((sum,item)=>sum+bytes(item),0);
  while(historyEntries.length>64||total>12*1024*1024){
   if(!historyEntries.length){future=[];break}
   total-=bytes(historyEntries.shift());
  }
 }
 function push(item){historyEntries.push(item);future=[];trimHistory();lastInputType='';if(!historyEntries.includes(item))bridge.toast('This unusually large edit exceeded the local undo limit. Keep a separate copy or use saved versions.')}
 function recordStyle(next){
  if(!editable())return;
  const doc=manuscript(),before={font:doc.font,size:doc.size};
  if(before.font===next.font&&before.size===next.size)return;
  push({section:doc.active,changes:[],style:{before,after:next},beforeMark:bookmark(),afterMark:bookmark()});
 }
 function recordDocumentReplace(edits){
  push({section:manuscript().active,global:true,changes:edits.map(e=>({id:e.part.id,before:e.before,after:e.after})),beforeMark:bookmark(),afterMark:null});
 }
 function resetHistory(){
  const doc=manuscript();
  if(historyDocument!==doc){historyEntries=[];future=[]}
  historyDocument=doc;historySection=doc?.active;lastHTML=editor.innerHTML;
  savedRange=null;savedSection=null;savedVersion=-1;lastInputType='';lastSelection=null;beforeSelection=null;
 }
 function hasDocumentReplace(){return historyEntries.some(item=>item.global)}
 function undoDocumentReplace(){return !!historyEntries.at(-1)?.global&&history('undo')}
 function history(action){
  if(!editable())return false;
  const source=action==='undo'?historyEntries:future,target=action==='undo'?future:historyEntries;
  const item=source.at(-1);if(!item)return true; // Do not invoke an unrelated browser history.
  bridge.syncEditor();
  const doc=manuscript(),expected=action==='undo'?'after':'before',wanted=action==='undo'?'before':'after';
  const parts=item.changes.map(c=>({change:c,part:doc.chapters.find(p=>p.id===c.id)}));
  const styleMismatch=item.style&&(doc.font!==item.style[expected].font||doc.size!==item.style[expected].size);
  if(doc!==historyDocument||styleMismatch||parts.some(({change,part})=>!part||bridge.sanitize(part.html)!==bridge.sanitize(change[expected]))){
   historyEntries=[];future=[];lastInputType='';bridge.toast('Document contents changed outside this edit history. Nothing was overwritten.');return true;
  }
  source.pop();target.push(item);replaying=true;
  try{
   for(const {part,change} of parts)part.html=bridge.sanitize(change[wanted]);
   if(item.style)Object.assign(doc,item.style[wanted]);
   if(!item.global&&parts.length&&doc.chapters.some(p=>p.id===item.section))doc.active=item.section;
   bridge.render();bridge.dirty();bridge.findScan();
   if(!restore(action==='undo'?item.beforeMark:item.afterMark)){
    const caret=document.createRange();caret.selectNodeContents(editor);caret.collapse(false);select(caret);
   }
   if(item.global)bridge.toast(action==='undo'?'Document replacement undone':'Document replacement redone');
  }finally{replaying=false;lastInputType='';lastSelection=bookmark()}
  return true;
 }

 const editable = () => editor.isContentEditable && manuscript() && bridge.editable();
 const elementAt = node => node?.nodeType === 1 ? node : node?.parentElement;
 const status=document.getElementById('count');
 const selectedCount=document.createElement('span');
 selectedCount.id='wne-selected-count';selectedCount.setAttribute('aria-live','polite');status.after(selectedCount);
 const saveSummary=document.createElement('div');saveSummary.id='wne-save-summary';saveSummary.className='wne-save-summary';
 const saveState=document.createElement('span');saveState.setAttribute('role','status');
 const wordSummary=document.createElement('span');wordSummary.title='Current section and document word count';
 saveSummary.append(saveState,wordSummary);
 const sticky=document.getElementById('wne-m39-sticky-controls');
 function updateStatus(){
  const text=document.getElementById('status').textContent;
  saveState.textContent=text;
  saveSummary.dataset.warning=String(document.getElementById('status').classList.contains('bad'));
  wordSummary.textContent=status.textContent+selectedCount.textContent;
 }
 for(const element of [document.getElementById('status'),status,selectedCount])new MutationObserver(updateStatus).observe(element,{childList:true,subtree:true,attributes:true,characterData:true});
 if(sticky)sticky.append(saveSummary);
 updateStatus();
 // Copy all is deliberately explicit: Ctrl+A remains a native section selection.
 const file=document.getElementById('wne-file-menu');
 const copyAll=document.createElement('button');copyAll.type='button';copyAll.id='wne-copy-all';copyAll.setAttribute('role','menuitem');
 copyAll.textContent='Copy entire document (text)';
 const hint=document.createElement('small');hint.textContent='Copy every section to your clipboard, including unsaved writing';copyAll.append(hint);
 file.querySelector('[data-file-action="download-word"]')?.after(copyAll);
 copyAll.addEventListener('click',async()=>{
  if(!manuscript())return bridge.toast('Open a document first');
  const doc=manuscript(),text=doc.chapters.map(part=>{
   const temp=document.createElement('div');temp.innerHTML=bridge.sanitize(part.id===doc.active?editor.innerHTML:part.html);
   for(const br of temp.querySelectorAll('br'))br.replaceWith(document.createTextNode('\n'));
   for(const cell of temp.querySelectorAll('td,th'))cell.append(document.createTextNode('\t'));
   for(const block of temp.querySelectorAll('p,div,h1,h2,h3,h4,h5,h6,li,blockquote,tr,figure,figcaption'))block.append(document.createTextNode('\n'));
   return (doc.wne_structure==='single'?'':part.title+'\n')+temp.textContent.trim();
  }).join('\n\n');
  file.hidden=true;document.getElementById('wne-file-button')?.setAttribute('aria-expanded','false');
  try{await navigator.clipboard.writeText(text);bridge.toast('Entire document copied as text')}
  catch(_){
   const ui=dialog('Copy entire document'),area=document.createElement('textarea');
   area.readOnly=true;area.value=text;area.rows=8;area.setAttribute('aria-label','Entire document text');ui.body.append(area);
   ui.show();area.focus();area.select();
  }
 });

 const quick=document.querySelector('.formatbar');
 quick.prepend(...['bold','italic','underline','undo','redo'].map(id=>document.getElementById(id)));
 const selectedFont=document.createElement('select'),selectedStyle=document.createElement('select');
 selectedFont.id='wne-selected-font';selectedFont.setAttribute('aria-label','Selected text font');selectedFont.title='Font of selected text or typing at the cursor';
 const mixedFont=new Option('Mixed fonts','mixed');mixedFont.disabled=true;selectedFont.append(mixedFont);
 for(const font of format.fonts)selectedFont.append(new Option(font,font));
 selectedStyle.id='wne-selected-style';selectedStyle.setAttribute('aria-label','Paragraph style');selectedStyle.title='Current paragraph style';
 for(const [value,label] of [['p','Normal'],['h1','Heading 1'],['h2','Heading 2'],['h3','Heading 3']])selectedStyle.append(new Option(label,value));
 const fontLabel=document.createElement('label');fontLabel.htmlFor=selectedFont.id;fontLabel.textContent='Text font';
 const styleLabel=document.createElement('label');styleLabel.htmlFor=selectedStyle.id;styleLabel.textContent='Style';
 const tableButton=document.createElement('button');tableButton.type='button';tableButton.textContent='Edit table';tableButton.hidden=true;
 tableButton.onclick=()=>tableTools(rangeForEdit());
 const firstDocumentFont=document.querySelector('label[for=font]');
 firstDocumentFont?.before(fontLabel,selectedFont,styleLabel,selectedStyle,tableButton);
 for(const [control,commandName] of [[selectedFont,'fontName'],[selectedStyle,'formatBlock']]){
  control.addEventListener('pointerdown',remember);
  control.addEventListener('change',()=>{try{command(rangeForEdit(),commandName,control.value)}catch(error){bridge.toast(error.message)}});
 }
 function updateSelectionTools(range){
  const node=elementAt(range?.startContainer);
  if(!node)return;
  const familyOf=n=>format.safeFont(getComputedStyle(elementAt(n)).fontFamily)||manuscript()?.font||'Georgia';
  const families=new Set([familyOf(range.startContainer),familyOf(range.endContainer)]);
  if(!range.collapsed&&families.size<2){const walker=document.createTreeWalker(range.commonAncestorContainer,NodeFilter.SHOW_TEXT);let n;while((n=walker.nextNode())&&families.size<2)if(n.textContent.trim()&&range.intersectsNode(n))families.add(familyOf(n))}
  if(document.activeElement!==selectedFont)selectedFont.value=families.size>1?'mixed':families.values().next().value;
  const block=node.closest(paragraphs);
  if(document.activeElement!==selectedStyle)selectedStyle.value=/^H[1-3]$/.test(block?.tagName)?block.tagName.toLowerCase():'p';
  tableButton.hidden=!selectedCell(range);
  for(const name of ['bold','italic','underline'])document.getElementById(name)?.setAttribute('aria-pressed',document.queryCommandIndeterm(name)?'mixed':String(document.queryCommandState(name)));
 }

 function currentRange() {
  const selection = getSelection();
  const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
  return range && editor.contains(range.commonAncestorContainer) ? range : null;
 }
 function remember() {
  const range = currentRange();
  if (!range || document.activeElement !== editor) return;
  savedRange = range.cloneRange();
  if(!lastSelection)lastSelection=bookmark(range);
  savedSection = manuscript()?.active;
  savedVersion = inputVersion;
 }
 editor.addEventListener('input', event => {
  inputVersion++;
  const html=editor.innerHTML,mark=bookmark();
  if(!replaying&&html!==lastHTML){
   const type=event.inputType||'',now=performance.now(),section=manuscript()?.active;
   const previous=historyEntries.at(-1);
   const contiguous=beforeSelection&&lastSelection&&beforeSelection.from===lastSelection.from&&beforeSelection.to===lastSelection.to;
   const grouped=previous?.changes.length===1&&!previous.global&&!previous.style&&previous.section===section&&
    contiguous&&type===lastInputType&&['insertText','deleteContentBackward','deleteContentForward'].includes(type)&&now-lastInputAt<750;
   if(grouped){previous.changes[0].after=html;previous.afterMark=mark;future=[];trimHistory()}
   else push({section,changes:[{id:section,before:lastHTML,after:html}],beforeMark:beforeSelection||lastSelection,afterMark:mark});
   lastInputType=type;lastInputAt=now;
  }
  lastHTML=html;lastSelection=mark;beforeSelection=null;remember();
 });
 editor.addEventListener('keydown', event=>{
  const key=event.key.toLowerCase();
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&['z','y'].includes(key)&&
     history(key==='y'||event.shiftKey?'redo':'undo'))event.preventDefault();
 });
 editor.addEventListener('beforeinput', event=>{
  beforeSelection=bookmark();
  if(event.cancelable&&['historyUndo','historyRedo'].includes(event.inputType)&&
     history(event.inputType==='historyUndo'?'undo':'redo'))event.preventDefault();
 });
 document.addEventListener('selectionchange',()=>{
  remember();
  const range=currentRange();
  updateSelectionTools(range);
  const text=range&&!range.collapsed?range.toString().trim():'';
  const next=text?' · '+text.split(/\s+/u).length.toLocaleString()+' selected':'';if(selectedCount.textContent!==next)selectedCount.textContent=next;
 });
 document.addEventListener('pointerdown', event => {
  if (event.target.closest('#dd-word-ribbon-v1,#dd-word-context-v1')) remember();
 }, true);
 function rangeForEdit() {
  if (savedVersion !== inputVersion || savedSection !== manuscript()?.active || !savedRange ||
      !editor.contains(savedRange.startContainer) || !editor.contains(savedRange.endContainer)) return null;
  return savedRange.cloneRange();
 }
 function select(range) {
  editor.focus({preventScroll:true});
  const selection = getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
 }
 function command(range, name, value) {
  if (!editable() || !range || !editor.contains(range.commonAncestorContainer)) throw Error('Place your cursor in the section first.');
  select(range);
  const version = inputVersion;beforeSelection=bookmark(range);lastInputType='';
  if (!document.execCommand(name, false, value) && !['justifyLeft','outdent','removeFormat'].includes(name)) throw Error('This edit is unavailable at the current selection.');
  if (inputVersion === version) editor.dispatchEvent(new Event('input', {bubbles:true}));
 }
 function insertPoint(range) {
  if (range) {range.collapse(false); return range}
  const end = document.createRange();
  end.selectNodeContents(editor);
  end.collapse(false);
  return end;
 }
 function wholeEdit(copy) {
  if(!editable())throw Error('The document is locked.');
  const html=copy.innerHTML;
  if(html===editor.innerHTML)return;
  // Native insertHTML inherits the first block's attributes and can nest
  // unrelated paragraphs inside a heading. Preserve the exact block tree.
  lastInputType='';beforeSelection=bookmark();
  editor.innerHTML=html;
  editor.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function insertBlock(range,block) {
  const copy=editor.cloneNode(true);
  let anchor=range?.endContainer;
  while(anchor&&anchor!==editor&&anchor.parentNode!==editor)anchor=anchor.parentNode;
  const after=anchor&&anchor!==editor?Array.from(editor.childNodes).indexOf(anchor)+1:
   range?.endContainer===editor?range.endOffset:copy.childNodes.length;
  const next=copy.childNodes[after]||null;
  copy.insertBefore(block,next);
  if(!next)copy.append(newCellParagraph());
  wholeEdit(copy);
  const paragraph=editor.childNodes[after+1];
  if(paragraph){
   const caret=document.createRange();caret.setStartAfter(editor.childNodes[after]);caret.collapse(true);select(caret);
  }
 }
 function newCellParagraph(){
  const paragraph=document.createElement('p');paragraph.append(document.createElement('br'));return paragraph;
 }
 function dialog(title) {
  const origin=bookmark(rangeForEdit()), section=manuscript()?.active;
  const modal = document.createElement('dialog');
  modal.className = 'dd-m34-dialog wne-word-dialog';
  modal.setAttribute('aria-label', title);
  const heading = document.createElement('h2');
  heading.textContent = title;
  const body = document.createElement('div');
  body.className = 'wne-word-fields';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const menu = document.createElement('menu');
  const close = document.createElement('button');
  close.type = 'button'; close.textContent = 'Close'; close.onclick = () => modal.close();
  menu.append(close);
  modal.append(heading, body, status, menu);
  let applying=false;
  modal.addEventListener('close', () => {
   if(!modal.open&&!applying){modal.remove();if(section===manuscript()?.active&&editable())restore(origin)}
  });
  document.body.append(modal);
  function action(label, handler, parent = menu, stay = false) {
   const button = document.createElement('button');
   button.type = 'button'; button.textContent = label;
   button.onclick = async () => {
    button.disabled = true;applying=true;
    if (!stay) modal.close();
    try {
     await handler();
     if(!stay){
      if(document.activeElement!==editor&&section===manuscript()?.active&&editable()){
       if(!restore(origin))editor.focus({preventScroll:true});
      }
      modal.remove();
     }
    }catch (error) {
     status.textContent = error.message;
     if (!modal.open && modal.isConnected) modal.showModal();
    }finally {applying=false;button.disabled = false}
   };
   parent.append(button);
   return button;
  }
  function field(label, value, choices, bounds = {}) {
   const wrapper = document.createElement('label');
   wrapper.textContent = label;
   const input = document.createElement(choices ? 'select' : 'input');
   if (choices) for (const choice of choices) {
    const [id, text] = Array.isArray(choice) ? choice : [choice, choice];
    input.append(new Option(text, id));
   }
   else Object.assign(input, bounds);
   if (input.type === 'checkbox') input.checked = value;
   else input.value = value;
   wrapper.append(input); body.append(wrapper);
   return input;
  }
  return {modal, body, status, action, field, show:() => modal.showModal()};
 }
 function clearFormatting(range){
  if(!range||range.collapsed)return command(range,'removeFormat');
  // Retain links, review annotations and content. Unwrap formatting entirely
  // for the common whole-paragraph selection, including semantic strong/em.
  const start=elementAt(range.startContainer)?.closest(paragraphs);
  const end=elementAt(range.endContainer)?.closest(paragraphs);
  if(start&&start===end&&range.toString()===start.textContent){
   const copy=editor.cloneNode(true), index=[...editor.querySelectorAll(paragraphs)].indexOf(start);
   const target=copy.querySelectorAll(paragraphs)[index];
   for(const n of [...target.querySelectorAll('span,font,b,strong,i,em,u,s,strike')].reverse()){
    if(n.hasAttribute('data-wne-comment')||n.hasAttribute('data-wne-change')){n.removeAttribute('style');n.removeAttribute('data-wne-font-size')}
    else n.replaceWith(...n.childNodes);
   }
   target.removeAttribute('style');target.removeAttribute('align');
   let normalized=target;
   if(/^H[1-6]$/.test(target.tagName)){normalized=document.createElement('p');normalized.append(...target.childNodes);target.replaceWith(normalized)}
   wholeEdit(copy);
   const result=editor.querySelectorAll(paragraphs)[index],r=document.createRange();r.selectNodeContents(result);select(r);
  }else command(range,'removeFormat');
 }
 function clipboardTools(range){
  const ui=dialog('Clipboard & keyboard shortcuts');
  const intro=document.createElement('p');intro.textContent='Use your device’s normal selection and paste menus, or copy, cut and insert plain text here.';ui.body.append(intro);
  ui.action('Copy selected text',()=>{
   if(!editable()||!range||range.collapsed||!editor.contains(range.commonAncestorContainer))throw Error('Select text in an editable document first.');
   select(range);if(!document.execCommand('copy'))throw Error('Copy was blocked by the browser. Use Ctrl+C or your device copy menu.');
  });
  ui.action('Cut selected text',()=>{
   if(!editable()||!range||range.collapsed||!editor.contains(range.commonAncestorContainer))throw Error('Select text in an editable document first.');
   select(range);if(!document.execCommand('cut'))throw Error('Cut was blocked. Use Ctrl+X or your device cut menu.');
  });
  const label=document.createElement('label');label.textContent='Paste plain text';
  const area=document.createElement('textarea');area.rows=4;area.placeholder='Paste text here using your device clipboard';label.append(area);ui.body.append(label);
  ui.action('Insert pasted text',()=>{if(!area.value)throw Error('Paste some text first.');command(range,'insertText',area.value)});
  const help=document.createElement('p');help.textContent='Ctrl/⌘ + B, I, U: bold, italic, underline · Ctrl/⌘ + Z: undo · Ctrl/⌘ + Shift + Z or Ctrl + Y: redo · Ctrl/⌘ + F: find · Ctrl/⌘ + H: replace · Ctrl/⌘ + K: link · Ctrl/⌘ + Enter: page break.';ui.body.append(help);
  ui.show();
 }
 function formatting(range) {
  const ui = dialog('Format paragraph & text');
  const options = [
   ['Left','justifyLeft'], ['Centre','justifyCenter'], ['Right','justifyRight'], ['Justified','justifyFull'],
   ['Bullet list','insertUnorderedList'], ['Numbered list','insertOrderedList'],
   ['Increase indent','indent'], ['Decrease indent','outdent'],
   ['Strikethrough','strikeThrough'], ['Clear formatting','removeFormat']
  ];
  const buttons = document.createElement('div'); buttons.className = 'wne-word-buttons'; ui.body.append(buttons);
  for (const [label, name] of options) ui.action(label, () => {
   if(name==='removeFormat'&&range&&!range.collapsed){
    clearFormatting(range);return;
   }
   command(range, name);
  }, buttons);
  const plain=ui.field('Paste plain text',document.body.dataset.wnePlainPaste==='true',null,{type:'checkbox'});
  plain.onchange=()=>{if(plain.checked)document.body.dataset.wnePlainPaste='true';else delete document.body.dataset.wnePlainPaste;};
  const selected=elementAt(range?.startContainer)||editor;
  const block=selected.closest(paragraphs), computed=getComputedStyle(selected);

  const heading = ui.field('Paragraph style',/^H[1-3]$/.test(block?.tagName)?block.tagName.toLowerCase():'p',[['p','Normal'],['h1','Heading 1'],['h2','Heading 2'],['h3','Heading 3']]);
  ui.action('Apply style', () => command(range, 'formatBlock', heading.value));
  const font = ui.field('Selected text font',format.fonts.find(f=>computed.fontFamily.replace(/['"]/g,'').split(',')[0].trim()===f)||manuscript().font,format.fonts);
  ui.action('Apply font', () => command(range, 'fontName', font.value));
  const color = ui.field('Text colour','#9a2828',null,{type:'color'});
  ui.action('Apply colour', () => command(range, 'foreColor', color.value));
  const highlight = ui.field('Highlight colour','#fff09c',null,{type:'color'});
  ui.action('Apply highlight', () => {
   document.execCommand('styleWithCSS', false, true);
   try {command(range, 'hiliteColor', highlight.value)}
   finally {document.execCommand('styleWithCSS', false, false)}
  });
  const line = ui.field('Line spacing',block?.style.lineHeight||'1.5',['1','1.15','1.5','2','2.5','3']);
  const space = ui.field('Space after paragraphs',String(parseInt(block?.style.marginBottom)||8),[0,4,8,12,16,24,32,48].map(n => [n,n+' px']));
  ui.action('Apply spacing', () => {
   if (!range) throw Error('Place your cursor in a paragraph first.');
   const copy = editor.cloneNode(true);
   const targets = Array.from(editor.querySelectorAll(paragraphs));
   const matched = targets.map((node,i) => range.intersectsNode(node) &&
     !node.querySelector(paragraphs) && !node.closest('.dd-comparison-block') ? i : -1).filter(i => i >= 0);
   const clones = copy.querySelectorAll(paragraphs);
   if (!matched.length) throw Error('Choose a paragraph in the document.');
   for (const i of matched) {clones[i].style.lineHeight = line.value; clones[i].style.marginBottom = space.value + 'px'}
   const location=bookmark(range);wholeEdit(copy);restore(location);
  });
  ui.show();
 }
 function selectedCell(range) {
  const start = elementAt(range?.startContainer)?.closest('td,th');
  return start?.closest('table[data-wne-table]') ? start : null;
 }
 function newCell() {
  const cell = document.createElement('td');
  cell.append(document.createElement('br'));
  return cell;
 }
 function tableGrid(table) {
  const slots = Array.from(table.rows, () => []);
  const positions = new Map();
  for (const [y,row] of Array.from(table.rows).entries()) {
   let x = 0;
   for (const cell of row.cells) {
    while (slots[y][x]) x++;
    positions.set(cell,{x,y});
    for (let dy=0;dy<cell.rowSpan && y+dy<slots.length;dy++) {
     for (let dx=0;dx<cell.colSpan;dx++) slots[y+dy][x+dx] = cell;
    }
    x += cell.colSpan;
   }
  }
  return {slots, positions, columns:Math.max(0,...slots.map(row=>row.length))};
 }
 // Rectangular range selection is display-only. Never store transient classes
 // or selection markers in the manuscript. Preserve native drags within cells
 // and native mobile selection handles; use the accessible picker on touch.
 let cellRange=null,dragCell=null,rangeFrame=0;
 const rangeLayer=document.createElement('div');rangeLayer.id='wne-table-range-highlight';rangeLayer.setAttribute('aria-hidden','true');document.body.append(rangeLayer);
 const rangeActions=document.createElement('div');rangeActions.id='wne-table-range-actions';rangeActions.hidden=true;
 const rangeLabel=document.createElement('span');rangeLabel.setAttribute('role','status');rangeActions.append(rangeLabel);quick.after(rangeActions);
 function rectangle(table,a,b){
  const model=tableGrid(table),p=model.positions.get(a),q=model.positions.get(b);if(!p||!q)return null;
  const r0=Math.min(p.y,q.y),r1=Math.max(p.y+a.rowSpan-1,q.y+b.rowSpan-1),c0=Math.min(p.x,q.x),c1=Math.max(p.x+a.colSpan-1,q.x+b.colSpan-1);
  return {table,a,b,r0,r1,c0,c1};
 }
 function cellsIn(model,{r0,r1,c0,c1}){return new Set(model.slots.slice(r0,r1+1).flatMap(row=>row.slice(c0,c1+1)).filter(Boolean))}
 function renderCellRange(){
  rangeFrame=0;rangeLayer.replaceChildren();
  if(!cellRange||!editable()||!editor.contains(cellRange.table)){clearCellRange();return}
  const cells=cellsIn(tableGrid(cellRange.table),cellRange);rangeActions.hidden=Boolean(dragCell?.active);rangeLabel.textContent=cells.size+' cells selected';
  for(const cell of cells){const r=cell.getBoundingClientRect(),box=document.createElement('div');box.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';rangeLayer.append(box)}
 }
 function scheduleCellRange(){if(cellRange&&!rangeFrame)rangeFrame=requestAnimationFrame(renderCellRange)}
 function clearCellRange(){cellRange=null;rangeLayer.replaceChildren();rangeActions.hidden=true}
 function cellAt(target){const cell=target?.closest?.('td,th');const table=cell?.closest('table[data-wne-table]');return table&&editor.contains(table)&&!table.closest('.dd-comparison-block')?cell:null}
 editor.addEventListener('pointerdown',ev=>{
  if(ev.button!==0||ev.pointerType==='touch')return;
  const cell=cellAt(ev.target);if(cell&&ev.shiftKey&&cellRange?.table===cell.closest('table')){ev.preventDefault();cellRange=rectangle(cellRange.table,cellRange.a,cell);renderCellRange();return}
  clearCellRange();dragCell=cell?{cell,table:cell.closest('table'),x:ev.clientX,y:ev.clientY,active:false,id:ev.pointerId}:null;
 });
 document.addEventListener('pointermove',ev=>{
  if(!dragCell||ev.pointerId!==dragCell.id||!(ev.buttons&1))return;
  const target=cellAt(document.elementFromPoint(ev.clientX,ev.clientY));
  if(!target||target.closest('table')!==dragCell.table||(!dragCell.active&&target===dragCell.cell)||Math.hypot(ev.clientX-dragCell.x,ev.clientY-dragCell.y)<6)return;
  dragCell.active=true;cellRange=rectangle(dragCell.table,dragCell.cell,target);getSelection()?.removeAllRanges();if(ev.cancelable)ev.preventDefault();renderCellRange();
 },true);
 document.addEventListener('pointerup',ev=>{
  if(dragCell?.id!==ev.pointerId)return;const active=dragCell.active;dragCell=null;
  if(active&&cellRange){const caret=document.createRange();caret.selectNodeContents(cellRange.a);caret.collapse(true);select(caret);remember();renderCellRange()}
 },true);
 document.addEventListener('pointercancel',()=>{dragCell=null},true);
 window.addEventListener('scroll',scheduleCellRange,true);window.addEventListener('resize',scheduleCellRange);
 new MutationObserver(()=>{if(cellRange&&!editor.contains(cellRange.table))clearCellRange();else scheduleCellRange()}).observe(editor,{childList:true,subtree:true});
 function rangeTSV(state){const {r0,r1,c0,c1}=state,model=tableGrid(state.table),seen=new Set();return model.slots.slice(r0,r1+1).map(row=>row.slice(c0,c1+1).map(c=>{if(!c||seen.has(c))return '';seen.add(c);return c.textContent.replace(/[\t\r\n]/g,' ')}).join('\t')).join('\n')}
 function styleCells(cells,action){
  const tags={bold:['b','strong'],italic:['i','em'],underline:['u']};const pair=tags[action];
  if(!pair){for(const cell of cells){cell.style.textAlign=action;for(const p of cell.querySelectorAll('p,div,h1,h2,h3'))p.style.textAlign=action}return}
  // Toggle uniformly. Never wrap structural table or paragraph elements.
  const all=[...cells].flatMap(cell=>{const out=[],w=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))if(n.textContent.trim())out.push(n);return out});
  const isStyled=n=>!!n.parentElement.closest(pair.join(','));
  const remove=all.length>0&&all.every(isStyled);
  for(const cell of cells){
   if(remove){for(const n of [...cell.querySelectorAll(pair.join(','))].reverse()){if(n.attributes.length){const span=document.createElement('span');for(const attr of n.attributes)span.setAttribute(attr.name,attr.value);if(action==='bold')span.style.removeProperty('font-weight');if(action==='italic')span.style.removeProperty('font-style');if(action==='underline')span.style.removeProperty('text-decoration');span.append(...n.childNodes);n.replaceWith(span)}else n.replaceWith(...n.childNodes)}}
   else for(const n of all.filter(n=>cell.contains(n)&&!isStyled(n))){const span=document.createElement(pair[0]);n.before(span);span.append(n)}
  }
 }
 function performRangeEdit(action){
  if(!cellRange||!editable()||!editor.contains(cellRange.table))return;
  const state=cellRange,idx=[...editor.querySelectorAll('table[data-wne-table]')].indexOf(state.table);
  const copy=editor.cloneNode(true),target=copy.querySelectorAll('table[data-wne-table]')[idx],cells=cellsIn(tableGrid(target),state);
  if(action==='clear')for(const cell of cells)cell.replaceChildren(document.createElement('br'));
  else styleCells(cells,action);
  clearCellRange();wholeEdit(copy);
  const actual=editor.querySelectorAll('table[data-wne-table]')[idx];
  const model=tableGrid(actual),a=model.slots[state.r0]?.[state.c0],b=model.slots[state.r1]?.[state.c1];
  if(a&&b){const caret=document.createRange();caret.selectNodeContents(a);caret.collapse(true);select(caret);cellRange=rectangle(actual,a,b);remember();renderCellRange()}
 }
 function rangeButton(label,run){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=run;rangeActions.append(b)}
 rangeButton('Copy cells',async()=>{if(!cellRange)return;try{await navigator.clipboard.writeText(rangeTSV(cellRange));bridge.toast('Selected cells copied')}catch(_){bridge.toast('Press Ctrl+C or use Edit table to copy.')}});
 rangeButton('Clear cells',async()=>{const chosen=cellRange;if(chosen&&await window.WNEDialogs.confirm('Clear selected cell contents? Undo is available.')&&cellRange===chosen)performRangeEdit('clear')});
 for(const action of ['bold','italic','underline','center'])rangeButton(action==='center'?'Centre':action[0].toUpperCase()+action.slice(1),()=>performRangeEdit(action));
 rangeButton('Done',clearCellRange);
 document.addEventListener('focusin',ev=>{if(cellRange&&ev.target.matches('input,textarea,select')&&!editor.contains(ev.target))clearCellRange()});
 document.addEventListener('copy',ev=>{if(!cellRange||!editor.contains(cellRange.table)||!ev.clipboardData||document.querySelector('dialog[open]')||(document.activeElement!==editor&&!rangeActions.contains(document.activeElement)))return;ev.preventDefault();ev.stopImmediatePropagation();ev.clipboardData.setData('text/plain',rangeTSV(cellRange))},true);
 document.addEventListener('cut',ev=>{if(!cellRange||!editable()||!ev.clipboardData||document.querySelector('dialog[open]')||(document.activeElement!==editor&&!rangeActions.contains(document.activeElement)))return;ev.preventDefault();ev.stopImmediatePropagation();ev.clipboardData.setData('text/plain',rangeTSV(cellRange));performRangeEdit('clear')},true);
 editor.addEventListener('keydown',ev=>{
  if(!cellRange)return;
  if(ev.key==='Escape'){ev.preventDefault();clearCellRange()}
  else if(['Delete','Backspace'].includes(ev.key)){ev.preventDefault();performRangeEdit('clear')}
  else if((ev.ctrlKey||ev.metaKey)&&['b','i','u'].includes(ev.key.toLowerCase())){ev.preventDefault();ev.stopImmediatePropagation();performRangeEdit({b:'bold',i:'italic',u:'underline'}[ev.key.toLowerCase()])}
  else if(!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&ev.key.length===1)clearCellRange();
 },true);
 for(const [id,action] of [['bold','bold'],['italic','italic'],['underline','underline']])document.getElementById(id)?.addEventListener('click',ev=>{if(!cellRange)return;ev.preventDefault();ev.stopImmediatePropagation();performRangeEdit(action)},true);
 function tableTools(range) {
  const cell = selectedCell(range);
  const ui = dialog(cell ? 'Edit table' : 'Insert table');
  if (!cell) {
   const rows = ui.field('Rows',3,null,{type:'number',min:1,max:40});
   const columns = ui.field('Columns',3,null,{type:'number',min:1,max:16});
   ui.action('Insert table', () => {
    if (!rows.checkValidity() || !columns.checkValidity() || !rows.value || !columns.value) throw Error('Choose 1–40 rows and 1–16 columns.');
    const table = document.createElement('table');
    table.dataset.wneTable = 'ordinary';
    const body = table.createTBody();
    for (let y=0;y<Number(rows.value);y++) {
     const row = body.insertRow();
     for (let x=0;x<Number(columns.value);x++) row.append(newCell());
    }
    command(insertPoint(range), 'insertHTML', table.outerHTML+'<p><br></p>');
   });
   ui.show(); return;
  }
  const table = cell.closest('table'), tableIndex = [...editor.querySelectorAll('table[data-wne-table]')].indexOf(table);
  const grid = tableGrid(table), {x,y} = grid.positions.get(cell);
  function editTable(edit) {
   if (!editor.contains(cell)) throw Error('Table selection expired.');
   const copy = editor.cloneNode(true);
   const target = copy.querySelectorAll('table[data-wne-table]')[tableIndex];
   const model = tableGrid(target);
   edit(target, model, model.slots[y][x]);
   wholeEdit(copy);
  }
  const selectionButton=ui.action('Select cells / rows / columns',()=>{
   const picker=dialog('Select table cells');
   const rows=grid.slots.length,cols=grid.columns;
   const choices=n=>Array.from({length:n},(_,i)=>[i+1,String(i+1)]);
   const firstRow=picker.field('First row',y+1,choices(rows)),lastRow=picker.field('Last row',y+1,choices(rows));
   const firstCol=picker.field('First column',x+1,choices(cols)),lastCol=picker.field('Last column',x+1,choices(cols));
   const preview=document.createElement('table');preview.className='wne-cell-selection-preview';preview.setAttribute('aria-label','Selected cell preview');picker.body.append(preview);
   const bounds=()=>({r0:Math.min(+firstRow.value,+lastRow.value)-1,r1:Math.max(+firstRow.value,+lastRow.value)-1,c0:Math.min(+firstCol.value,+lastCol.value)-1,c1:Math.max(+firstCol.value,+lastCol.value)-1});
   function chosen(model){const {r0,r1,c0,c1}=bounds();return new Set(model.slots.slice(r0,r1+1).flatMap(row=>row.slice(c0,c1+1)).filter(Boolean))}
   function draw(){
    const cells=chosen(grid);
    preview.replaceChildren();
    for(let r=0;r<rows;r++){const tr=preview.insertRow();for(let c=0;c<cols;c++){
     const td=tr.insertCell(),item=grid.slots[r][c];td.textContent=item?.textContent.slice(0,30)||'—';
     td.classList.toggle('selected',cells.has(item));td.setAttribute('aria-label','Row '+(r+1)+', column '+(c+1)+(cells.has(item)?', selected':''));
    }}
    picker.status.textContent=cells.size+' selected '+(cells.size===1?'cell':'cells')+' (merged cells selected together)';
   }
   for(const input of [firstRow,lastRow,firstCol,lastCol])input.addEventListener('change',draw);
   picker.action('Select whole row',()=>{firstCol.value=1;lastCol.value=cols;draw()},undefined,true);
   picker.action('Select whole column',()=>{firstRow.value=1;lastRow.value=rows;draw()},undefined,true);
   picker.action('Copy selected cells',async()=>{
    const {r0,r1,c0,c1}=bounds();
    const seen=new Set(),tsv=grid.slots.slice(r0,r1+1).map(row=>row.slice(c0,c1+1).map(item=>{if(!item||seen.has(item))return '';seen.add(item);return item.textContent.replace(/\t|\r|\n/g,' ')}).join('\t')).join('\n');
    try{await navigator.clipboard.writeText(tsv);picker.status.textContent='Selected cells copied as tab-separated text'}
    catch(_){const area=document.createElement('textarea');area.readOnly=true;area.value=tsv;area.setAttribute('aria-label','Selected cells to copy');picker.body.append(area);area.focus();area.select()}
   },undefined,true);
   for(const [label,action] of [['Bold selected cells','bold'],['Italic selected cells','italic'],['Underline selected cells','underline'],['Centre selected cells','center']])picker.action(label,()=>editTable((target,model)=>styleCells(chosen(model),action)));
   picker.action('Clear selected cells',async()=>{
    if(!await window.WNEDialogs.confirm('Clear the selected cell contents? Undo is available.'))return;
    editTable((target,model)=>{for(const item of chosen(model))item.replaceChildren(document.createElement('br'))});
   });
   draw();picker.show();
  });
  const gridButtons = document.createElement('div');
  gridButtons.className = 'wne-word-buttons'; ui.body.append(gridButtons);
  const gridAction = (label, handler) => ui.action(label, () => editTable(handler), gridButtons);
  gridAction('Add row below', (target,model) => {
   if (target.rows.length >= 40) throw Error('Table already has 40 rows.');
   const at = y+1, row = target.insertRow(at);
   for (let col=0;col<model.columns;col++) {
    const previous = model.slots[y][col];
    if (previous && model.slots[at]?.[col] === previous) {
     if (model.positions.get(previous).x === col) previous.rowSpan++;
    } else row.append(newCell());
   }
  });
  gridAction('Remove row', (target, model) => {
   if (target.rows.length === 1) {target.remove(); return}
   const nextRow = target.rows[y+1];
   for (const item of new Set(model.slots[y])) {
    if (!item || item.rowSpan <= 1) continue;
    item.rowSpan--;
    const pos = model.positions.get(item);
    if (pos.y === y && nextRow) {
     const before = [...nextRow.cells].find(next => model.positions.get(next).x > pos.x);
     nextRow.insertBefore(item, before || null);
    }
   }
   target.deleteRow(y);
  });
  gridAction('Add column right', (target, model, chosen) => {
   if (model.columns >= 16) throw Error('Table already has 16 columns.');
   const at = x+chosen.colSpan;
   for (const [rowIndex,row] of Array.from(target.rows).entries()) {
    const previous = model.slots[rowIndex][at-1];
    if (previous && model.slots[rowIndex][at] === previous) {
     if (model.positions.get(previous).y === rowIndex) previous.colSpan++;
    } else {
     const before = [...row.cells].find(item => model.positions.get(item).x >= at);
     row.insertBefore(newCell(), before || null);
    }
   }
  });
  gridAction('Remove column', (target, model) => {
   if (model.columns === 1) {target.remove(); return}
   for (const item of new Set(model.slots.map(row=>row[x]))) {
    if (!item) continue;
    if (item.colSpan > 1) item.colSpan--;
    else item.remove();
   }
  });
  const columnWidth = ui.field('Column width (%)',Number.parseFloat(cell.style.width)||Math.round(100/grid.columns),null,{type:'number',min:5,max:100});
  const rowHeight = ui.field('Row height (px)',Number.parseFloat(cell.parentElement.style.height)||32,null,{type:'number',min:20,max:240});
  ui.action('Resize row & column', () => editTable((target,model) => {
   if (!columnWidth.checkValidity() || !columnWidth.value || !rowHeight.checkValidity() || !rowHeight.value) throw Error('Enter a width of 5–100% and a height of 20–240 px.');
   for (const item of new Set(model.slots.map(row=>row[x]))) if (item?.colSpan === 1) item.style.width=columnWidth.value+'%';
   target.rows[y].style.height=rowHeight.value+'px';
  }));
  function merge(direction) {
   editTable((target,model,chosen) => {
    const other = direction === 'right' ? model.slots[y][x+chosen.colSpan] : model.slots[y+chosen.rowSpan]?.[x];
    const otherAt = model.positions.get(other);
    if (!otherAt || (direction==='right' ? otherAt.y!==y || other.rowSpan!==chosen.rowSpan :
       otherAt.x!==x || other.colSpan!==chosen.colSpan)) throw Error('Select a cell with an adjacent cell of the same span.');
    if (direction==='right') chosen.colSpan += other.colSpan;
    else chosen.rowSpan += other.rowSpan;
    if (other.textContent.trim() || other.querySelector('img,table')) {
     if (chosen.textContent.trim()) chosen.append(document.createElement('br'));
     chosen.append(...other.childNodes);
    }
    other.remove();
   });
  }
  ui.action('Merge right', () => merge('right'), gridButtons);
  ui.action('Merge below', () => merge('below'), gridButtons);
  gridAction('Split cell', (target,model,chosen) => {
   const height=chosen.rowSpan,width=chosen.colSpan;
   if (height===1 && width===1) throw Error('This cell has no merge to split.');
   chosen.rowSpan=1; chosen.colSpan=1;
   for (let dy=0;dy<height;dy++) {
    const row=target.rows[y+dy];
    if (!row) break;
    const before=[...row.cells].find(item=>model.positions.get(item).x>=x+width) || null;
    for (let dx=dy===0?1:0;dx<width;dx++) row.insertBefore(newCell(),before);
   }
  });
  ui.show();
 }
 function linkTools(range) {
  const startLink=elementAt(range?.startContainer)?.closest('a');
  const existing=startLink&&(range.collapsed||startLink.contains(range.endContainer))?startLink:null;
  const ui = dialog(existing ? 'Edit hyperlink' : 'Insert hyperlink');
  const text = ui.field('Link text', existing?.textContent || range?.toString() || '');
  const address = ui.field('HTTPS address',existing?.getAttribute('href')||'',null,{type:'url'});
  ui.action('Apply hyperlink', () => {
   let url;
   try {url=new URL(address.value); if(url.protocol!=='https:'||url.username||url.password||url.href.length>1800) throw Error()}
   catch {throw Error('Enter a valid HTTPS address.')}
   const label=text.value.trim()||url.href;
   if(existing&&editor.contains(existing)){
    const copy=editor.cloneNode(true),path=node=>{const a=[];for(let n=node;n!==editor;n=n.parentNode)a.unshift([...n.parentNode.childNodes].indexOf(n));return a};
    const anchor=path(existing).reduce((n,i)=>n.childNodes[i],copy);anchor.href=url.href;if(label!==existing.textContent)anchor.textContent=label;wholeEdit(copy);return;
   }
   if(range&&!range.collapsed&&label===range.toString().trim()){
    if(elementAt(range.startContainer)?.closest(paragraphs)!==elementAt(range.endContainer)?.closest(paragraphs))throw Error('Select link text within one paragraph.');
    const path=node=>{const a=[];for(let n=node;n!==editor;n=n.parentNode){if(!n.parentNode)throw Error('Selection changed.');a.unshift([...n.parentNode.childNodes].indexOf(n))}return a};
    const copy=editor.cloneNode(true),at=node=>path(node).reduce((n,i)=>n.childNodes[i],copy),r=document.createRange();
    r.setStart(at(range.startContainer),range.startOffset);r.setEnd(at(range.endContainer),range.endOffset);
    const link=document.createElement('a');link.href=url.href;link.append(r.extractContents());
    for(const nested of link.querySelectorAll('a'))nested.replaceWith(...nested.childNodes);
    r.insertNode(link);wholeEdit(copy);return;
   }
   const link=document.createElement('a');link.href=url.href;link.textContent=label;command(range||insertPoint(),'insertHTML',link.outerHTML);
  });
  if (existing) ui.action('Remove hyperlink', () => {
   range.selectNodeContents(existing);
   command(range,'unlink');
  });
  ui.show();
 }
 function insertPageBreak(range){
  const block=document.createElement('hr');block.dataset.wnePageBreak='true';
  if(!range)return insertBlock(range,block);
  const caret=range.cloneRange();caret.collapse(true);
  let top=caret.startContainer;
  while(top!==editor&&top.parentNode!==editor)top=top.parentNode;
  if(top===editor){
   const copy=editor.cloneNode(true), index=caret.startOffset;
   copy.insertBefore(block,copy.childNodes[index]||null);
   if(!block.nextSibling)copy.append(newCellParagraph());
   wholeEdit(copy);const r=document.createRange();r.setStartAfter(editor.childNodes[index]);r.collapse(true);select(r);return;
  }
  if(top.nodeType!==1||!top.matches('p,div,h1,h2,h3,h4,h5,h6,blockquote')||top.querySelector('table,figure,ul,ol,hr,p,div')||top.matches('[data-wne-toc],.dd-comparison-block'))
   return insertBlock(caret,block);
  const copy=editor.cloneNode(true), index=[...editor.childNodes].indexOf(top), target=copy.childNodes[index];
  const before=document.createRange(),after=document.createRange();
  before.selectNodeContents(top);before.setEnd(caret.startContainer,caret.startOffset);
  after.selectNodeContents(top);after.setStart(caret.startContainer,caret.startOffset);
  const hasContent=r=>{const f=r.cloneContents();return !!f.textContent||!!f.querySelector('img,br')};
  if(!hasContent(before))target.before(block);
  else if(!hasContent(after)){target.after(block);if(!block.nextSibling)copy.append(newCellParagraph())}
  else{
   const tail=target.cloneNode(false);tail.append(after.cloneContents());
   target.replaceChildren(before.cloneContents());target.after(block,tail);
  }
  wholeEdit(copy);
  const newBlock=editor.childNodes[[...copy.childNodes].indexOf(block)];
  const r=document.createRange();if(newBlock.nextSibling?.nodeType===1){r.selectNodeContents(newBlock.nextSibling);r.collapse(true)}else{r.setStartAfter(newBlock);r.collapse(true)}select(r);
 }
 function insertLayout(range) {
  const ui=dialog('Page break & contents');
  ui.action('Insert page break', () => insertPageBreak(range));
  ui.action('Insert table of contents', () => {
   const block=document.createElement('div');
   block.dataset.wneToc='true';
   const title=document.createElement('strong');title.textContent='Table of contents';
   block.append(title,document.createElement('br'),'Generated from headings when you print or export.');
   insertBlock(range,block);
  });
  ui.show();
 }
 function pageLayout() {
  const ui=dialog('Page layout'), layout=format.layout(manuscript().wne_layout);
  const orientation=ui.field('Orientation',layout.orientation,[['portrait','Portrait'],['landscape','Landscape']]);
  const paper=ui.field('Paper size',layout.paper,[['A4','A4'],['Letter','US Letter']]);
  const margin=ui.field('Page margins preset',layout.margin,[12,18,25,32].map(n=>[n,n+' mm']));
  const marginFields={};
  for(const edge of ['Top','Right','Bottom','Left'])marginFields['margin'+edge]=ui.field(edge+' margin (mm)',layout['margin'+edge],null,{type:'number',min:5,max:55,step:0.01});
  margin.addEventListener('change',()=>{for(const input of Object.values(marginFields))input.value=margin.value});
  const header=ui.field('Page header',layout.header,null,{maxLength:160});
  const footer=ui.field('Page footer',layout.footer,null,{maxLength:160});
  const pageNumbers=ui.field('Page numbers',layout.pageNumbers,null,{type:'checkbox'});
  const brandedPrint=ui.field('Include Disclosure Desk branding in PDF',layout.brandedPrint,null,{type:'checkbox'});
  const filename=ui.field('Export filename',layout.filename,null,{maxLength:120});
  filename.placeholder=manuscript().bookTitle;
  ui.action('Save page layout', () => {
   if(Object.values(marginFields).some(input=>!input.value||!input.checkValidity()))throw Error('Enter page margins from 5 to 55 mm.');
   manuscript().wne_layout=format.layout({...Object.fromEntries(Object.entries(marginFields).map(([key,input])=>[key,Number(input.value)])),orientation:orientation.value,paper:paper.value,margin:margin.value,header:header.value,footer:footer.value,pageNumbers:pageNumbers.checked,brandedPrint:brandedPrint.checked,filename:filename.value});
   applyLayout(); bridge.dirty();
  });
  ui.show();
 }
 const paper=editor.closest('.paper');
 const guideStart=document.createElement('div');guideStart.id='wne-page-guide-start';
 guideStart.textContent='Page 1 · editing guide (estimated) · ';
 const exactPages=document.createElement('button');exactPages.type='button';exactPages.textContent='Review exact printed pages';exactPages.title='Open PDF preview then Print / Save as PDF for exact page boundaries';exactPages.onclick=()=>window.WNEReviewPrintPages?.();guideStart.append(exactPages);
 editor.before(guideStart);
 const guides=document.createElement('div');guides.id='wne-page-guides';guides.setAttribute('aria-hidden','true');paper.append(guides);
 let guideFrame=0;
 function scheduleGuides(){
  if(guideFrame)return;
  guideFrame=requestAnimationFrame(()=>{guideFrame=0;drawGuides()});
 }
 function drawGuides(){
  const layout=format.layout(manuscript()?.wne_layout);
  const box=paper.getBoundingClientRect(),ed=editor.getBoundingClientRect();
  const zoom=box.width/(paper.offsetWidth||box.width||1)||1;
  const pageMM=layout.orientation==='landscape'?(layout.paper==='Letter'?215.9:210):(layout.paper==='Letter'?279.4:297);
  // Use physical paper/margin length in CSS px. In readable reflow the
  // line wrapping differs, so guides are intentionally approximate.
  const capacity=Math.max(200,(pageMM-layout.marginTop-layout.marginBottom)*96/25.4*zoom);
  const boundaries=[];const manual=[];let bottom=ed.top;
  for(const node of editor.childNodes){
   const range=document.createRange();range.selectNode(node);
   const rect=range.getBoundingClientRect();
   if(!rect.height)continue;
   bottom=Math.max(bottom,rect.bottom);
   if(node.nodeType===1&&node.matches('[data-wne-page-break]')){manual.push(rect.top);continue}
   boundaries.push(rect.top,rect.bottom);
   // Find the inter-line gap in very long paragraphs, rather than
   // drawing a dashed rule through a line of editable text.
   if(rect.height>capacity*.6){
    const contents=document.createRange();contents.selectNodeContents(node);
    const rects=contents.getClientRects();
    for(let i=0;i<Math.min(rects.length,12000);i++)boundaries.push(rects[i].bottom);
   }
  }
  boundaries.sort((a,b)=>a-b);manual.sort((a,b)=>a-b);
  const fragment=document.createDocumentFragment();
  let page=1,start=ed.top,limit=0;
  function marker(y){
   const line=document.createElement('div');line.className='wne-page-guide';line.style.top=((y-box.top)/zoom)+'px';
   const label=document.createElement('span');label.textContent='End ≈ '+page+' · Begin ≈ '+(++page);line.append(label);fragment.append(line);
  }
  for(const stop of [...manual,bottom]){
   while(start+capacity<stop-12*zoom&&limit++<250){
    const target=start+capacity;
    // Snap to the latest nearby block/line end without delaying a break
    // indefinitely (e.g. a single full-page image).
    const snapped=boundaries.findLast(v=>v<=target&&v>start+capacity*.65);
    const y=snapped??target;
    marker(y);start=y;
   }
   if(stop!==bottom){page++;start=stop}
  }
  guides.replaceChildren(fragment);
 }
 new ResizeObserver(scheduleGuides).observe(editor);
 new MutationObserver(scheduleGuides).observe(editor,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['style','width']});
 window.addEventListener('resize',scheduleGuides,{passive:true});
 editor.addEventListener('load',scheduleGuides,true);
 function applyLayout() {
  const layout=format.layout(manuscript()?.wne_layout);
  paper.dataset.wneOrientation=layout.orientation;paper.dataset.wnePaper=layout.paper;
  const dimensions=layout.paper==='Letter'?[215.9,279.4]:[210,297];
  if(layout.orientation==='landscape')dimensions.reverse();
  paper.style.setProperty('--wne-page-width',Math.round(dimensions[0]*96/25.4)+'px');
  paper.style.setProperty('--wne-page-height',Math.round(dimensions[1]*96/25.4)+'px');
  paper.style.setProperty('--wne-page-margin',Math.round(layout.margin*96/25.4)+'px');
  for(const edge of ['Top','Right','Bottom','Left'])paper.style.setProperty('--wne-page-margin-'+edge.toLowerCase(),(layout['margin'+edge]*96/25.4)+'px');
  window.DDWNEPageView?.refresh?.();
  scheduleGuides();
 }
 function reviewTools(range) {
  const ui=dialog('Comments & changes');
  const comment=ui.field('New comment','',null,{maxLength:1500});
  const replacement=ui.field('Suggested replacement','',null,{maxLength:1500});
  function selection() {
   if (!range || range.collapsed || !range.toString().trim() ||
       elementAt(range.startContainer)?.closest(paragraphs)!==elementAt(range.endContainer)?.closest(paragraphs)) {
    throw Error('Select text in one paragraph first.');
   }
   const selected=range.cloneContents();
   if (selected.querySelector('img,table,hr,[data-wne-change]') ||
       elementAt(range.startContainer)?.closest('[data-wne-change]') ||
       elementAt(range.endContainer)?.closest('[data-wne-change]')) throw Error('Select text outside existing changes.');
   return selected;
  }
  const token=()=>crypto.randomUUID();
  ui.action('Add private comment', () => {
   if (!comment.value.trim()) throw Error('Enter a comment.');
   const id=token(), marker=document.createElement('span');
   marker.dataset.wneComment=id; marker.append(selection());
   manuscript().wne_comments ||= {};
   if (Object.keys(manuscript().wne_comments).length >=500) throw Error('The document has reached its comment limit.');
   manuscript().wne_comments[id]=comment.value.trim();
   try {
    const copy=editor.cloneNode(true),mark=bookmark(range);
    const locate=path=>path.reduce((node,i)=>node.childNodes[i],copy);
    const r=document.createRange();r.setStart(locate(mark.start),mark.a);r.setEnd(locate(mark.end),mark.b);
    r.deleteContents();r.insertNode(marker);wholeEdit(copy);
    const actual=editor.querySelector('[data-wne-comment="'+id+'"]');if(actual){const selected=document.createRange();selected.selectNodeContents(actual);select(selected)}
   } catch (error) {delete manuscript().wne_comments[id];throw error}
  });
  ui.action('Suggest edit', () => {
   const id=token(), before=document.createElement('span'), after=document.createElement('span');
   before.dataset.wneChange=id+':delete'; before.append(selection());
   after.dataset.wneChange=id+':insert'; after.textContent=replacement.value;
   command(range,'insertHTML',before.outerHTML+(replacement.value?after.outerHTML:''));
  });
  function applyChanges(id, accept) {
   const copy=editor.cloneNode(true);
   for (const mark of copy.querySelectorAll('[data-wne-change]')) {
    const [token,kind]=mark.dataset.wneChange.split(':');
    if(id && token!==id)continue;
    if((kind==='insert')===accept)mark.replaceWith(...mark.childNodes);
    else mark.remove();
   }
   wholeEdit(copy);
  }
  const found=new Set();
  for (const marker of editor.querySelectorAll('[data-wne-comment],[data-wne-change]')) {
   const id=marker.dataset.wneComment || marker.dataset.wneChange.split(':')[0];
   if(found.has(id))continue;
   found.add(id);
   const item=document.createElement('section');
   item.className='wne-word-review-item'; ui.body.append(item);
   const text=document.createElement('p');
   if(marker.dataset.wneComment) {
    text.textContent='“'+marker.textContent+'” · '+(manuscript().wne_comments?.[id] || 'Comment unavailable');
    ui.action('Remove comment', () => {
     const copy=editor.cloneNode(true);
     for(const match of copy.querySelectorAll('[data-wne-comment]')) if(match.dataset.wneComment===id)match.replaceWith(...match.childNodes);
     wholeEdit(copy);
    },item);
   } else {
    const paired=[...editor.querySelectorAll('[data-wne-change]')].find(n=>n.dataset.wneChange===id+':insert');
    text.textContent='“'+marker.textContent+'” → '+(paired?'“'+paired.textContent+'”':'Delete');
    ui.action('Accept', () => applyChanges(id,true),item);
    ui.action('Reject', () => applyChanges(id,false),item);
   }
   item.prepend(text);
  }
  // Older releases could lose a span anchor during browser editing, even
  // though the comment text survived. Surface recoverable text explicitly.
  const anchored=new Set();
  for(const part of manuscript().chapters){
   const holder=document.createElement('template');holder.innerHTML=part.id===manuscript().active?editor.innerHTML:part.html;
   for(const mark of holder.content.querySelectorAll('[data-wne-comment]'))anchored.add(mark.dataset.wneComment);
  }
  for(const [id,value] of Object.entries(manuscript().wne_comments||{})){
   if(anchored.has(id))continue;
   const item=document.createElement('section');item.className='wne-word-review-item';
   const line=document.createElement('p');line.textContent='Inactive recovery note (not an active comment; retained for Undo/recovery): '+value;
   item.append(line);ui.body.append(item);
  }
  if(editor.querySelector('[data-wne-change]')) {
   ui.action('Accept all in section', () => applyChanges(null,true));
   ui.action('Reject all in section', () => applyChanges(null,false));
  }
  ui.show();
 }
 editor.addEventListener('keydown', event=>{
  const range=currentRange();
  if(!range||!editable()||event.isComposing)return;
  if(event.key==='Tab'&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
   const cell=selectedCell(range);
   if(!cell){
    if(elementAt(range.startContainer)?.closest('li')){
     event.preventDefault();command(range,event.shiftKey?'outdent':'indent');
    }
    return;
   }
   event.preventDefault();
   const table=cell.closest('table'), cells=[...table.rows].flatMap(row=>Array.from(row.cells));
   const position=cells.indexOf(cell)+(event.shiftKey?-1:1);
   let next=cells[position];
   if(!next&&position===cells.length&&table.rows.length<40){
    const copy=editor.cloneNode(true), selector='table[data-wne-table]';
    const index=[...editor.querySelectorAll(selector)].indexOf(table), target=copy.querySelectorAll(selector)[index];
    const columns=tableGrid(target).columns, row=target.insertRow();
    for(let i=0;i<columns;i++)row.append(newCell());
    wholeEdit(copy);
    const actual=editor.querySelectorAll(selector)[index];
    next=actual.rows[actual.rows.length-1].cells[0];
   }
   if(next){const caret=document.createRange();caret.selectNodeContents(next);caret.collapse(true);select(caret)}
   else document.querySelector('#dd-word-ribbon-v1 [aria-selected=true]')?.focus();
   return;
  }
  if(!(event.ctrlKey||event.metaKey)||event.shiftKey)return;
  const key=event.key.toLowerCase();
  if(!event.altKey&&key==='a'&&manuscript().chapters.length>1)bridge.toast('All text in this section selected. Use File for a full-document copy.');
  if(event.altKey&&!['1','2','3'].includes(key))return;
  try{
   if(!event.altKey&&key==='k'){event.preventDefault();linkTools(range.cloneRange());return}
   if(!event.altKey&&key==='enter'){event.preventDefault();insertPageBreak(range);return}
   const align={l:'justifyLeft',e:'justifyCenter',r:'justifyRight',j:'justifyFull',' ':'removeFormat'}[key];
   if(event.altKey){event.preventDefault();command(range,'formatBlock','h'+key)}
   else if(align){event.preventDefault();if(align==='removeFormat')clearFormatting(range);else command(range,align)}
  }catch(error){bridge.toast(error.message)}
 });
 const quickCommands={'quick-bullets':'insertUnorderedList','quick-numbers':'insertOrderedList','quick-left':'justifyLeft','quick-center':'justifyCenter','quick-right':'justifyRight'};
 const tools={formatting,clipboard:clipboardTools,table:tableTools,link:linkTools,'insert-layout':insertLayout,'page-layout':pageLayout,'review-edits':reviewTools};
 window.WNEWordTools={
  open(name) {
   if(quickCommands[name]){
    try{command(rangeForEdit(),quickCommands[name])}catch(error){bridge.toast(error.message)}
    return true;
   }
   if(!tools[name])return false;
   if(!editable()){bridge.toast('Open an editable document first');return true}
   tools[name](rangeForEdit());return true;
  },
  captureInsertion(){const range=currentRange()||rangeForEdit();return {section:manuscript()?.active,version:inputVersion,range:range?.cloneRange()||null}},
  insertBlockAt(position,block){
   if(!editable()||!position||position.section!==manuscript()?.active||position.version!==inputVersion||
      (position.range&&!editor.contains(position.range.commonAncestorContainer)))throw Error('The writing position changed. Place your cursor and open Compare again.');
   insertBlock(position.range,block);
  },
  replaceBlockAt(position,oldBlock,block){
   if(!editable()||!position||position.section!==manuscript()?.active||position.version!==inputVersion||oldBlock?.parentNode!==editor||
      !oldBlock.hasAttribute('data-wne-research-timeline'))throw Error('The document changed. Reopen this timeline before updating.');
   const copy=editor.cloneNode(true),index=Array.from(editor.childNodes).indexOf(oldBlock);
   copy.replaceChild(block,copy.childNodes[index]);wholeEdit(copy);
   const caret=document.createRange();caret.setStartAfter(editor.childNodes[index]);caret.collapse(true);select(caret);
  },
  applyLayout, resetHistory, history, recordStyle, recordDocumentReplace, hasDocumentReplace, undoDocumentReplace, insertBlock, replaceSection:wholeEdit
 };
 resetHistory();
 applyLayout();
})();
