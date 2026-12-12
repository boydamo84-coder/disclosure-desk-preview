/* Private W.NE Timeline/Evidence DNA composer. Uses the existing versioned
 * insertion/undo/save pipeline; public sources never alter the archive. */
(()=>{'use strict';
 const S=window.DDResearchSnapshots,V=window.DDResearchGraphView,editor=document.getElementById('editor'),tools=window.WNEWordTools;
 if(!S||!V||!editor||!tools)return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 const label=(title,field)=>{const l=el('label',title);field.setAttribute('aria-label',title);l.append(field);return l};
 const input=(value='',max=500)=>{const n=el('input');n.value=value;n.maxLength=max;return n};
 const textarea=value=>{const n=el('textarea');n.value=value||'';n.maxLength=2000;n.rows=2;return n};
 const link=(url,title)=>{const n=el('a',title||url);n.href=url;return n};
 const field=(tag,type,value)=>{const n=el(tag,value);n.dataset.wneTimelineField=type;return n};
 let dialog=null,serial=0;
 const owner=async()=>{const id=await window.WNECloudIntegration?.verifiedOwner?.();if(!/^[0-9a-f-]{36}$/i.test(id||''))throw Error('Sign in to your private Research Edition first.');return id};
 const ensure=async(ctx)=>{if(ctx.serial!==serial||!ctx.dlg.open)throw Error('This research dialog was closed.');if(await owner()!==ctx.owner||ctx.serial!==serial||!ctx.dlg.open)throw Error('Account or document changed. Open the research tool again.');};
 const readJson=async url=>{const r=await fetch(url,{cache:'default'});const data=await r.json();if(!r.ok)throw Error(data?.error||'Source unavailable ('+r.status+')');return data};
 function sourceLine(s){const p=field('p','source');p.append(link(s.url,s.title));if(!s.url.startsWith('https:'))p.append(document.createTextNode(' ('),field('span','source-url',s.url),document.createTextNode(')'));
  for(const [key,value] of [['source-publisher',s.publisher],['source-locator',s.locator],['source-date',s.date]])if(value)p.append(document.createTextNode(' · '),field('span',key,value));
  return p
 }
 function graphicOverview(title,rows){
  const shown=rows.slice(0,12),canvas=el('canvas');canvas.width=1000;canvas.height=130+Math.ceil(shown.length/3)*280;
  const ctx=canvas.getContext('2d');if(!ctx)return null;const thumbnails=[];
  const colors={'Official record':'#e4c58b','Witness testimony':'#80c6d8','Scientific analysis':'#92cbb1','News reporting':'#c4b3ea','Disputed claim':'#efa799','Researcher hypothesis':'#c8b4ed'},palette=row=>colors[row.evidenceType]||'#adc2d0';
  ctx.fillStyle='#09111a';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font='bold 19px system-ui';ctx.fillStyle='#e4c58b';ctx.fillText('UAP DISCLOSURE DESK / GRAPHIC TIMELINE',30,34);
  ctx.font='bold 23px system-ui';ctx.fillStyle='#eef0f1';ctx.fillText(title.slice(0,72),30,69,940);
  ctx.font='15px system-ui';ctx.fillStyle='#b4c2ce';ctx.fillText(shown.length+' of '+rows.length+' events · complete editable chronology and sources below',30,103);
  for(let offset=0;offset<shown.length;offset+=3){
   const spine=130+Math.floor(offset/3)*280+128;ctx.strokeStyle='#d9c18e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(30,spine);ctx.lineTo(970,spine);ctx.stroke();
   shown.slice(offset,offset+3).forEach((row,j)=>{const i=offset+j,x=42+j*312,cx=x+146,above=row.graphicLane==='above'||(row.graphicLane!=='below'&&i%2===0),top=above?spine-120:spine+20,c=palette(row);ctx.strokeStyle=c;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(cx,spine);ctx.lineTo(cx,above?top+100:top);ctx.stroke();ctx.fillStyle=c;ctx.beginPath();ctx.arc(cx,spine,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#152836';ctx.fillRect(x,top,292,100);ctx.strokeRect(x,top,292,100);ctx.fillStyle=c;ctx.font='bold 14px system-ui';ctx.fillText(S.dateLabel(row),x+12,top+20,row.graphicImage?220:268);ctx.fillStyle='#eef0f1';ctx.font='16px system-ui';const words=(row.graphicLabel||row.title).split(/\s+/);let line='',lines=[];for(const word of words){if(ctx.measureText(line+' '+word).width>(row.graphicImage?218:260)&&line){lines.push(line);line=word}else line+=(line?' ':'')+word}if(line)lines.push(line);lines.slice(0,2).forEach((v,k)=>ctx.fillText(v.slice(0,100)+(k===1&&lines.length>2?'…':''),x+12,top+43+k*18,row.graphicImage?218:268));ctx.fillStyle='#b4c2ce';ctx.font='12px system-ui';ctx.fillText(row.sources.length+' source(s) · '+(row.evidenceType||'Unclassified'),x+12,top+87,268);if(row.graphicImage){thumbnails.push({src:row.graphicImage,x:x+244,y:top+8})}});
  }
  const figure=el('figure',undefined,'dd-research-figure'),image=el('img');image.src=canvas.toDataURL('image/jpeg',.8);image.alt='Graphic timeline: '+title+'; complete chronology and source citations follow.';figure.append(image,el('figcaption','Graphic timeline · '+shown.length+' of '+rows.length+' events · alternating positions and labels retained; complete editable chronology and citations follow. Thumbnails from the selected private events are included when available.'));figure.graphicReady=Promise.all(thumbnails.map(async t=>{try{const photo=new Image();photo.src=t.src;await photo.decode();ctx.save();ctx.beginPath();ctx.arc(t.x+19,t.y+19,19,0,Math.PI*2);ctx.clip();ctx.drawImage(photo,t.x,t.y,38,38);ctx.restore();}catch{/* Invalid image remains omitted. */}})).then(()=>{image.src=canvas.toDataURL('image/jpeg',.8)});return figure;
 }
 function timelineBlock(title,rows,layout){
  const block=el('div');block.dataset.wneResearchTimeline=layout;
  block.append(field('h2','title',title),el('p','Private research chronology — sourced event dates retain their recorded precision; edits are your research notes, not public archive corrections.'));
  if(layout==='graphic'){const overview=graphicOverview(title,rows);if(overview){block.append(overview);block.graphicReady=overview.graphicReady}}
  const container=el(layout==='table'?'table':'ol');
  if(layout==='table'){
   const head=el('thead'),r=el('tr');for(const x of ['Date as recorded','Event and private notes','Sources / provenance'])r.append(el('th',x));head.append(r);container.append(head);
  }
  const body=layout==='table'?el('tbody'):container;
  for(const row of rows){
   const n=el(layout==='table'?'tr':'li');n.dataset.wneTimelineRow='true';
   const date=field(layout==='table'?'td':'strong','date',S.dateLabel(row));
   const content=el(layout==='table'?'td':'div');content.append(field('p','event',row.title));if(row.graphicLabel)content.append(field('p','graphic-label',row.graphicLabel));if(row.graphicLane&&row.graphicLane!=='auto')content.append(field('small','graphic-lane',row.graphicLane));if(row.graphicImage){const thumb=field('img','graphic-image');thumb.src=row.graphicImage;thumb.alt='Event thumbnail: '+(row.graphicLabel||row.title);thumb.width=64;thumb.height=64;content.append(thumb)}
   if(row.note)content.append(field('p','note',row.note));
   const provenance=el(layout==='table'?'td':'div');
   if(row.evidenceType&&row.evidenceType!=='Unclassified')provenance.append(field('p','evidence-type',row.evidenceType),el('small','Researcher-assigned category; not independent verification.'));
   if(row.caseLabel)provenance.append(field('p','case',row.caseLabel));
   if(row.originalDate)provenance.append(field('p','recorded','Recorded source date: '+row.originalDate));
   if(row.archiveEventId)provenance.append(field('p','event-id','Archive reference: '+row.archiveEventId));
   row.sources.forEach(s=>provenance.append(sourceLine(s)));
   if(!row.sources.length)provenance.append(el('p','Private entry — no source supplied.'));
   n.append(date,content,provenance);body.append(n);
  }
  if(layout==='table')container.append(body);block.append(container);return block;
 }
 function readBlock(block){
  const find=(node,f)=>node.querySelector('[data-wne-timeline-field="'+f+'"]')?.textContent||'';
  const rows=[...block.querySelectorAll('[data-wne-timeline-row]')].map(n=>{
   const sources=[...n.querySelectorAll('[data-wne-timeline-field="source"]')].map(p=>{const a=p.querySelector('a');return {title:a?.textContent||p.firstChild?.textContent,url:a?.href||find(p,'source-url'),publisher:find(p,'source-publisher'),locator:find(p,'source-locator'),date:find(p,'source-date')}});
   return S.timelineEvent({date:find(n,'date'),title:find(n,'event'),graphicLabel:find(n,'graphic-label'),graphicLane:find(n,'graphic-lane'),graphicImage:n.querySelector('[data-wne-timeline-field="graphic-image"]')?.getAttribute('src'),note:find(n,'note'),caseLabel:find(n,'case'),evidenceType:find(n,'evidence-type'),originalDate:find(n,'recorded').replace(/^Recorded source date: /,''),archiveEventId:find(n,'event-id').replace(/^Archive reference: /,''),sources});
  });
  if(rows.some(r=>!r))throw Error('A date or event in the selected timeline is invalid. Correct it directly before editing.');
  return {title:find(block,'title')||'Research timeline',rows,layout:block.dataset.wneResearchTimeline};
 }
 function shell(title){
  if(dialog?.open)dialog.close();
  const dlg=el('dialog',undefined,'dd-wne-research-dialog');dlg.setAttribute('aria-label',title);const status=el('p');status.setAttribute('role','status');
  const header=el('header');header.append(el('h2',title),btn('Close',()=>dlg.close()));
  dlg.append(header,status);document.body.append(dlg);dlg.addEventListener('close',()=>{if(dialog===dlg){dialog=null;serial++}dlg.remove()},{once:true});
  dialog=dlg;dlg.showModal();return {dlg,status,serial:++serial,owner:null,pane:0};
 }
 async function boards(ctx,mode,onChoose,host){
  const pane=++ctx.pane;await ensure(ctx);if(pane!==ctx.pane)return;host.replaceChildren();
  const local=btn('This device',()=>void loadLocal()),cloud=btn('Cloud Boards',()=>void loadCloud()),controls=el('div',undefined,'dd-wne-research-row'),list=el('div'),detail=el('div');
  controls.append(local,cloud);host.append(controls,list,detail);
  let generation=0;
  async function show(rows,kind,request){
   if(request!==generation||pane!==ctx.pane)return;await ensure(ctx);if(request!==generation||pane!==ctx.pane)return;
   list.replaceChildren();detail.replaceChildren();list.append(el('p',rows.length?kind+' · choose a Board': 'No '+kind.toLowerCase()+' found.'));
   for(const row of rows.slice(0,100)){
    const b=btn(row.name||'Untitled Board',async()=>{
     const selected=++generation;detail.replaceChildren(el('p','Loading Board…'));
     try{await ensure(ctx);const value=kind==='Cloud Boards'?(await readJson('/api/research/boards/'+encodeURIComponent(row.id))).board:row;
      await ensure(ctx);if(selected!==generation||pane!==ctx.pane)return;detail.replaceChildren();
      if(mode==='timeline'){
       const entries=S.timeline(value?.timeline);if(!entries.length){detail.append(el('p','This Board has no timeline events.'));return}candidateEvents(entries,detail,onChoose);
      }else{
       const snapshots=S.graphs(value?.graphs);if(!snapshots.length){detail.append(el('p','This Board has no saved Evidence DNA graphs.'));return}
       for(const graph of snapshots){const row=el('div',undefined,'dd-wne-pick-row');row.append(el('strong',graph.label),el('small',graph.nodes.length+' nodes · '+graph.edges.length+' relationships'),btn('Preview',()=>V.open(graph)),btn('Add graph',()=>onChoose(graph)));detail.append(row)}
      }
     }catch(e){detail.textContent=e.message}
    });list.append(b)
   }
  }
  async function loadLocal(){const request=++generation;list.textContent='Reading this account’s device Boards…';detail.replaceChildren();try{
   await ensure(ctx);const raw=JSON.parse(localStorage.getItem('dd_local_boards_account_v1_'+ctx.owner)||'[]');
   // Never read the guest/legacy key or another account’s device namespace.
   await show(Array.isArray(raw)?raw.filter(b=>b&&typeof b.name==='string'&&Array.isArray(b.links)):[],'Device Boards',request);
  }catch(e){list.textContent=e.message}}
  async function loadCloud(){const request=++generation;list.textContent='Loading private Cloud Boards…';detail.replaceChildren();try{await ensure(ctx);const result=await readJson('/api/research/boards');await show(Array.isArray(result.boards)?result.boards:[],'Cloud Boards',request)}catch(e){list.textContent=e.message}}
  await loadLocal();
 }
 function candidateEvents(rows,host,onChoose){
  const filter=input('',180);filter.placeholder='Filter events by date, case or text';filter.setAttribute('aria-label','Filter available events');
  const list=el('div');const selected=new Set();
  function render(){
   list.replaceChildren();const q=filter.value.toLowerCase();const matching=rows.filter(r=>[S.dateLabel(r),r.title,r.caseLabel].join(' ').toLowerCase().includes(q));
   if(!matching.length)list.append(el('p','No matching events.'));
   for(const r of matching){const box=el('input');box.type='checkbox';box.checked=selected.has(r);box.onchange=()=>box.checked?selected.add(r):selected.delete(r);const l=label(S.dateLabel(r)+' · '+r.title,box);l.className='dd-wne-check-row';list.append(l)}
  }
  filter.oninput=render;host.append(filter,list,btn('Add selected events',()=>{onChoose([...selected]);selected.clear();render()}));render();
 }
 async function archive(ctx,host,onChoose){
  const pane=++ctx.pane;host.replaceChildren(el('p','Loading source-checked case index…'));
  try{const index=await readJson('/data/archive-research/index.json');await ensure(ctx);if(pane!==ctx.pane)return;
   const ids=[...new Set(Object.values(index.caseIds||{}))].filter(x=>/^[a-z0-9][a-z0-9-]{1,90}$/.test(x));host.replaceChildren();
   const selector=el('select');selector.setAttribute('aria-label','Select archive case');selector.add(new Option('Choose a source-checked case',''));for(const id of ids)selector.add(new Option(id.replace(/^(featured-)/,'').replaceAll('-',' '),id));
   const results=el('div');let generation=0;
   selector.onchange=async()=>{const gen=++generation;results.replaceChildren();if(!selector.value)return;results.append(el('p','Loading case timeline…'));try{
    const data=await readJson('/data/archive-research/'+encodeURIComponent(selector.value)+'.json');await ensure(ctx);if(gen!==generation||pane!==ctx.pane)return;
    if(data.id!==selector.value||!Array.isArray(data.timeline)||!Array.isArray(data.sources))throw Error('Unexpected source-checked case');
    const map=new Map(data.sources.map(s=>[s.id,s]));
    const rows=data.timeline.map((r,i)=>S.timelineEvent({date:r.date,title:r.text,caseLabel:data.label,originalDate:r.date,archiveEventId:data.id+':researched:'+i,sources:(r.sources||[]).map(id=>map.get(id)).filter(Boolean)})).filter(Boolean);
    results.replaceChildren(el('h3',data.label||'Case timeline'));candidateEvents(rows,results,onChoose);
   }catch(e){if(gen===generation&&pane===ctx.pane)results.textContent=e.message}};
   host.append(selector,results)
  }catch(e){host.textContent=e.message}
 }
 function positionBlock(position){let n=position.range?.startContainer;if(n?.nodeType===3)n=n.parentElement;const block=n?.closest?.('[data-wne-research-timeline]');return block?.parentNode===editor?block:null}
 async function openTimeline(){
  if(!editor.isContentEditable){window.WNEDialogs?.notice('Open an editable research document first.');return}
  const pending=tools.captureInsertion(),existing=positionBlock(pending);
  let value;try{value=existing?readBlock(existing):{title:'Research timeline',rows:[],layout:'chronology'}}catch(e){window.WNEDialogs?.notice(e.message);return}
  const ctx=shell(existing?'Edit timeline':'Insert research timeline'),{dlg,status}=ctx;
  try{ctx.owner=await owner();await ensure(ctx)}catch(e){status.textContent=e.message;return}
  const title=input(value.title,160),layout=el('select');layout.add(new Option('Visual chronology','chronology'));layout.add(new Option('Table','table'));layout.add(new Option('Branded graphic + editable chronology','graphic'));layout.value=value.layout;
  const tabs=el('div',undefined,'dd-wne-research-row'),available=el('div'),entries=el('div'),preview=el('div',undefined,'dd-wne-timeline-preview'),filter=input('',180);
  filter.placeholder='Filter selected events (view only)';filter.setAttribute('aria-label','Filter selected timeline events');
  let rows=value.rows,activeEdit=null,inserting=false;
  const add=items=>{
   const added=Array.isArray(items)?items:[items];for(const r of added){
    if(!r||rows.length>=100)continue;
    if(!r.archiveEventId||!rows.some(x=>x.archiveEventId===r.archiveEventId))rows.push(r)
   }status.textContent=rows.length+' selected event(s).';render()
  };
  function form(row,save,cancel){
   const form=el('div',undefined,'dd-wne-pick-row'),date=input(row?S.dateLabel(row):'',10);date.placeholder='YYYY, YYYY-MM or YYYY-MM-DD';const event=input(row?.title||'',500),note=textarea(row?.note),short=input(row?.graphicLabel||'',100),lane=el('select');for(const [v,t] of [['auto','Automatic'],['above','Above line'],['below','Below line']])lane.add(new Option(t,v));lane.value=row?.graphicLane||'auto';
   const url=input('',1800);url.type='url';url.placeholder='https://… (optional)';
   form.append(label('Date (preserve known precision)',date),label('Event',event),label('Graphic short label',short),label('Graphic position',lane),label('Private notes',note),label('Additional source URL',url));
   if(row?.sources.length){const src=el('div');src.append(el('small','Existing source citations (retained):'));row.sources.forEach(s=>src.append(sourceLine(s)));form.append(src)}
   form.append(btn('Save event',()=>{if(url.value&&!S.safeUrl(url.value)){status.textContent='Enter a valid public HTTP(S) source URL or leave blank.';return}const result=S.timelineEvent({...row,date:date.value,datePrecision:undefined,title:event.value,graphicLabel:short.value,graphicLane:lane.value,note:note.value,sources:[...(row?.sources||[]),...(url.value?[{url:url.value,title:'Additional private research reference'}]:[])]});if(!result){status.textContent='Enter a valid year, month, or day and event title.';return}save(result)}),btn('Cancel edit',cancel));return form;
  }
  function render(){
   entries.replaceChildren();const q=filter.value.toLowerCase();
   rows.forEach((row,i)=>{
    if(q&&![row.title,S.dateLabel(row),row.caseLabel,row.note].join(' ').toLowerCase().includes(q))return;
    const card=el('div',undefined,'dd-wne-pick-row');card.append(el('strong',S.dateLabel(row)+' · '+row.title),el('small',row.caseLabel||'Private event'));
    if(activeEdit===i){card.append(form(row,r=>{rows[i]=r;activeEdit=null;render()},()=>{activeEdit=null;render()}));entries.append(card);return}
    const move=(offset)=>{[rows[i],rows[i+offset]]=[rows[i+offset],rows[i]];render()};
    const actions=el('div',undefined,'dd-wne-research-row'),up=btn('Move up',()=>move(-1)),down=btn('Move down',()=>move(1));up.disabled=i===0;down.disabled=i===rows.length-1;
    actions.append(btn('Edit event',()=>{activeEdit=i;render()}),up,down,btn('Remove',()=>{rows.splice(i,1);render()}));card.append(actions);entries.append(card)
   });
   preview.replaceChildren(el('h3','Document preview · '+rows.length+' events'),timelineBlock(title.value||'Research timeline',rows,layout.value));
  }
  const showPrivate=()=>{ctx.pane++;available.replaceChildren(form(null,r=>{add(r);showPrivate()},()=>available.replaceChildren()))};
  tabs.append(btn('Archive cases',()=>void archive(ctx,available,add)),btn('Private Boards',()=>void boards(ctx,'timeline',add,available).catch(e=>status.textContent=e.message)),btn('Add private event',showPrivate));
  const insert=btn(existing?'Update timeline':'Insert timeline',async()=>{
   if(inserting)return;if(activeEdit!==null){status.textContent='Save or cancel the event you are editing first.';return}
   if(!rows.length){status.textContent='Add at least one event.';return}
   inserting=true;insert.disabled=true;try{await ensure(ctx);const block=timelineBlock(title.value.trim()||'Research timeline',rows,layout.value);await block.graphicReady;await ensure(ctx);
    if(existing)tools.replaceBlockAt(pending,existing,block);else tools.insertBlockAt(pending,block);
    dlg.close();window.WNEWordDocument?.toast('Timeline '+(existing?'updated':'inserted')+' · sources retained');
   }catch(e){status.textContent=e.message}finally{inserting=false;insert.disabled=false}
  });
  insert.className='dd-wne-snapshot-submit';title.oninput=layout.onchange=filter.oninput=render;
  dlg.append(label('Timeline title',title),label('Layout',layout),tabs,available,el('h3','Selected events'),filter,btn('Sort chronologically',()=>{rows.sort((a,b)=>a.date.localeCompare(b.date));activeEdit=null;render()}),entries,preview,insert);render();
 }
 async function graphBlock(graphs,withImage){
  const doc=el('div');doc.append(el('h2',graphs.length>1?'Evidence DNA — comparison of saved source maps':'Evidence DNA — saved source map'),el('p',S.CAUTION+' Verified cross-case connections: 0.'));
  for(const g of graphs){
   doc.append(el('h3',g.label),el('p','Scope: '+g.selectedCaseId+' · Snapshot '+(g.savedAt||'date unavailable')+' · '+g.nodes.length+' nodes · '+g.edges.length+' relationships'));
   if(withImage){const figure=el('figure');figure.setAttribute('width','100');const img=el('img');img.src=await V.png(g);img.alt='Evidence DNA graph for '+g.label+'. Read the source relationship list below.';img.setAttribute('width','100%');figure.append(img,el('figcaption','Solid lines: checked document reference in saved data. Dashed lines: draft or contextual relationship.'));doc.append(figure)}
   const list=el('ol');
   for(const e of g.edges){
    const li=el('li'),from=g.nodes.find(n=>n.id===e.from),to=g.nodes.find(n=>n.id===e.to);
    li.append(el('strong',from.label),document.createTextNode(' · '+S.labelRelation(e.relation)+' · '+to.label+' ('+e.reviewStatus+(e.roleLabel?' · '+e.roleLabel:'')+'). '));
    if(e.evidence)li.append(link(e.evidence.url,e.evidence.url),document.createTextNode(' — '+e.evidence.locator+(e.evidence.context?' · '+e.evidence.context:'')));list.append(li)
   }doc.append(list);
  }return doc;
 }
 async function openGraph(){
  if(!editor.isContentEditable){window.WNEDialogs?.notice('Open an editable research document first.');return}
  const pending=tools.captureInsertion(),ctx=shell('Insert Evidence DNA'),{dlg,status}=ctx;
  try{ctx.owner=await owner();await ensure(ctx)}catch(e){status.textContent=e.message;return}
  const selected=[],host=el('div'),summary=el('div'),image=el('input');image.type='checkbox';image.checked=true;
  const render=()=>{summary.replaceChildren(el('h3','Selected source maps ('+selected.length+'/3)'));selected.forEach((g,i)=>{const row=el('div',undefined,'dd-wne-pick-row');row.append(el('strong',g.label),el('small',g.nodes.length+' nodes · '+g.edges.length+' relationships'),btn('Preview graph',()=>V.open(g)),btn('Remove',()=>{selected.splice(i,1);render()}));summary.append(row)})};
  const add=g=>{if(selected.length>=3){status.textContent='Choose up to three snapshots.';return}if(selected.some(x=>S.fingerprint(x)===S.fingerprint(g))){status.textContent='This snapshot is already selected.';return}selected.push(g);render()};
  const insert=btn('Insert graph(s) and citations',async()=>{
   if(!selected.length){status.textContent='Choose at least one saved graph.';return}
   insert.disabled=true;status.textContent='Preparing local graph and readable citations…';
   try{await ensure(ctx);const block=await graphBlock(selected,image.checked);await ensure(ctx);tools.insertBlockAt(pending,block);dlg.close();window.WNEWordDocument?.toast('Evidence DNA inserted with readable citations')}
   catch(e){status.textContent=e.message;insert.disabled=false}
  });
  insert.className='dd-wne-snapshot-submit';dlg.append(el('p','Select up to three saved private Board graphs to include in one report. No new connections are inferred. You can include the graphic plus the full readable source relationships, or text only.'),host,summary,label('Include graph image',image),insert);render();void boards(ctx,'graph',add,host).catch(e=>status.textContent=e.message);
 }
 document.getElementById('dd-insert-timeline')?.addEventListener('click',()=>void openTimeline());document.getElementById('dd-insert-dna')?.addEventListener('click',()=>void openGraph());
 window.addEventListener('dd-wne-account-changed',()=>{if(dialog?.open)dialog.close()});
 window.WNEResearchSnapshots=Object.freeze({openTimeline,openGraph});
})();
