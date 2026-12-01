/* Private local board actions for reviewed public evidence-graph snapshots. */
(()=>{'use strict';
 const S=window.DDResearchSnapshots,V=window.DDResearchGraphView;
 let activeViewer,activePicker;
 const elem=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
 const button=(label,fn)=>{const b=elem('button',label);b.type='button';b.className='outline';b.onclick=fn;return b};
 function reset(){if(activePicker?.open)activePicker.close();if(activeViewer?.open)activeViewer.close()}
 function selectBoard(graph,viewer){
  const key=ddActiveBoardKey,dlg=elem('dialog');activePicker=dlg;dlg.className='dd-research-graph-dialog';dlg.setAttribute('aria-label','Save graph to private Investigation Board');
  const selector=elem('select');selector.setAttribute('aria-label','Investigation Board');
  selector.append(new Option('Choose an existing Board',''));investigationBoards.forEach((b,i)=>selector.add(new Option(ddBoardDisplayName(b),String(i))));selector.add(new Option('Create a new private Board','new'));
  const name=elem('input');name.placeholder='New Board name';name.setAttribute('aria-label','New Board name');name.maxLength=60;name.hidden=true;selector.onchange=()=>{name.hidden=selector.value!=='new';if(!name.hidden)name.focus()};
  const status=elem('p');status.setAttribute('role','status');
  const save=button('Save graph',()=>{
   if(key!==ddActiveBoardKey){status.textContent='Account changed. Reopen the case to save in your own Board.';return}
   const isNew=selector.value==='new',idx=Number(selector.value),old=investigationBoards[idx];
   if(!selector.value||(!isNew&&!old)){status.textContent='Choose a Board.';return}
   if(isNew&&(!name.value.trim()||investigationBoards.length>=40)){status.textContent='Enter a name and ensure a Board slot is available.';return}
   if(isNew&&ddBoardNameTaken(name.value)){status.textContent='A collection with this name already exists. Choose a different name.';return}
   const snapshots=S.graphs(old?.graphs);
   if(!isNew&&snapshots.some(g=>S.fingerprint(g)===S.fingerprint(graph))){status.textContent='This graph is already saved in '+old.name+'.';return}
   if(snapshots.length>=S.LIMIT){status.textContent='This Board has '+S.LIMIT+' graphs. Choose another Board.';return}
   const saved={...graph,savedAt:new Date().toISOString()},updated=isNew?{id:crypto.randomUUID?.()||String(Date.now()),name:name.value.trim().slice(0,60),links:[],notes:[],graphs:[saved]}:{...old,graphs:[...snapshots,saved]};
   const next=[...investigationBoards];if(isNew)next.push(updated);else next[idx]=updated;
   try{localStorage.setItem(key,JSON.stringify(next));investigationBoards=next;renderBoards();refreshBookmarkStars();status.textContent='Saved privately to '+updated.name+'.';save.disabled=true;ddShowBoardToast('✓ Evidence DNA saved privately');dlg.insertBefore(button('Open saved Board',()=>{dlg.close();if(viewer?.open)viewer.close();ddOpenSavedBoard(updated)}),save.nextSibling);}
   catch(e){status.textContent='Could not save on this device. Nothing was changed.'}
  });
  dlg.append(elem('h2','Save Evidence DNA snapshot'),elem('p','This saves the displayed public source map, scope, citations and review labels to your private Board. It does not publish your investigation.'),selector,name,status,save,button('Close',()=>dlg.close()));document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();
 }
 function openPublic(control){
  const area=control.closest('.dd-evidence-graph'),record=area?.closest('.dd-evidence-dna')?.dataset.caseId;
  const scope=area?.querySelector('[data-graph-mode]')?.value==='all'?'all':record;
  if(!scope)return;
  const raw=window.DDEvidenceDNA?.buildRelationshipGraph([...ddEvidenceDnaCaseGraphs.values()],scope,ddPersonCaseLedger.links);
  const g=raw?.valid&&S.graph(raw);
  if(!g){alert('A validated source graph is not available.');return}
  activeViewer=V.open(g,{save:selectBoard});
 }
 function rows(b,i){
  const items=S.graphs(b.graphs);
  return '<h3>Evidence DNA snapshots ('+items.length+')</h3><p class="muted small">Private saved source graphs, with the scope and review labels captured at the time. They are not verified incident connections.</p>'+
   (items.length?items.map((g,j)=>'<div class="board-entry"><strong>'+esc(g.label)+'</strong><p class="muted small">'+g.nodes.length+' nodes · '+g.edges.length+' relationships · '+esc(g.savedAt.slice(0,10)||'Date not recorded')+'</p><div class="dd-entry-actions"><button type="button" class="outline" data-open-board-graph="'+i+':'+j+'">Open graph</button><button type="button" class="outline" data-remove-board-graph="'+i+':'+j+'">Remove graph</button></div></div>').join(''):'<p class="muted small">Open Evidence DNA in a case dossier to save a source graph here.</p>');
 }
 document.addEventListener('click',e=>{
  const control=e.target.closest('[data-graph-open],[data-open-board-graph],[data-remove-board-graph]');if(!control)return;
  if(control.hasAttribute('data-graph-open')){openPublic(control);return}
  const key=control.dataset.openBoardGraph||control.dataset.removeBoardGraph;
  const [i,j]=key.split(':').map(Number),b=investigationBoards[i],items=S.graphs(b?.graphs),g=items[j];if(!g)return;
  if(control.hasAttribute('data-open-board-graph')){activeViewer=V.open(g);return}
  if(!confirm('Remove this saved Evidence DNA snapshot? The public case remains unchanged.'))return;
  const next=[...investigationBoards];next[i]={...b,graphs:items.filter((_,k)=>k!==j)};
  try{localStorage.setItem(ddActiveBoardKey,JSON.stringify(next));investigationBoards=next;renderBoards();refreshBookmarkStars();ddShowBoardToast('Graph removed from this Board');}catch{alert('Could not update this Board. Nothing was changed.')}
 });
 window.DDBoardSnapshots=Object.freeze({rows,reset});
})();
