/* Shared, allowlisted document formatting for storage and private exports. */
window.WNEDocumentFormat = (() => {
 'use strict';
 const fonts = ['Georgia', 'Arial', 'Times New Roman', 'Courier New', 'Calibri', 'Verdana', 'Tahoma', 'Trebuchet MS'];
 const sizes = [10, 11, 12, 13, 14, 14.6667, 15, 16, 18, 18.6667, 20, 22, 24, 28, 32, 36, 48, 64];
 const safeFont=value=>{const first=String(value||'').split(',')[0].replace(/["']/g,'').trim();return fonts.find(f=>f.toLowerCase()===first.toLowerCase())||''};
 const safeSize=value=>{const match=/^(\d+(?:\.\d+)?)(px|pt)?$/i.exec(String(value||'').trim());if(!match)return 0;const n=Number(match[1])*(match[2]?.toLowerCase()==='pt'?4/3:1);return sizes.find(s=>Math.abs(s-n)<.012)||0};
 const block = /^(P|DIV|H[1-6]|LI|BLOCKQUOTE|TD|TH)$/;
 const attribute = (name, value) => ' ' + name + '="' + String(value).replace(/[&"<>]/g, c => ({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[c])) + '"';
 const color = value => /^(#[0-9a-f]{6}|rgb\(\d{1,3}, \d{1,3}, \d{1,3}\))$/i.test(value) ? value : '';
 const numeric = (value, unit, min, max) => {
  const number = Number(value.slice(0, unit ? -unit.length : undefined));
  return value && value.endsWith(unit) && Number.isFinite(number) && number >= min && number <= max ? number + unit : '';
 };
 function attributes(el,{paste=false}={}) {
  const tag = el.tagName, style = el.style, safe = {};
  let out = '';
  if (block.test(tag)) {
   const align = style.textAlign || el.getAttribute('align');
   if (['left','center','right','justify'].includes(align)) safe['text-align'] = align;
   safe['margin-inline-start'] = numeric(style.marginInlineStart || style.marginLeft, 'px', 0, 192);
   safe['margin-bottom'] = numeric(style.marginBottom, 'px', 0, 48);
   safe['line-height'] = numeric(style.lineHeight, '', 1, 3);
  }
  if (block.test(tag)||/^(SPAN|FONT|B|STRONG|I|EM|U|S|STRIKE|A)$/.test(tag)) {
   const font = safeFont(style.fontFamily || el.getAttribute('face'));
   if (font) safe['font-family'] = font;
   safe.color = color(style.color || el.getAttribute('color') || '');
   safe['background-color'] = color(style.backgroundColor);
   const size = safeSize(el.getAttribute('data-wne-font-size')) || safeSize(style.fontSize);
   if (size) {out += attribute('data-wne-font-size',size);if(paste)safe['font-size']=size+'px'}
  }
  if (/^(P|H1|H2|H3)$/.test(tag)&&['Title','Caption'].includes(el.getAttribute('data-wne-paragraph-style')))out+=attribute('data-wne-paragraph-style',el.getAttribute('data-wne-paragraph-style'));
  if (!paste) {
   const tl=el.getAttribute('data-wne-research-timeline');
   if(tag==='DIV'&&['table','chronology'].includes(tl))out+=attribute('data-wne-research-timeline',tl);
   if(['TR','LI'].includes(tag)&&el.getAttribute('data-wne-timeline-row')==='true')out+=' data-wne-timeline-row="true"';
   const field=el.getAttribute('data-wne-timeline-field');
   if(['H2','P','STRONG','TD','SPAN'].includes(tag)&&['title','date','event','note','case','recorded','event-id','source','source-url','source-publisher','source-locator','source-date'].includes(field))out+=attribute('data-wne-timeline-field',field);
  }
  if (tag === 'TABLE' && el.hasAttribute('data-wne-table')) out += ' data-wne-table="ordinary"';
  if (['TD','TH'].includes(tag)) {
   for (const name of ['colspan','rowspan']) {
    const value = Number(el.getAttribute(name));
    if (Number.isInteger(value) && value >= 2 && value <= 20) out += attribute(name, value);
   }
   safe.width = numeric(style.width, '%', 5, 100);
  }
  if (tag === 'TR') safe.height = numeric(style.height, 'px', 20, 240);
  if (tag === 'HR' && el.hasAttribute('data-wne-page-break')) out += ' data-wne-page-break="true"';
  if (tag === 'DIV' && el.hasAttribute('data-wne-toc')) out += ' data-wne-toc="true"';
  if (tag === 'SPAN') {
   const comment = el.getAttribute('data-wne-comment');
   const change = el.getAttribute('data-wne-change');
   if (comment && /^[a-z0-9-]{1,60}$/i.test(comment)) out += attribute('data-wne-comment', comment);
   if (change && /^[a-z0-9-]{1,60}:(insert|delete)$/i.test(change)) out += attribute('data-wne-change', change);
  }
  const styles = Object.entries(safe).filter(([, value]) => value).map(([key,value]) => key + ':' + value).join(';');
  return out + (styles ? attribute('style', styles) : '');
 }
 function layout(value = {}) {
  const margin = Number(value?.margin);
  const base=[12,18,25,32].includes(margin)?margin:18;
  const edges={};for(const edge of ['Top','Right','Bottom','Left']){const n=Number(value?.['margin'+edge]);edges['margin'+edge]=Number.isFinite(n)&&n>=5&&n<=55?Math.round(n*100)/100:base}
  return {
   paper:value?.paper==='Letter'?'Letter':'A4',
   orientation: value?.orientation === 'landscape' ? 'landscape' : 'portrait',
   margin:base,...edges,
   header: typeof value?.header === 'string' ? value.header.slice(0,160) : '',
   footer: typeof value?.footer === 'string' ? value.footer.slice(0,160) : '',
   pageNumbers: value?.pageNumbers === true,
   brandedPrint: value?.brandedPrint === true,
   filename: typeof value?.filename === 'string' ? value.filename.slice(0,120) : ''
  };
 }
 function comments(value) {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value).filter(([id,text]) => /^[a-z0-9-]{1,60}$/i.test(id) && typeof text === 'string').slice(0,500).map(([id,text]) => [id,text.slice(0,1500)]));
 }
 function exportName(doc) {
  return (layout(doc.wne_layout).filename || doc.bookTitle || 'WNE-Research-Report')
   .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\.(docx|pdf)$/i, '').trim().slice(0,120) || 'WNE-Research-Report';
 }
 function finalCopy(root, original=false) {
  for (const rejected of root.querySelectorAll(original?'[data-wne-change$=":insert"]':'[data-wne-change$=":delete"]')) rejected.remove();
  for (const marker of root.querySelectorAll('[data-wne-comment],[data-wne-change]')) {
   marker.removeAttribute('data-wne-comment');
   marker.removeAttribute('data-wne-change');
  }
  return root;
 }
 function exportContent(html, original=false) {
  const root=document.createElement('template');
  root.innerHTML=window.DOMPurify.sanitize(html||'',{
   ALLOWED_TAGS:'p br b strong i em u s strike blockquote h1 h2 h3 h4 h5 h6 ul ol li table thead tbody tfoot tr td th a div span hr img figure figcaption'.split(' '),
   ALLOWED_ATTR:'href colspan rowspan src alt width height data-wne-font-size data-wne-image-width data-wne-paragraph-style class style align'.split(' ')
  });
  finalCopy(root.content,original);
  for(const node of root.content.querySelectorAll('*')){
   const clean=document.createElement('template');
   clean.innerHTML='<span'+attributes(node)+'></span>';
   const validated=clean.content.firstElementChild;
   for(const name of ['style','data-wne-font-size','data-wne-paragraph-style','data-wne-table','data-wne-toc','data-wne-page-break','rowspan','colspan']){
    if(validated.hasAttribute(name))node.setAttribute(name,validated.getAttribute(name));
    else node.removeAttribute(name);
   }
   if(node.getAttribute('class')!=='dd-comparison-block')node.removeAttribute('class');
   if(node.tagName==='A'&&!/^https:\/\//i.test(node.getAttribute('href')||''))node.removeAttribute('href');
   if(node.tagName==='IMG'&&!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(node.getAttribute('src')||''))node.remove();
   if(node.tagName==='IMG'){const px=Number(node.getAttribute('data-wne-image-width'));if(Number.isInteger(px)&&px>=1&&px<=2000){node.setAttribute('width',String(px));node.style.width=px+'px';node.style.maxWidth='100%';node.style.height='auto'}else node.removeAttribute('data-wne-image-width')}
   if(node.tagName==='FIGURE'){
    const width=Math.min(100,Math.max(20,Number.parseFloat(node.getAttribute('width'))||100));
    node.style.width=width+'%';
   }
  }
  return root;
 }
 return {attributes, layout, comments, color, fonts, sizes, safeFont, safeSize, exportName, finalCopy, exportContent};
})();
