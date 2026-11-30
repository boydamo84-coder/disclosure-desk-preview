/* Browser DOCX tooling: no server transfer. Verify formatting against original. */
window.DDResearchDocx=(()=>{
'use strict';
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const importWorkerUrl=new URL('./docx-import-worker.js',document.currentScript?.src||location.href).href;
async function convertWord(file){
 if(typeof Worker!=='function')throw Error('This browser cannot safely import Word files. Try a current browser.');
 const buffer=await file.arrayBuffer();
 return new Promise((resolve,reject)=>{
  const worker=new Worker(importWorkerUrl);
  const finish=(error,result)=>{clearTimeout(timer);worker.terminate();error?reject(error):resolve(result)};
  const timer=setTimeout(()=>finish(Error('Word import took too long. Your original file is unchanged.')),30000);
  worker.onmessage=event=>{
   const result=event.data;
   if(result?.error)return finish(Error(result.error));
   if(typeof result?.value!=='string'||result.value.length>16*1024*1024||!Array.isArray(result.messages))return finish(Error('Word conversion could not be verified.'));
   finish(null,result);
  };
  worker.onerror=event=>{event.preventDefault();finish(Error('Word conversion could not finish. Your original file is unchanged.'))};
  worker.postMessage({buffer},[buffer]);
 });
}
function textParagraphs(text){
 return text.replace(/\r\n?/g,'\n').split('\n').map(line=>'<p>'+ (esc(line)||'<br>') +'</p>').join('');
}
function rtfHtml(raw){
 if(!/^\{\\rtf[1-9]/i.test(raw)||/\\bin\d/i.test(raw))throw Error('This RTF uses an unsupported binary or document format.');
 const skipped=new Set('fonttbl colortbl stylesheet info pict object header headerf headerl headerr footer footerf footerl footerr footnote annotation fldinst listtable listoverridetable generator filetbl xmlnstbl datastore themedata'.split(' '));
 const states=[{skip:false,uc:1,b:false,i:false,u:false}];
 const runs=[];let fallback=0,i=0;
 const decode=new TextDecoder('windows-1252');
 const emit=value=>{if(fallback){fallback--;return}const state=states.at(-1);if(state.skip)return;
  const key=(state.b?'b':'')+(state.i?'i':'')+(state.u?'u':'');
  if(runs.at(-1)?.key===key)runs.at(-1).text+=value;else runs.push({key,text:value});
 };
 while(i<raw.length){
  const c=raw[i++];
  if(c==='{'){
   if(states.length>200)throw Error('RTF groups are nested too deeply.');
   states.push({...states.at(-1)});continue;
  }
  if(c==='}'){if(states.length===1)throw Error('Unbalanced RTF groups.');states.pop();fallback=0;continue;}
  if(c!=='\\'){if(c!=='\r'&&c!=='\n')emit(c);continue}
  const symbol=raw[i];
  if(symbol==="'"&&/^[a-f0-9]{2}$/i.test(raw.slice(i+1,i+3))){
   emit(decode.decode(Uint8Array.of(parseInt(raw.slice(i+1,i+3),16))));i+=3;continue;
  }
  if(symbol==='*'){states.at(-1).skip=true;i++;continue;}
  if(['\\','{','}','~','_','-'].includes(symbol)){
   emit({'~':'\u00a0','_':'\u2011','-':'\u00ad'}[symbol]||symbol);i++;continue;
  }
  const token=/^[a-z]+(-?\d+)? ?/i.exec(raw.slice(i,i+70));
  if(!token){i++;continue}
  i+=token[0].length;
  const name=/^[a-z]+/i.exec(token[0])[0].toLowerCase(),parameter=Number(token[1]);
  const current=states.at(-1);
  if(skipped.has(name)){current.skip=true;continue}
  if(current.skip)continue;
  if(['b','i','ul'].includes(name)){current[name==='ul'?'u':name]=parameter!==0;continue}
  if(name==='ulnone'){current.u=false;continue}
  if(name==='plain'){current.b=current.i=current.u=false;continue}
  if(name==='uc'&&parameter>=0&&parameter<=10){current.uc=parameter;continue}
  if(name==='u'&&Number.isInteger(parameter)){fallback=0;emit(String.fromCharCode(parameter&0xffff));fallback=current.uc;continue}
  const characters={par:'\n',line:'\n',tab:'\t',emdash:'—',endash:'–',lquote:'‘',rquote:'’',ldblquote:'“',rdblquote:'”',bullet:'•'};
  if(characters[name])emit(characters[name]);
 }
 if(states.length!==1)throw Error('Unbalanced RTF groups.');
 const paragraphs=[''];
 for(const run of runs){
  const chunks=run.text.split('\n');
  for(const [index,chunk] of chunks.entries()){
   if(index)paragraphs.push('');
   if(!chunk)continue;
   let value=esc(chunk);for(const tag of run.key)value='<'+tag+'>'+value+'</'+tag+'>';
   paragraphs[paragraphs.length-1]+=value;
  }
 }
 while(paragraphs.length>1&&!paragraphs.at(-1))paragraphs.pop();
 return paragraphs.map(value=>'<p>'+(value||'<br>')+'</p>').join('');
}
async function odtHtml(file){
 const zip=await window.JSZip.loadAsync(file);
 const mime=zip.file('mimetype'),entry=zip.file('content.xml');
 if(!mime||mime._data?.uncompressedSize>128||await mime.async('string')!=='application/vnd.oasis.opendocument.text'||
   !entry||!Number.isSafeInteger(entry._data?.uncompressedSize)||entry._data.uncompressedSize>8*1024*1024)throw Error('Invalid or oversized ODT document.');
 const xml=await entry.async('string');
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('External declarations are unsupported in ODT.');
 const doc=new DOMParser().parseFromString(xml,'application/xml');
 const office='urn:oasis:names:tc:opendocument:xmlns:office:1.0',text='urn:oasis:names:tc:opendocument:xmlns:text:1.0',table='urn:oasis:names:tc:opendocument:xmlns:table:1.0';
 const source=doc.getElementsByTagNameNS(office,'text')[0];
 if(!source||doc.querySelector('parsererror'))throw Error('ODT content could not be read.');
 let visited=0;
 function convert(node,depth=0){
  if(++visited>50000||depth>120)throw Error('ODT document structure is too large.');
  if(node.nodeType===3)return esc(node.nodeValue);
  if(node.nodeType!==1)return '';
  if(![text,table,office].includes(node.namespaceURI))return '';
  const name=node.localName;
  if(node.namespaceURI===text&&name==='s')return ' '.repeat(Math.min(100,Math.max(1,Number(node.getAttributeNS(text,'c'))||1)));
  if(node.namespaceURI===text&&name==='line-break')return '<br>';
  if(node.namespaceURI===text&&name==='tab')return '    ';
  const content=Array.from(node.childNodes,child=>convert(child,depth+1)).join('');
  if(node.namespaceURI===text&&name==='h') {
   const level=Math.min(6,Math.max(1,Number(node.getAttributeNS(text,'outline-level'))||1));
   return '<h'+level+'>'+content+'</h'+level+'>';
  }
  if(node.namespaceURI===text&&name==='a'){
   let link;
   try{link=new URL(node.getAttributeNS('http://www.w3.org/1999/xlink','href'));if(link.protocol!=='https:'||link.username||link.password)throw Error()}
   catch{return content}
   const a=document.createElement('a');a.href=link.href;
   return a.outerHTML.replace('></a>','>'+content+'</a>');
  }
  const mapping=node.namespaceURI===text?{p:'p',list:'ul','list-item':'li'}:{table:'table','table-row':'tr','table-cell':'td'};
  const tag=mapping[name];
  if(!tag)return content;
  const flags=tag==='table'?' data-wne-table="ordinary"':'';
  return '<'+tag+flags+'>'+content+'</'+tag+'>';
 }
 return convert(source);
}
// Restore common direct DOCX formatting omitted by Mammoth. Apply it only
// where the converted paragraph can be matched to the original text exactly.
function restoreWordBasics(holder,metadata,warnings){
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const relNs='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const parse=raw=>{if(!raw||/<!DOCTYPE|<!ENTITY/i.test(raw))return null;const doc=new DOMParser().parseFromString(raw,'application/xml');return doc.querySelector('parsererror')?null:doc};
 const source=parse(metadata?.['word/document.xml']);
 if(!source)return {};
 const all=(node,name)=>[...node.getElementsByTagNameNS(ns,name)];
 const first=(node,name)=>node?all(node,name)[0]:null;
 const val=(node,attr='val')=>node?.getAttributeNS(ns,attr)||'';
 const text=node=>all(node,'t').map(el=>el.textContent).join('');
 const paragraphs=[...holder.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote')].filter(el=>!el.querySelector('p,li,h1,h2,h3,h4,h5,h6'));
 let at=0, unmatched=0, omitted=0,pendingBreaks=0;
 const rangeAt=(p,start,end)=>{
  const visit=offset=>{let n,w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);while((n=w.nextNode())){if(offset<=n.length)return [n,offset];offset-=n.length}return [p,p.childNodes.length]};
  const r=document.createRange();r.setStart(...visit(start));r.setEnd(...visit(end));return r;
 };
 for(const part of all(source,'p')){
  const raw=text(part);
  if(!raw.trim()){
   pendingBreaks+=all(part,'br').filter(el=>val(el,'type')==='page').length;
   continue;
  }
  let index=-1;
  for(let i=at;i<Math.min(paragraphs.length,at+8);i++){if(paragraphs[i].textContent===raw){index=i;break}}
  const pPr=first(part,'pPr'),alignment=val(first(pPr,'jc'));
  if(index<0){if(alignment||first(part,'sz')||first(part,'color')||first(part,'br'))unmatched++;continue}
  at=index+1;let p=paragraphs[index];
  const semantic=val(first(pPr,'pStyle'));if(['Title','Caption'].includes(semantic))p.dataset.wneParagraphStyle=semantic;
  if(pendingBreaks&&!p.closest('table,li')){while(pendingBreaks>0){const hr=document.createElement('hr');hr.dataset.wnePageBreak='true';p.before(hr);pendingBreaks--}}
  else if(pendingBreaks){omitted+=pendingBreaks;pendingBreaks=0}
  if(['left','right','center','both'].includes(alignment))p.style.textAlign=alignment==='both'?'justify':alignment;
  const spacing=first(pPr,'spacing'),after=Number(val(spacing,'after'))/15,line=Number(val(spacing,'line'))/240;
  if(val(spacing,'after')&&after>=0&&after<=48)p.style.marginBottom=after+'px';
  if(val(spacing,'line')&&line>=1&&line<=3&&(!val(spacing,'lineRule')||val(spacing,'lineRule')==='auto'))p.style.lineHeight=String(line);
  let offset=0;const runs=[],breaks=[];
  if(first(pPr,'pageBreakBefore')&&val(first(pPr,'pageBreakBefore'))!=='0')breaks.push(0);
  for(const run of all(part,'r')){
   const begin=offset;
   for(const child of run.children){
    if(child.localName==='t')offset+=child.textContent.length;
    if(child.localName==='br'&&val(child,'type')==='page')breaks.push(offset);
   }
   const prop=first(run,'rPr'),color=val(first(prop,'color')),points=Number(val(first(prop,'sz')))/2;
   const allowedSizes=window.WNEDocumentFormat.sizes;const px=window.WNEDocumentFormat.safeSize(points+'pt')||Math.round(points*96/72);
   const font=val(first(prop,'rFonts'),'ascii');
   if(offset>begin)runs.push({begin,end:offset,color:/^[0-9a-f]{6}$/i.test(color)?color:'',size:allowedSizes.includes(px)?px:0,font:['Georgia','Arial','Times New Roman','Courier New','Calibri','Verdana','Tahoma','Trebuchet MS'].includes(font)?font:''});
   if(points&&!allowedSizes.includes(px))omitted++;
  }
  if(offset===raw.length){
   for(const run of runs.reverse()){
    if(!run.color&&!run.size&&!run.font)continue;
    const r=rangeAt(p,run.begin,run.end),span=document.createElement('span');
    if(run.color)span.style.color='#'+run.color;
    if(run.size)span.dataset.wneFontSize=String(run.size);
    if(run.font)span.style.fontFamily=run.font;
    span.append(r.extractContents());r.insertNode(span);
   }
  }
  for(const point of [...new Set(breaks)].sort((a,b)=>b-a)){
   // Avoid breaking tables/lists into invalid HTML. Warn about those.
   if(p.closest('table,li')){omitted++;continue}
   const hr=document.createElement('hr');hr.dataset.wnePageBreak='true';
   if(point===0)p.before(hr);
   else if(point>=raw.length)p.after(hr);
   else{const r=rangeAt(p,point,p.textContent.length),tail=p.cloneNode(false);tail.append(r.extractContents());p.after(hr,tail)}
  }
 }
 while(pendingBreaks>0){const hr=document.createElement('hr');hr.dataset.wnePageBreak='true';holder.append(hr);pendingBreaks--}
 const imageExtents=[...source.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing','extent')];
 const images=[...holder.querySelectorAll('img')];
 // Map only when drawing and image counts match; otherwise leave sizing untouched.
 if(images.length===imageExtents.length)for(const [i,img] of images.entries()){
  const px=Math.round(Number(imageExtents[i].getAttribute('cx'))/9525);
  if(px>=1&&px<=2000){img.dataset.wneImageWidth=String(px);img.setAttribute('width',String(px))}
 }
 const sectionProperties=all(source,'sectPr'),section=sectionProperties.at(-1),size=first(section,'pgSz'),margin=first(section,'pgMar');
 const w=Number(val(size,'w')),h=Number(val(size,'h'));
 const layout={paper:Math.abs(Math.min(w,h)-12240)<=100&&Math.abs(Math.max(w,h)-15840)<=100?'Letter':'A4',orientation:w>h||val(size,'orient')==='landscape'?'landscape':'portrait'};
 const margins=['top','bottom','left','right'].map(key=>Number(val(margin,key))*25.4/1440);
 if(margins.every(n=>Number.isFinite(n)&&n>=5&&n<=55)){
  layout.margin=[12,18,25,32].reduce((best,n)=>Math.abs(n-margins[0])<Math.abs(best-margins[0])?n:best,18);
  [layout.marginTop,layout.marginBottom,layout.marginLeft,layout.marginRight]=margins.map(n=>Math.round(n*100)/100);
 }
 const relations=parse(metadata?.['word/_rels/document.xml.rels']);
 const lookup=id=>[...(relations?.documentElement?.children||[])].find(el=>el.getAttribute('Id')===id)?.getAttribute('Target');
 for(const type of ['header','footer']){
  const ref=all(section||source,type+'Reference').find(el=>val(el,'type')==='default')||first(section,type+'Reference');
  const target=lookup(ref?.getAttributeNS(relNs,'id'));
  const file=target?.replace(/^\/word\//,'').replace(/^word\//,'');
  if(!file||!new RegExp('^'+type+'[0-9]+[.]xml$').test(file))continue;
  const xml=parse(metadata['word/'+file]);if(!xml)continue;
  // Preserve literal text around fields without retaining cached page numbers.
  let fieldDepth=0,literal='';
  function literalText(node){
   if(node.nodeType!==1)return;
   if(node.localName==='fldSimple')return;
   if(node.localName==='fldChar'){
    const kind=val(node,'fldCharType');if(kind==='begin')fieldDepth++;if(kind==='end')fieldDepth=Math.max(0,fieldDepth-1);return;
   }
   if(node.localName==='t'){if(!fieldDepth)literal+=node.textContent;return}
   for(const child of node.children)literalText(child);
   if(node.localName==='p')literal+=' ';
  }
  literalText(xml.documentElement);
  const content=literal.trim().slice(0,160);
  const page=all(xml,'instrText').some(el=>/\bPAGE\b/.test(el.textContent))||all(xml,'fldSimple').some(el=>/\bPAGE\b/.test(val(el,'instr')));
  if(page)layout.pageNumbers=true;
  // Do not import cached field numbers as literal header/footer text.
  if(content)layout[type]=content;
  if(content&&page)warnings.push('A header or footer with page fields was simplified; review its text and numbering.');
 }
 if(sectionProperties.length>1)warnings.push('Multiple Word section layouts were simplified to one page layout.');
 if(unmatched||omitted)warnings.push('Some direct formatting, custom text sizes or embedded page breaks could not be transferred; compare these with the original.');
 return {wne_layout:layout};
}
async function importFile(file){
 const ext=file.name.split('.').pop().toLowerCase();
 if(!['docx','txt','rtf','odt'].includes(ext)||file.size>14*1024*1024)throw Error('Choose a DOCX, TXT, RTF or ODT smaller than 14 MB.');
 if(ext!=='docx'){
  let html;
  if(ext==='odt')html=await odtHtml(file);
  else{
   const raw=ext==='rtf'?new TextDecoder('windows-1252').decode(await file.arrayBuffer()):await file.text();
   if(raw.includes('\0'))throw Error('Choose a text file saved as UTF-8.');
   html=ext==='rtf'?rtfHtml(raw):textParagraphs(raw.replace(/^\uFEFF/,''));
  }
  if(html.length>8*1024*1024)throw Error('Imported text is too large.');
  return {document:{version:2,bookTitle:file.name.replace(/\.[^.]+$/,'').slice(0,180),chapters:[{id:'import-1',title:'Document',html}],font:'Georgia',size:12,wne_structure:'single'},
   warnings:ext==='txt'?[]:[ext.toUpperCase()+' imports basic content. Review layout, advanced styles and attachments in the original.']};
 }
 const result=await convertWord(file);
 const sanitised=window.DOMPurify.sanitize(result.value,{ALLOWED_TAGS:['p','br','b','strong','i','em','u','s','strike','h1','h2','h3','h4','h5','h6','ul','ol','li','table','tbody','thead','tr','td','th','a','blockquote','div','span','figure','figcaption','img'],ALLOWED_ATTR:['href','colspan','rowspan','title','src','alt','width','height','data-wne-font-size','data-wne-paragraph-style']});
 const temp=document.createElement('div');temp.innerHTML=sanitised;
 const title=file.name.replace(/\.docx$/i,'').slice(0,180);
 const warnings=['Word import preserves basic content and supported formatting. Review complex styles, fields, advanced layouts and comments against the original.'];
 const metadata=restoreWordBasics(temp,result.metadata,warnings);
 for(const a of temp.querySelectorAll('a'))if(!a.textContent&&!a.querySelector('img'))a.remove();
 if(result.messages.length)warnings.push('Some source styles or Word features were simplified ('+result.messages.length+' conversion notes). Review the imported report against your original.');
 for(const table of temp.querySelectorAll('table'))table.dataset.wneTable='ordinary';
 let missingImages=0;
 for(const img of temp.querySelectorAll('img')){
  const src=img.getAttribute('src')||'';
  if(!/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/i.test(src)||src.length>450000){
   const placeholder=document.createElement('span');placeholder.textContent='[Image not imported — use original Word file]';img.replaceWith(placeholder);missingImages++;
  }
 }
 if(missingImages)warnings.push(missingImages+' embedded image(s) exceeded W.NE storage limits or used unsupported formats. The original retains them.');
 return {document:{version:2,bookTitle:title,chapters:[{id:'docx-1',title:'Document',html:temp.innerHTML}],font:'Georgia',size:12,wne_structure:'single',...metadata},warnings:warnings.slice(0,15)};
}

function hexColor(value){
 if(/^#[a-f0-9]{6}$/i.test(value))return value.slice(1).toUpperCase();
 const rgb=/^rgb\((\d{1,3}), (\d{1,3}), (\d{1,3})\)$/.exec(value);
 return rgb?rgb.slice(1).map(n=>Math.min(255,Number(n)).toString(16).padStart(2,'0')).join('').toUpperCase():undefined;
}
function inlineRuns(node, initial={}, omitLists=false){
 const d=window.docx;
 const out=[];
 function visit(n,style=initial){
  if(n.nodeType===3){if(n.nodeValue)out.push(new d.TextRun({text:n.nodeValue,...style}));return}
  if(n.nodeType!==1)return;
  const tag=n.tagName.toLowerCase();
  if(omitLists&&['ul','ol'].includes(tag))return;
  if(tag==='img'){out.push(imageRun(n));return}
  if(tag==='br'){out.push(new d.TextRun({break:1}));return}
  const next={...style};
  if(['b','strong'].includes(tag))next.bold=true;
  if(['i','em'].includes(tag))next.italics=true;
  if(tag==='u')next.underline={};
  if(/^(span|font|b|strong|i|em|u|s|strike|a|p|div|h[1-6]|li|blockquote|td|th)$/.test(tag)){
   const font=window.WNEDocumentFormat.safeFont(n.style.fontFamily);
   if(window.WNEDocumentFormat.fonts.includes(font))next.font=font;
   const foreground=hexColor(n.style.color);
   const background=hexColor(n.style.backgroundColor);
   if(foreground)next.color=foreground;
   if(background)next.shading={fill:background,type:d.ShadingType.CLEAR};
   const selectedSize=n.getAttribute('data-wne-font-size')||'';
   if(window.WNEDocumentFormat.safeSize(selectedSize)){
    // Stored value is CSS px; Word TextRun.size uses half-points.
    next.size=Math.round(Number(selectedSize)*1.5);
   }
  }
  if(['s','del','strike'].includes(tag))next.strike=true;
  if(tag==='a'&&/^https?:\/\//i.test(n.getAttribute('href')||'')){
   const children=inlineRuns(n,{...next,color:next.color||'16658A',underline:{}});
   out.push(new d.ExternalHyperlink({link:n.getAttribute('href'),children}));return;
  }
  for(const child of n.childNodes)visit(child,next);
 }
 for(const child of node.childNodes)visit(child);
 return out.length?out:[new d.TextRun('')];
}
function imageRun(node){
 const src=node.getAttribute('src')||'';
 const m=/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/i.exec(src);
 if(!m)throw Error('Word copy needs embedded PNG/JPEG images. Convert this image before export; no incomplete Word file was downloaded.');
 const bin=atob(m[2]);if(bin.length>5*1024*1024)throw Error('Image too large for Word export.');
 const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
 let w=0,h=0;
 if(m[1].toLowerCase()==='png'&&bytes.length>=24&&view.getUint32(0)===0x89504e47){w=view.getUint32(16);h=view.getUint32(20)}
 else if(bytes[0]===255&&bytes[1]===216){
  for(let i=2;i+8<bytes.length;){
   if(bytes[i++]!==255)break;
   while(bytes[i]===255)i++;
   const marker=bytes[i++];if(marker===0xda||marker===0xd9||i+2>bytes.length)break;
   if(marker>=0xd0&&marker<=0xd7)continue;
   const count=view.getUint16(i);if(count<2||i+count>bytes.length)break;
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&count>=8){h=view.getUint16(i+3);w=view.getUint16(i+5);break}
   i+=count;
  }
 }
 if(!w||!h||w>100000||h>100000)throw Error('Could not verify the embedded image dimensions; no distorted Word copy was downloaded.');
 const percent=Number.parseFloat(node.closest('figure')?.getAttribute('width')||node.getAttribute('width'))||100;
 const relative=node.closest('figure')||node.getAttribute('width')?.includes('%')?Math.min(1,Math.max(.2,percent/100)):1;
 const imported=Number(node.getAttribute('data-wne-image-width'));
 const widthLimit=Number.isInteger(imported)&&imported>=1&&imported<=2000&&!node.closest('figure')?Math.min(700,imported):500*relative;
 const ratio=Math.min(Number.isInteger(imported)&&imported>0?widthLimit/w:1,widthLimit/w,650/h);
 return new window.docx.ImageRun({data:bytes,type:m[1].toLowerCase()==='jpeg'?'jpg':'png',
  transformation:{width:Math.max(1,Math.round(w*ratio)),height:Math.max(1,Math.round(h*ratio))}});
}
function paragraph(node,heading,list,level=0){
 const d=window.docx;
 const px=Number.parseFloat(node.style.marginBottom),line=Number.parseFloat(node.style.lineHeight);
 const indent=Number.parseFloat(node.style.marginInlineStart);
 const align={left:d.AlignmentType.LEFT,center:d.AlignmentType.CENTER,right:d.AlignmentType.RIGHT,justify:d.AlignmentType.JUSTIFIED};
 const inherited={};const f=window.WNEDocumentFormat.safeFont(node.style.fontFamily);if(f)inherited.font=f;const sz=window.WNEDocumentFormat.safeSize(node.getAttribute('data-wne-font-size'));if(sz)inherited.size=Math.round(sz*1.5);
 const opts={children:inlineRuns(node,inherited,Boolean(list)),alignment:align[node.style.textAlign],
  spacing:{after:Number.isFinite(px)?Math.round(px*15):120,line:Number.isFinite(line)?Math.round(line*240):undefined}};
 if(Number.isFinite(indent))opts.indent={left:Math.round(indent*15)};
 if(node.dataset.wneParagraphStyle==='Title')opts.heading=d.HeadingLevel.TITLE;else if(node.dataset.wneParagraphStyle==='Caption')opts.style='Caption';else if(heading)opts.heading=heading;
 if(list==='ul')opts.bullet={level};
 if(list==='ol')opts.numbering={reference:'wne-numbered-list',level};
 return new d.Paragraph(opts);
}
function tableBlock(node){
 const d=window.docx;
 const rows=[...node.querySelectorAll(':scope > tr, :scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr')];
 if(!rows.length)throw Error('Empty comparison table');
 if(rows.length>300)throw Error('Comparison table has too many rows for safe DOCX export');
 const grid=Array.from(rows,()=>[]);
 let cols=0;
 const positioned=rows.map((row,y)=>{
  let x=0;
  return Array.from(row.cells,cell=>{
   while(grid[y][x])x++;
   const position=x;
   for(let dy=0;dy<cell.rowSpan&&y+dy<rows.length;dy++)
    for(let dx=0;dx<cell.colSpan;dx++)grid[y+dy][x+dx]=cell;
   x+=cell.colSpan;cols=Math.max(cols,x);
   return {cell,position};
  });
 });
 if(cols<1||cols>16)throw Error('Tables support up to 16 columns in Word export');
 const pageWidth=9000;
 const comparison=cols===3&&node.closest('.dd-comparison-block');
 const weights=Array.from({length:cols},(_,i)=>{
  const cell=grid[0][i];
  return cell?.colSpan===1&&Number.parseFloat(cell.style.width)||100/cols;
 });
 const total=weights.reduce((a,b)=>a+b,0);
 const widths=comparison?[1800,3600,3600]:weights.map(n=>Math.round(pageWidth*n/total));
 const matrix=positioned.map((entries,rowIndex)=>{
  const result=entries.map(({cell,position})=>{
   const heading=cell.tagName==='TH';
   return new d.TableCell({
    children:[paragraph(cell)],
    columnSpan:cell.colSpan>1?cell.colSpan:undefined,
    rowSpan:cell.rowSpan>1?cell.rowSpan:undefined,
    width:{size:widths.slice(position,position+cell.colSpan).reduce((a,b)=>a+b,0),type:d.WidthType.DXA},
    verticalAlign:d.VerticalAlignTable.TOP,
    shading:heading?{fill:'E8EDF2'}:(comparison&&position===0?{fill:'F4F6F8'}:undefined)
   });
  });
  const px=Number.parseFloat(rows[rowIndex].style.height);
  return new d.TableRow({children:result,cantSplit:true,
   height:Number.isFinite(px)?{value:Math.round(px*15),rule:d.HeightRule.ATLEAST}:undefined,
   tableHeader:result.length>0&&entries.every(({cell})=>cell.tagName==='TH')?true:undefined});
 });
 return new d.Table({
  rows:matrix,
  width:{size:pageWidth,type:d.WidthType.DXA},
  columnWidths:widths,
  layout:d.TableLayoutType.FIXED,
  margins:{top:85,bottom:85,left:110,right:110},
  borders:{
   top:{style:d.BorderStyle.SINGLE,size:4,color:'A8B5BF'},
   bottom:{style:d.BorderStyle.SINGLE,size:4,color:'A8B5BF'},
   left:{style:d.BorderStyle.SINGLE,size:4,color:'A8B5BF'},
   right:{style:d.BorderStyle.SINGLE,size:4,color:'A8B5BF'},
   insideHorizontal:{style:d.BorderStyle.SINGLE,size:4,color:'C4CDD4'},
   insideVertical:{style:d.BorderStyle.SINGLE,size:4,color:'C4CDD4'}
  }
 });
}
function blocks(html){
 const root=window.WNEDocumentFormat.exportContent(html).content;
 const d=window.docx,items=[];
 function visit(node,depth=0){
  if(node.nodeType===3){if(node.textContent.trim())items.push(new d.Paragraph({text:node.textContent}));return}
  if(node.nodeType!==1)return;
  const tag=node.tagName.toLowerCase();
  if(node.hasAttribute('data-wne-toc')){
   items.push(new d.TableOfContents('Table of contents',{hyperlink:true,headingStyleRange:'1-6'}));return;
  }
  if(node.hasAttribute('data-wne-page-break')){
   items.push(new d.Paragraph({children:[new d.PageBreak()]}));return;
  }
  if(tag==='table'){items.push(tableBlock(node));return}
  if(tag==='img'){items.push(new d.Paragraph({children:[imageRun(node)]}));return;}
  if(['ul','ol'].includes(tag)){
   for(const child of node.children)if(child.tagName==='LI'){
    items.push(paragraph(child,undefined,tag,Math.min(depth,8)));
    for(const list of child.querySelectorAll(':scope > ul,:scope > ol'))visit(list,depth+1);
   }
   return;
  }
  if(/^(p|h[1-6]|blockquote)$/.test(tag)||(tag==='div'&&!node.querySelector('div,p,table,ul,ol,h1,h2,h3,h4,h5,h6,figure,hr'))){
   const heading=/^h[1-6]$/.test(tag)?d.HeadingLevel['HEADING_'+tag[1]]:undefined;
   items.push(paragraph(node,heading));return;
  }
  if(tag==='br'){items.push(new d.Paragraph(''));return}
  for(const child of node.childNodes)visit(child);
 }
 for(const node of root.childNodes)visit(node);
 return items;
}
async function exportFile(doc){
 const d=window.docx;
 if(!d?.Document||!d?.Packer||!d?.Table)throw Error('DOCX export library unavailable');
 if(!doc||!Array.isArray(doc.chapters))throw Error('Invalid research document');
 const contents=doc.wne_structure==='single'?[]:[new d.Paragraph({text:String(doc.bookTitle||'Research Document'),heading:d.HeadingLevel.TITLE})];
 for(const section of doc.chapters){
  if(doc.wne_structure!=='single')contents.push(new d.Paragraph({text:String(section.title||'Section'),heading:d.HeadingLevel.HEADING_2}));
  contents.push(...blocks(section.html));
 }
 const font=['Georgia','Arial','Times New Roman','Courier New','Calibri','Verdana','Tahoma','Trebuchet MS'].includes(doc.font)?doc.font:'Georgia';
 const size=Number.isInteger(doc.size)&&doc.size>=8&&doc.size<=72?Math.round(doc.size*1.5):18;
 const layout=window.WNEDocumentFormat.layout(doc.wne_layout),margin=Math.round(layout.margin*1440/25.4);
 const footerChildren=[];
 if(layout.footer)footerChildren.push(new d.Paragraph(layout.footer));
 if(layout.pageNumbers)footerChildren.push(new d.Paragraph({alignment:d.AlignmentType.RIGHT,children:[new d.TextRun({children:[d.PageNumber.CURRENT]})]}));
 const levels=Array.from({length:9},(_,level)=>({level,format:d.LevelFormat.DECIMAL,text:'%'+(level+1)+'.',alignment:d.AlignmentType.START,style:{paragraph:{indent:{left:480+level*240,hanging:240}}}}));
 const word=new d.Document({
  features:{updateFields:true},styles:{default:{document:{run:{font,size}}},paragraphStyles:[{id:'Caption',name:'Caption',basedOn:'Normal',next:'Normal',run:{italics:true,size:18},paragraph:{spacing:{after:90}}}]},
  numbering:{config:[{reference:'wne-numbered-list',levels}]},
  sections:[{children:contents,properties:{page:{
   size:{width:layout.paper==='Letter'?12240:11906,height:layout.paper==='Letter'?15840:16838,orientation:layout.orientation==='landscape'?d.PageOrientation.LANDSCAPE:d.PageOrientation.PORTRAIT},
   margin:{top:Math.round(layout.marginTop*1440/25.4),right:Math.round(layout.marginRight*1440/25.4),bottom:Math.round(layout.marginBottom*1440/25.4),left:Math.round(layout.marginLeft*1440/25.4),header:Math.round(margin/2),footer:Math.round(margin/2)}
  }},
  headers:layout.header?{default:new d.Header({children:[new d.Paragraph(layout.header)]})}:undefined,
  footers:footerChildren.length?{default:new d.Footer({children:footerChildren})}:undefined}]
 });
 return await d.Packer.toBlob(word);
}
return {importFile,exportFile};
})();
