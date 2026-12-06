/* Safe DOM rendering, no external fetch; explicit source links only. */
(function(root){
 'use strict';
 const el=(tag,text)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;return a};
 function render(host,index,record,openCase){
  if(!host)return;host.replaceChildren();
  const p=index?.pack(String(record.id));
  if(!p){host.append(el('p','Research starting point unavailable for this record. Consult the original source.'));return}
  const {metadata:m,coverage}=p;
  const scope=el('p','Automatically generated from '+index.stats.records.toLocaleString('en-GB')+' currently loaded public catalogue records. This is not an editorially completed dossier.');scope.className='muted small';host.append(scope);
  const dl=el('dl');function field(name,value){dl.append(el('dt',name),el('dd',value));}
  field('Date information',m.date?m.date+' · '+m.meaning:m.meaning||'No usable catalogue date');
  field('Location information',m.place?m.place+' · '+m.placeMeaning:'No source place label available');
  field('Source-reviewed additions',coverage.sourceLinks+' supplementary source link(s) · '+coverage.pressLinks+' press reference(s) · '+coverage.people+' person link(s)');
  host.append(dl);
  if(!m.searchReady)host.append(el('p','External search geography is not yet verified. No automatic searches based on unreviewed place names or witness information.'));
  const groups=[['Same original archive file',p.exact],['Related folder metadata',p.folder],['Same source-linked town and day',p.townDay],['Same reported date — context only',p.day]];
  for(const [title,group] of groups){
   const block=el('details');block.append(el('summary',title+' ('+group.count+')'));
   if(!group.count)block.append(el('p','No matching records in the loaded catalogue. This does not exclude other evidence.'));
   else for(const row of group.rows){
    const line=el('p'),button=el('button',row.title);button.type='button';button.className='outline';button.onclick=()=>openCase(row.id);
    const detail=el('span',' — '+row.reason);detail.className='muted small';
    line.append(button,detail);block.append(line);
   }
   if(group.count>group.rows.length)block.append(el('p','Showing first '+group.rows.length+' of '+group.count+' indexed context records.'));
   host.append(block);
  }
  const gaps=el('details');gaps.append(el('summary','What still needs evidence'));const list=el('ul');for(const gap of m.gaps)list.append(el('li',gap));gaps.append(list);host.append(gaps);
 }
 root.DDResearchPackUI=Object.freeze({render});
})(typeof globalThis==='object'?globalThis:this);
