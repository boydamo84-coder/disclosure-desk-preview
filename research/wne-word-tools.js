/* W.NE word-processing controls. Native edit commands keep section undo usable. */
(() => {
 'use strict';
 const editor = document.getElementById('editor');
 const format = window.WNEDocumentFormat;
 const bridge = window.WNEWordDocument;
 const manuscript = bridge.current;
 const paragraphs = 'p,div,h1,h2,h3,h4,h5,h6,li,blockquote,td,th';
 let savedRange, savedSection, inputVersion = 0, savedVersion = -1;
 let historyEntries=[], future=[], lastHTML=editor.innerHTML, replaying=false, customHistory=false;
 let lastInputType='', lastInputAt=0, beforeSelection=null, lastSelection=null;
 function bookmark(range=currentRange()){
  if(!range)return null;
  const path=node=>{const indexes=[];while(node!==editor){if(!node?.parentNode)return null;indexes.unshift([...node.parentNode.childNodes].indexOf(node));node=node.parentNode}return indexes};
  return {start:path(range.startContainer),end:path(range.endContainer),a:range.startOffset,b:range.endOffset};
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
 function entry(html=lastHTML,mark=lastSelection){return {html,mark}}
 function push(item){historyEntries.push(item);historyBytes+=item.html.length*2;future=[];trimHistory()}
 function recordStyle(){
  if(!editable())return;
  const doc=manuscript();
  push({...entry(editor.innerHTML,bookmark()),style:{font:doc.font,size:doc.size}});
  customHistory=true;lastInputType='';
 }
 const sectionHistories=new Map();
 let historyDocument=null, historySection=null, historyBytes=0;
 function trimHistory(){
  while(historyEntries.length>24||historyBytes>4*1024*1024){
   historyBytes-=historyEntries.shift().html.length*2;
  }
 }

 function resetHistory(){
  const doc=manuscript(), next=doc?.active, html=editor.innerHTML;
  const sameDocument=doc===historyDocument;
  const sameContent=(a,b)=>bridge.sanitize(a)===bridge.sanitize(b);
  // Render can run before this deferred module is loaded. Start from the
  // current section, and retain each bounded undo stack across navigation.
  if(!sameDocument)sectionHistories.clear();
  else if(historySection&&historySection!==next){
   sectionHistories.delete(historySection);
   sectionHistories.set(historySection,{entries:historyEntries,future,lastHTML,historyBytes});
   if(sectionHistories.size>4)sectionHistories.delete(sectionHistories.keys().next().value);
  }
  const cached=sameDocument&&historySection!==next?sectionHistories.get(next):null;
  if(cached&&sameContent(cached.lastHTML,html)){
   historyEntries=cached.entries;future=cached.future;historyBytes=cached.historyBytes;customHistory=true;
   sectionHistories.delete(next);
  }else if(!sameDocument||historySection!==next||!sameContent(lastHTML,html)){
   historyEntries=[];future=[];historyBytes=0;customHistory=false;
  }
  historyDocument=doc;historySection=next;lastHTML=html;
  savedRange=null;savedSection=null;savedVersion=-1;lastInputType='';lastSelection=null;beforeSelection=null;
 }
 function history(action){
  if(!editable())return false;
  if(bridge.documentHistory?.(action,true))return true;
  const source=action==='undo'?historyEntries:future;
  const target=action==='undo'?future:historyEntries;
  if(!source.length&&bridge.documentHistory?.(action))return true;
  if(!customHistory)return false;
  const item=source.pop();
  if(!item)return true;
  const opposite=entry(lastHTML,bookmark());
  if(item.style)opposite.style={font:manuscript().font,size:manuscript().size};
  target.push(opposite);
  historyBytes=historyEntries.reduce((total,entry)=>total+entry.html.length*2,0);
  trimHistory();
  replaying=true;
  if(item.style){Object.assign(manuscript(),item.style);bridge.applyStyle()}
  if(editor.innerHTML!==item.html)editor.innerHTML=item.html;
  editor.dispatchEvent(new Event('input',{bubbles:true}));
  replaying=false;lastInputType='';
  if(!restore(item.mark)){const caret=document.createRange();caret.selectNodeContents(editor);caret.collapse(false);select(caret)}
  return true;
 }

 const editable = () => editor.isContentEditable && manuscript() && bridge.editable();
 const elementAt = node => node?.nodeType === 1 ? node : node?.parentElement;
 const status=document.getElementById('count');
 const selectedCount=document.createElement('span');
 selectedCount.id='wne-selected-count';status.after(selectedCount);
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
  const computed=getComputedStyle(node),family=computed.fontFamily.replace(/['"]/g,'').split(',')[0].trim();
  if(document.activeElement!==selectedFont)selectedFont.value=format.fonts.includes(family)?family:manuscript()?.font||'Georgia';
  const block=node.closest(paragraphs);
  if(document.activeElement!==selectedStyle)selectedStyle.value=/^H[1-3]$/.test(block?.tagName)?block.tagName.toLowerCase():'p';
  tableButton.hidden=!selectedCell(range);
  for(const name of ['bold','italic','underline'])document.getElementById(name)?.setAttribute('aria-pressed',String(document.queryCommandState(name)));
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
  const html=editor.innerHTML;
  if(!replaying&&html!==lastHTML){
   if(!customHistory&&event.inputType==='historyUndo'){
    // Native editing may group several keystrokes. Reconcile the tracked history.
    const i=historyEntries.findLastIndex(item=>item.html===html);
    if(i>=0){historyEntries.splice(i);future.push(entry())}else{historyEntries=[];future=[]}
    historyBytes=historyEntries.reduce((total,item)=>total+item.html.length*2,0);
   }else if(!customHistory&&event.inputType==='historyRedo'){
    if(future.at(-1)?.html===html){future.pop();historyEntries.push(entry());historyBytes+=lastHTML.length*2;trimHistory()}
   }else{
    const type=event.inputType||'', now=performance.now();
    const contiguous=beforeSelection&&lastSelection&&JSON.stringify(beforeSelection)===JSON.stringify(lastSelection);
    const grouped=contiguous&&type===lastInputType&&['insertText','deleteContentBackward','deleteContentForward'].includes(type)&&now-lastInputAt<750;
    if(!grouped)push(entry(lastHTML,beforeSelection||lastSelection));else future=[];
    lastInputType=type;lastInputAt=now;
   }
  }
  lastHTML=html;
  lastSelection=bookmark();beforeSelection=null;
  remember();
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
  selectedCount.textContent=text?' · '+text.split(/\s+/u).length.toLocaleString()+' selected':'';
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
  const version = inputVersion;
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
  customHistory=true;lastInputType='';beforeSelection=bookmark();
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
  const existing = elementAt(range?.startContainer)?.closest('a');
  const ui = dialog(existing ? 'Edit hyperlink' : 'Insert hyperlink');
  const text = ui.field('Link text', existing?.textContent || range?.toString() || '');
  const address = ui.field('HTTPS address',existing?.getAttribute('href')||'',null,{type:'url'});
  ui.action('Apply hyperlink', () => {
   let url;
   try {url=new URL(address.value); if(url.protocol!=='https:'||url.username||url.password||url.href.length>1800) throw Error()}
   catch {throw Error('Enter a valid HTTPS address.')}
   const link=document.createElement('a');
   link.href=url.href; link.textContent=text.value.trim()||url.href;
   if(existing?.dataset.wneCitation) {link.dataset.wneCitation=existing.dataset.wneCitation;link.title=existing.title}
   if (existing) range.selectNode(existing);
   command(range || insertPoint(), 'insertHTML', link.outerHTML);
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
  const margin=ui.field('Page margins',layout.margin,[12,18,25,32].map(n=>[n,n+' mm']));
  const header=ui.field('Page header',layout.header,null,{maxLength:160});
  const footer=ui.field('Page footer',layout.footer,null,{maxLength:160});
  const pageNumbers=ui.field('Page numbers',layout.pageNumbers,null,{type:'checkbox'});
  const filename=ui.field('Export filename',layout.filename,null,{maxLength:120});
  filename.placeholder=manuscript().bookTitle;
  ui.action('Save page layout', () => {
   manuscript().wne_layout=format.layout({orientation:orientation.value,paper:paper.value,margin:margin.value,header:header.value,footer:footer.value,pageNumbers:pageNumbers.checked,filename:filename.value});
   applyLayout(); bridge.dirty();
  });
  ui.show();
 }
 const paper=editor.closest('.paper');
 const guideStart=document.createElement('div');guideStart.id='wne-page-guide-start';
 guideStart.textContent='Page 1 · approximate page guides (print layout may differ)';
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
  const capacity=Math.max(200,(pageMM-2*layout.margin)*96/25.4*zoom);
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
   const label=document.createElement('span');label.textContent='≈ Page '+(++page);line.append(label);fragment.append(line);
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
   const line=document.createElement('p');line.textContent='Unanchored or previously removed comment (original selection unavailable): '+value;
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
 const tools={formatting,table:tableTools,link:linkTools,'insert-layout':insertLayout,'page-layout':pageLayout,'review-edits':reviewTools};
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
  applyLayout, resetHistory, history, recordStyle, insertBlock, replaceSection:wholeEdit
 };
 resetHistory();
 applyLayout();
})();
