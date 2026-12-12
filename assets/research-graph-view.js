/* Evidence DNA snapshot viewer; SVG for screen, canvas export for local W.NE insertion. */
(()=>{'use strict';
 const S=window.DDResearchSnapshots;
 if(!S)return;
 const el=(tag,label,cls)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;return n};
 const button=(label,fn)=>{const n=el('button',label,'outline');n.type='button';n.onclick=fn;return n};
 const colors={person:'#47364e',case:'#204d69',claim:'#344353',document:'#164b50',organisation:'#51442b'};
 const labels={person:'People',case:'Case dossiers',claim:'Claims / hypotheses',document:'Cited source pages',organisation:'Organisations'};
 const positions=g=>{
  const groups=Object.keys(labels).map(type=>g.nodes.filter(n=>n.type===type));
  const max=Math.max(1,...groups.map(a=>a.length)),height=86+max*68;
  let map=new Map;groups.forEach((rows,x)=>rows.forEach((n,y)=>map.set(n.id,{x:18+x*280,y:50+y*68,w:262,h:54})));
  for(const n of g.nodes){if(Number.isFinite(n.x)&&Number.isFinite(n.y)){const p=map.get(n.id);p.x=8+n.x*(1420-p.w-16);p.y=46+n.y*(height-p.h-54)}}return {map,height,width:1420};
 };
 const wrapLabel=(s,n=30)=>s.length>n?s.slice(0,n-1)+'…':s;
 function draw(g,{move}={}){
  const {map,width,height}=positions(g),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  const node=(tag,attrs,parent=svg)=>{const e=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));parent.append(e);return e};
  svg.setAttribute('viewBox','0 0 '+width+' '+height);svg.setAttribute('role','img');svg.setAttribute('aria-label','Source relationship graph. Full node and citation list follows.');svg.style.display='block';
  node('rect',{width,height,fill:'#10212e'});
  Object.values(labels).forEach((s,i)=>node('text',{x:18+i*280,y:28,fill:'#e8cb91','font-size':16,'font-weight':700}).textContent=s);
  const edgePaths=[];function edgePath(e){const a=map.get(e.from),b=map.get(e.to),x1=a.x+a.w/2,x2=b.x+b.w/2,y1=a.y+27,y2=b.y+27,c=(x1+x2)/2;return `M ${x1} ${y1} C ${c} ${y1} ${c} ${y2} ${x2} ${y2}`}function updateEdges(){for(const [e,p] of edgePaths)p.setAttribute("d",edgePath(e))}
  for(const e of g.edges){
   const a=map.get(e.from),b=map.get(e.to);if(!a||!b)continue;
   const same=a.x===b.x,x1=a.x+a.w,x2=same?b.x+b.w:b.x,y1=a.y+27,y2=b.y+27,c=same?Math.min(width-5,x1+25):(x1+x2)/2;
   const attrs={d:`M ${x1} ${y1} C ${c} ${y1} ${c} ${y2} ${x2} ${y2}`,fill:'none',stroke:e.reviewStatus==='reviewed'?'#9bddc3':'#b49b6b','stroke-width':2};
   if(e.reviewStatus!=='reviewed')attrs['stroke-dasharray']='5 5';edgePaths.push([e,node('path',attrs)]);
  }
  for(const n of g.nodes){const p=map.get(n.id),group=node('g',{'data-graph-node':n.id});node('rect',{x:p.x,y:p.y,width:p.w,height:p.h,rx:8,fill:colors[n.type],stroke:'#8197a6'},group);
   node('text',{x:p.x+9,y:p.y+22,fill:'#fff','font-size':13},group).textContent=wrapLabel(n.label,34);
   node('text',{x:p.x+9,y:p.y+40,fill:'#f0d9a3','font-size':11},group).textContent=wrapLabel(n.reviewStatus,32);
   node('title',{},group).textContent=n.label;
   if(move){group.style.cursor='grab';group.style.touchAction='none';group.setAttribute('tabindex','0');group.setAttribute('role','button');group.setAttribute('aria-label','Move '+n.label+' with arrow keys or drag');let drag=null;const original={x:p.x,y:p.y};function set(x,y){p.x=Math.max(8,Math.min(width-p.w-8,x));p.y=Math.max(46,Math.min(height-p.h-8,y));group.setAttribute('transform','translate('+(p.x-original.x)+' '+(p.y-original.y)+')');updateEdges();const nx=(p.x-8)/(width-p.w-16),ny=(p.y-46)/Math.max(1,height-p.h-54);n.x=nx;n.y=ny;move(n.id,nx,ny)}const point=e=>{const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(svg.getScreenCTM().inverse())};group.addEventListener('pointerdown',e=>{if(e.button!==0)return;const a=point(e);drag={id:e.pointerId,x:a.x-p.x,y:a.y-p.y};group.setPointerCapture(e.pointerId);e.preventDefault()});group.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const a=point(e);set(a.x-drag.x,a.y-drag.y)});for(const event of ['pointerup','pointercancel','lostpointercapture'])group.addEventListener(event,()=>drag=null);group.addEventListener('keydown',e=>{const delta={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,-15],ArrowDown:[0,15]}[e.key];if(!delta)return;e.preventDefault();set(p.x+delta[0],p.y+delta[1])})}

  }
  return {svg,width,height};
 }
 function png(g){
  const result=draw(g);return new Promise((resolve,reject)=>{
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(result.svg)],{type:'image/svg+xml;charset=utf-8'})),img=new Image;
   img.onload=()=>{try{const canvas=document.createElement('canvas');const scale=Math.min(1,1800/Math.max(result.width,result.height));canvas.width=result.width*scale;canvas.height=result.height*scale;const c=canvas.getContext('2d');c.fillStyle='#10212e';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(img,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/png');if(data.length>440000)data=canvas.toDataURL('image/jpeg',.8);if(data.length>440000)throw Error('Graph image is too large; use the readable relationships option.');resolve(data);
   }catch(e){reject(e)}finally{URL.revokeObjectURL(url)}};
   img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Graph image could not be generated'))};img.src=url;
  });
 }
 function link(url,label){const a=el('a',label||url);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
 function open(raw,{save,choose,move}={}){
  const g=S.graph(raw);if(!g)return null;
  const dlg=el('dialog',null,'dd-research-graph-dialog');dlg.setAttribute('aria-label','Evidence DNA graph');
  const header=el('div',null,'dd-graph-toolbar');header.append(el('h2',g.label+' · Evidence DNA'));
  const close=button('Close',()=>dlg.close());header.append(close);
  const hint=el('p',(move?'Drag nodes or focus a node and use the arrow keys. Close and save your private graph to retain the layout. ':'')+S.CAUTION+' Solid lines: checked reference in saved source data. Dashed: draft/context. Verified cross-case connections: 0.');
  const count=el('p',g.nodes.length+' nodes · '+g.edges.length+' relationships'+(g.savedAt?' · Snapshot '+g.savedAt.slice(0,10):'')+(g.truncated?' · Source graph bounded':''));
  const toolbar=el('div',null,'dd-graph-toolbar'),viewport=el('div',null,'dd-graph-viewport');
  const views=el('div',null,'dd-graph-toolbar'),graphBtn=button('Graph view',()=>selectView(true)),listBtn=button('Readable list',()=>selectView(false));
  views.setAttribute('role','group');views.setAttribute('aria-label','Evidence DNA display');views.append(graphBtn,listBtn);
  viewport.tabIndex=0;viewport.setAttribute('aria-label','Scrollable graph canvas; use scroll or swipe to pan');
  const {svg,width}=draw(g,{move});let zoom=.85;
  function setZoom(v){zoom=Math.max(.25,Math.min(2,v));svg.style.width=Math.round(width*zoom)+'px';svg.style.maxWidth='none';level.textContent=Math.round(zoom*100)+'%'}
  const level=el('span','85%');level.setAttribute('aria-live','polite');
  toolbar.append(button('Zoom out',()=>setZoom(zoom-.2)),level,button('Zoom in',()=>setZoom(zoom+.2)),button('Fit width',()=>setZoom(viewport.clientWidth/width)));
  if(save)toolbar.append(button('Save to Board',()=>save(g,dlg)));
  if(choose)toolbar.append(button('Select this graph',()=>choose(g,dlg)));
  viewport.append(svg);setZoom(zoom);
  const select=el('select');select.append(new Option('All nodes',''));g.nodes.forEach(n=>select.add(new Option(n.type+': '+n.label,n.id)));select.setAttribute('aria-label','Inspect relationships for a node');
  const detail=el('div'),list=el('ol',null,'dd-graph-relationships');
  function render(){
   detail.replaceChildren();list.replaceChildren();const n=g.nodes.find(n=>n.id===select.value);
   if(n){detail.append(el('strong',n.label),el('p',n.type+' · '+n.reviewStatus));if(n.url)detail.append(link(n.url,'Open cited page ↗'))}
   const rows=g.edges.filter(e=>!n||e.from===n.id||e.to===n.id);
   rows.forEach(e=>{const li=el('li');const from=g.nodes.find(n=>n.id===e.from),to=g.nodes.find(n=>n.id===e.to);
    li.append(el('strong',from.label),document.createTextNode(' · '+S.labelRelation(e.relation)+' · '),el('strong',to.label),el('p',e.reviewStatus+(e.roleLabel?' · '+e.roleLabel:'')));
    if(e.evidence){li.append(link(e.evidence.url,'Inspect source ↗'),el('p',e.evidence.locator+(e.evidence.context?' · '+e.evidence.context:'')))}list.append(li)
   });
   if(!rows.length)list.append(el('li','No listed relationships for this node.'));
  }
  select.onchange=render;render();
  const relationships=el('section');relationships.setAttribute('aria-label','Readable citation relationships');relationships.append(el('h3','Node details and readable citation relationships'),select,detail,list);
  function selectView(graph){
   graphBtn.setAttribute('aria-pressed',String(graph));listBtn.setAttribute('aria-pressed',String(!graph));
   viewport.hidden=!graph;toolbar.querySelectorAll('button,span').forEach(n=>{if(/^(?:Zoom|Fit width|\d+%)/.test(n.textContent))n.hidden=!graph});
  }
  dlg.append(header,hint,count,views,toolbar,viewport,relationships);document.body.append(dlg);
  selectView(!!move||!matchMedia('(max-width:600px)').matches);
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();close.focus();return dlg;
 }
 window.DDResearchGraphView=Object.freeze({open,png});
})();
