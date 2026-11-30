'use strict';
// Only a small document grammar crosses the network. Never render member HTML.
(function(root){
 const prefix='DD-ARTICLE-V1\n', tags=new Set('div p h1 h2 h3 h4 h5 h6 strong b em i u s del blockquote ul ol li table thead tbody tfoot tr th td br hr pre code sub sup'.split(' '));
 const limit=120000, bytes=s=>new TextEncoder().encode(s).length;
 const controls=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
 function validate(nodes){
  let count=0, meaningful=false;
  function visit(n,d){
   if(++count>5000||d>20)throw Error('Article structure is too complex');
   if(typeof n==='string'){
    if(controls.test(n))throw Error('Unsupported control character');
    if(n.trim())meaningful=true;
    return;
   }
   if(!n||typeof n!=='object'||Array.isArray(n)||Object.keys(n).length!==2||!tags.has(n.tag)||!Array.isArray(n.children))throw Error('Unsupported article content');
   if(['br','hr'].includes(n.tag)&&n.children.length)throw Error('Invalid empty element');
   n.children.forEach(c=>visit(c,d+1));
  }
  if(!Array.isArray(nodes)||!nodes.length)throw Error('No article content selected');
  nodes.forEach(n=>visit(n,1));
  if(!meaningful)throw Error('Article has no text');
  return nodes;
 }
 function encode(nodes){
  const body=prefix+JSON.stringify(validate(nodes));
  if(body.length>limit||bytes(body)>180000)throw Error('Article is too large');
  return body;
 }
 function decode(body){
  if(typeof body!=='string'||!body.startsWith(prefix))return null;
  if(body.length>limit||bytes(body)>180000)throw Error('Article is too large');
  return validate(JSON.parse(body.slice(prefix.length)));
 }
 function fromHTML(html,doc=document){
  if(typeof html!=='string'||html.length>1000000)throw Error('Section too large');
  const t=doc.createElement('template');t.innerHTML=html; // inert; no live DOM insertion
  let omitted=0, seen=0;
  function convert(n,d){
   if(++seen>10000||d>30)throw Error('Section is too complex');
   if(n.nodeType===3)return [n.textContent];
   if(n.nodeType!==1)return [];
   const tag=n.localName.toLowerCase();
   if(n.namespaceURI!=='http://www.w3.org/1999/xhtml'||n.hidden||n.getAttribute('aria-hidden')==='true'||n.getAttribute('type')==='hidden'||/display\s*:\s*none|visibility\s*:\s*hidden/i.test(n.getAttribute('style')||'')||
      ['script','style','template','iframe','object','embed','img','video','audio','picture','source','form','input','button','select','textarea','canvas','noscript','link','meta'].includes(tag)){omitted++;return [];}
   const children=Array.from(n.childNodes).flatMap(c=>convert(c,d+1));
   if(!tags.has(tag)){omitted++;return children;} // hyperlinks converted to text, add explicit sources in references
   if(n.attributes.length)omitted++;
   return [{tag,children}];
  }
  return {nodes:Array.from(t.content.childNodes).flatMap(n=>convert(n,1)),omitted};
 }
 function render(container,body){
  const nodes=decode(body);
  if(!nodes){container.textContent=String(body||'');return;}
  const doc=container.ownerDocument,fragment=doc.createDocumentFragment();
  function append(parent,n){
   if(typeof n==='string'){parent.append(doc.createTextNode(n));return;}
   const e=doc.createElement(n.tag);n.children.forEach(c=>append(e,c));parent.append(e);
  }
  nodes.forEach(n=>append(fragment,n));container.replaceChildren(fragment);
  container.classList.add('dd-cr-rich');
 }
 function referenceURL(raw){
  if(typeof raw!=='string'||raw.length>2048||!/^[\x21-\x7e]+$/.test(raw)||raw.includes('\\'))return null;
  try{
   const u=new URL(raw);
   if(u.protocol!=='https:'||u.username||u.password||u.port||!/^([a-z0-9-]+\.)+[a-z]{2,63}$/i.test(u.hostname)||/\.(local|internal|localhost|test|invalid|onion)$/i.test(u.hostname))return null;
   return u.href;
  }catch{return null}
 }
 function renderReferences(container,text){
  const doc=container.ownerDocument;
  const list=doc.createElement('ul');
  for(const line of String(text||'').split('\n').filter(Boolean)){
   const li=doc.createElement('li'),split=line.lastIndexOf(' | '),url=split>0?referenceURL(line.slice(split+3)):null;
   if(url){const link=doc.createElement('a');link.href=url;link.rel='noopener noreferrer nofollow ugc';link.target='_blank';link.textContent=line.slice(0,split);li.append(link);}
   else li.textContent=line;
   list.append(li);
  }
  container.replaceChildren(list);
 }
 const api=Object.freeze({encode,decode,fromHTML,render,referenceURL,renderReferences,prefix});
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.DDCommunityArticle=api;
})(typeof window==='undefined'?null:window);
