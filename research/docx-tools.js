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
function rtfText(raw){
 if(!/^\{\\rtf[1-9]/i.test(raw)||/\\bin\d/i.test(raw))throw Error('This RTF uses an unsupported binary or document format.');
 const skipped=new Set('fonttbl colortbl stylesheet info pict object header headerf headerl headerr footer footerf footerl footerr footnote annotation fldinst listtable listoverridetable generator filetbl xmlnstbl datastore themedata'.split(' '));
 const states=[{skip:false,uc:1}];
 let text='',fallback=0,i=0;
 const decode=new TextDecoder('windows-1252');
 const emit=value=>{if(fallback){fallback--;return}if(!states.at(-1).skip)text+=value};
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
  if(name==='uc'&&parameter>=0&&parameter<=10){current.uc=parameter;continue}
  if(name==='u'&&Number.isInteger(parameter)){fallback=0;emit(String.fromCharCode(parameter&0xffff));fallback=current.uc;continue}
  const characters={par:'\n',line:'\n',tab:'\t',emdash:'—',endash:'–',lquote:'‘',rquote:'’',ldblquote:'“',rdblquote:'”',bullet:'•'};
  if(characters[name])emit(characters[name]);
 }
 if(states.length!==1)throw Error('Unbalanced RTF groups.');
 return text.trimEnd();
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
async function importFile(file){
 const ext=file.name.split('.').pop().toLowerCase();
 if(!['docx','txt','rtf','odt'].includes(ext)||file.size>14*1024*1024)throw Error('Choose a DOCX, TXT, RTF or ODT smaller than 14 MB.');
 if(ext!=='docx'){
  let html;
  if(ext==='odt')html=await odtHtml(file);
  else{
   const raw=ext==='rtf'?new TextDecoder('windows-1252').decode(await file.arrayBuffer()):await file.text();
   if(raw.includes('\0'))throw Error('Choose a text file saved as UTF-8.');
   html=textParagraphs(ext==='rtf'?rtfText(raw):raw.replace(/^\uFEFF/,''));
  }
  if(html.length>8*1024*1024)throw Error('Imported text is too large.');
  return {document:{version:2,bookTitle:file.name.replace(/\.[^.]+$/,'').slice(0,180),chapters:[{id:'import-1',title:'Document',html}],font:'Georgia',size:12,wne_structure:'single'},
   warnings:ext==='txt'?[]:[ext.toUpperCase()+' imports basic content. Review layout, advanced styles and attachments in the original.']};
 }
 const result=await convertWord(file);
 const sanitised=window.DOMPurify.sanitize(result.value,{ALLOWED_TAGS:['p','br','b','strong','i','em','u','s','strike','h1','h2','h3','h4','h5','h6','ul','ol','li','table','tbody','thead','tr','td','th','a','blockquote','div','span','figure','figcaption','img'],ALLOWED_ATTR:['href','colspan','rowspan','title','src','alt','width','height','data-wne-font-size']});
 const temp=document.createElement('div');temp.innerHTML=sanitised;
 const title=file.name.replace(/\.docx$/i,'').slice(0,180);
 for(const table of temp.querySelectorAll('table'))table.dataset.wneTable='ordinary';
 return {document:{version:2,bookTitle:title,chapters:[{id:'docx-1',title:'Document',html:temp.innerHTML}],font:'Georgia',size:12,wne_structure:'single'},warnings:['Review imported document layout and advanced Word formatting.',...result.messages.map(x=>x.message)].slice(0,15)};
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
  if(tag==='span'){
   const font=(n.style.fontFamily||'').replace(/["']/g,'');
   if(window.WNEDocumentFormat.fonts.includes(font))next.font=font;
   const foreground=hexColor(n.style.color);
   const background=hexColor(n.style.backgroundColor);
   if(foreground)next.color=foreground;
   if(background)next.shading={fill:background,type:d.ShadingType.CLEAR};
   const selectedSize=n.getAttribute('data-wne-font-size')||'';
   if(/^(10|11|12|13|14|15|16|18|20|22|24)$/.test(selectedSize)){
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
 const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 const width=Math.max(1,Number(node.getAttribute('width'))||360),height=Math.max(1,Number(node.getAttribute('height'))||240);
 const ratio=Math.min(1,500/width,650/height);
 return new window.docx.ImageRun({data:bytes,type:m[1].toLowerCase()==='jpeg'?'jpg':'png',
  transformation:{width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio))}});
}
function paragraph(node,heading,list,level=0){
 const d=window.docx;
 const px=Number.parseFloat(node.style.marginBottom),line=Number.parseFloat(node.style.lineHeight);
 const indent=Number.parseFloat(node.style.marginInlineStart);
 const align={left:d.AlignmentType.LEFT,center:d.AlignmentType.CENTER,right:d.AlignmentType.RIGHT,justify:d.AlignmentType.JUSTIFIED};
 const opts={children:inlineRuns(node,{},Boolean(list)),alignment:align[node.style.textAlign],
  spacing:{after:Number.isFinite(px)?Math.round(px*15):120,line:Number.isFinite(line)?Math.round(line*240):undefined}};
 if(Number.isFinite(indent))opts.indent={left:Math.round(indent*15)};
 if(heading)opts.heading=heading;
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
  if(tag==='img'){
   const src=node.getAttribute('src')||'';
   const m=/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/i.exec(src);
   if(!m)throw Error('This image cannot be exported: only embedded PNG/JPEG data images are supported.');
   const bin=atob(m[2]);if(bin.length>5*1024*1024)throw Error('Image too large for Word export.');
   const bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
   const naturalWidth=Number(node.getAttribute('width'))||360,naturalHeight=Number(node.getAttribute('height'))||240;
   const ratio=Math.min(1,500/Math.max(1,naturalWidth),650/Math.max(1,naturalHeight));
   items.push(new d.Paragraph({children:[new d.ImageRun({data:bytes,type:m[1].toLowerCase()==='jpeg'?'jpg':'png',transformation:{width:Math.max(1,Math.round(naturalWidth*ratio)),height:Math.max(1,Math.round(naturalHeight*ratio))}})]}));return;
  }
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
 const contents=[new d.Paragraph({text:String(doc.bookTitle||'Research Document'),heading:d.HeadingLevel.TITLE})];
 for(const section of doc.chapters){
  if(doc.wne_structure!=='single')contents.push(new d.Paragraph({text:String(section.title||'Section'),heading:d.HeadingLevel.HEADING_2}));
  contents.push(...blocks(section.html));
 }
 const font=['Georgia','Arial','Times New Roman','Courier New'].includes(doc.font)?doc.font:'Georgia';
 const size=Number.isInteger(doc.size)&&doc.size>=8&&doc.size<=72?Math.round(doc.size*1.5):18;
 const layout=window.WNEDocumentFormat.layout(doc.wne_layout),margin=Math.round(layout.margin*1440/25.4);
 const footerChildren=[];
 if(layout.footer)footerChildren.push(new d.Paragraph(layout.footer));
 if(layout.pageNumbers)footerChildren.push(new d.Paragraph({alignment:d.AlignmentType.RIGHT,children:[new d.TextRun({children:[d.PageNumber.CURRENT]})]}));
 const levels=Array.from({length:9},(_,level)=>({level,format:d.LevelFormat.DECIMAL,text:'%'+(level+1)+'.',alignment:d.AlignmentType.START,style:{paragraph:{indent:{left:480+level*240,hanging:240}}}}));
 const word=new d.Document({
  features:{updateFields:true},styles:{default:{document:{run:{font,size}}}},
  numbering:{config:[{reference:'wne-numbered-list',levels}]},
  sections:[{children:contents,properties:{page:{
   size:{width:layout.paper==='Letter'?12240:11906,height:layout.paper==='Letter'?15840:16838,orientation:layout.orientation==='landscape'?d.PageOrientation.LANDSCAPE:d.PageOrientation.PORTRAIT},
   margin:{top:margin,right:margin,bottom:margin,left:margin,header:Math.round(margin/2),footer:Math.round(margin/2)}
  }},
  headers:layout.header?{default:new d.Header({children:[new d.Paragraph(layout.header)]})}:undefined,
  footers:footerChildren.length?{default:new d.Footer({children:footerChildren})}:undefined}]
 });
 return await d.Packer.toBlob(word);
}
return {importFile,exportFile};
})();
