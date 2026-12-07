import {prepare,prepareFile,predict,predictCelestial,parseObservation,polar,snapshot,SPACE_AGE} from './sky-core.mjs';
const $=id=>document.getElementById(id),svgNS='http://www.w3.org/2000/svg';
let catalogue=null,last=null,source='User-imported orbital elements',manualSource='User-imported orbital elements',importSeq=0,runSeq=0,controller=null;
const empty=prepare([]),yearCache=new Map();
$('sourceMode').value='auto';
function invalidate(){++runSeq;controller?.abort();controller=null;last=null;$('result').hidden=true;}
$('sourceMode').addEventListener('change',()=>{invalidate();++importSeq;$('calcStatus').textContent='Data source changed. Recalculate when ready.';});
async function orbitYear(year,signal){
 if(yearCache.has(year))return yearCache.get(year);
 // Only the UTC year appears in a first-party static file request. No location or case ID.
 const response=await fetch('./history-v1/'+year+'.tle.gz',{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'force-cache'});
 if(!response.ok)throw Error('Historical cache not available');
 const raw=await response.arrayBuffer();
 if(raw.byteLength>1_000_000)throw Error('Historical cache exceeded its size limit');
 let decoded;
 if(new Uint8Array(raw)[0]===31&&new Uint8Array(raw)[1]===139){
  if(typeof DecompressionStream!=='function')throw Error('Browser does not support compressed historical data');
  const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks=[];let bytes=0;
  while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>1_000_000){await reader.cancel();throw Error('Historical dataset exceeded its size limit')}chunks.push(value)}
  decoded=await new Blob(chunks).text();
 }else decoded=new TextDecoder().decode(raw);
 const result=prepareFile(decoded);
 if(result.invalid||!result.entries.length)throw Error('Historical cache did not pass orbital validation');
 if(signal.aborted)throw Error('Search cancelled');
 if(yearCache.size>=2)yearCache.delete(yearCache.keys().next().value);
 yearCache.set(year,result);return result;
}
const caseContext=globalThis.DDHistoricalSky.fromHash(location.hash);
// Keep the archive case context in the URL when using the keyboard skip link.
$('skySkip').addEventListener('click',e=>{e.preventDefault();$('main-content').focus();$('main-content').scrollIntoView({block:'start'});});
const fixture={OBJECT_NAME:'VANGUARD 1 · historical verification fixture',NORAD_CAT_ID:5,EPOCH:'2000-06-27T18:50:19.733Z',INCLINATION:34.2682,RA_OF_ASC_NODE:348.7242,ECCENTRICITY:0.1859667,ARG_OF_PERICENTER:331.7664,MEAN_ANOMALY:19.3264,MEAN_MOTION:10.82419157,BSTAR:0.000028098,MEAN_MOTION_DOT:0.00000023,MEAN_MOTION_DDOT:0};
function setCatalogue(prepared,name){
 catalogue=prepared;manualSource=name;invalidate();$('sourceMode').value='manual';
 $('fileStatus').textContent=catalogue.entries.length+' valid orbital entries · '+catalogue.invalid+' rejected. No live-feed connection.';
}
$('orbitalFile').addEventListener('change',async()=>{
 const seq=++importSeq;catalogue=null;invalidate();$('sourceMode').value='manual';
 const file=$('orbitalFile').files?.[0];if(!file){$('fileStatus').textContent='No file loaded.';return}
 try{if(file.size>20_000_000)throw Error('File exceeds 20 MB.');const text=await file.text();if(seq!==importSeq)return;const prepared=prepareFile(text);setCatalogue(prepared,'User-imported '+prepared.format+' orbital elements');}
 catch(e){if(seq===importSeq)$('fileStatus').textContent='Import failed: '+e.message;}
});
$('fixture').onclick=()=>{
 if(caseContext)return; ++importSeq;
 setCatalogue(prepare([fixture]),'Historical SGP4 verification fixture (not live)');
 // Observer near the historical reference position at epoch, illustrative only.
 $('lat').value='0';$('lon').value='150';$('height').value='0';$('utc').value='2000-06-27T18:50:20';
 $('az').value='';$('el').value='';
};
if(caseContext){
 $('caseContext').hidden=false;$('fixture').hidden=true;$('fixtureNote').hidden=true;
 $('caseTitle').textContent=caseContext.reviewed?caseContext.title:'Archive case '+caseContext.id;
 $('caseDate').textContent=caseContext.eventLabel?'Reported event period: '+caseContext.eventLabel:'No reviewed event date/time mapped for this case.';
 $('caseArea').textContent=caseContext.area?'Reported area: '+caseContext.area:'No reviewed observer location mapped for this case.';
 $('caseCaution').textContent=caseContext.preSpaceAge?'This reported event predates the first artificial Earth satellite in 1957; orbital tracking cannot explain this event. Meteor, weather and other historical research may still be relevant.':caseContext.reviewed?'The archived area and reported date do not establish a precise UTC instant or observer position. Enter only source-supported coordinates and time.':'Consult the original record. Catalogue dates are not assumed to be observed event dates.';
 if(caseContext.source){$('caseSource').href=caseContext.source;$('caseSource').hidden=false;}
 $('shareCaseLabel').hidden=false;
 // Do NOT default to current time for a historical case.
 $('utc').value='';
}else $('utc').value=new Date().toISOString().slice(0,19);
function svg(tag,attrs,text){
 const node=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
 if(text!==undefined)node.textContent=text;return node;
}
function render(r){
 $('result').hidden=false;const plot=$('plot'),items=$('objects');plot.replaceChildren();items.replaceChildren();
 for(const radius of [100,67,33])plot.append(svg('circle',{cx:0,cy:0,r:radius,fill:'none',stroke:'#4a657d','stroke-width':.6}));
 for(const [x,y,label] of [[0,-109,'N'],[109,0,'E'],[0,113,'S'],[-109,0,'W']])plot.append(svg('text',{x,y,fill:'#c7d7e8','font-size':8,'text-anchor':'middle','dominant-baseline':'middle'},label));
 plot.append(svg('circle',{cx:0,cy:0,r:1.5,fill:'#9db4c9'}));
 if(r.target){const p=polar(r.target.azimuth,r.target.elevation);plot.append(svg('circle',{cx:p.x,cy:p.y,r:5,fill:'none',stroke:'#e2b56b','stroke-width':1.5}));}
 for(const row of r.above.slice(0,50)){
  const p=polar(row.azimuth,row.elevation),dot=svg('circle',{cx:p.x,cy:p.y,r:2.5,fill:'#8cc5f8'});dot.append(svg('title',{},row.title));plot.append(dot);
  const div=document.createElement('div');div.className='object';
  const title=document.createElement('strong');title.textContent=row.title+' · NORAD '+row.id;
  const details=document.createElement('span');details.textContent='Bearing '+row.azimuth.toFixed(1)+'° · Elevation '+row.elevation.toFixed(1)+'° · Range '+Math.round(row.rangeKm)+' km · Epoch '+row.epoch+(row.separation===undefined?'':' · Angular separation '+row.separation.toFixed(1)+'°');
  div.append(title,details);items.append(div);
 }
 const celestial=$('celestialObjects');celestial.replaceChildren();
 if(r.celestial?.available){
  $('celestialStatus').textContent='Astronomy Engine · geometric positions (no atmospheric refraction). Gold points are above the horizon.';
  for(const row of r.celestial.objects){
   if(row.elevation>=0){const p=polar(row.azimuth,row.elevation),dot=svg('circle',{cx:p.x,cy:p.y,r:3.1,fill:'#e2b56b',stroke:'#1b2431','stroke-width':.6});dot.append(svg('title',{},row.title));plot.append(dot)}
   const div=document.createElement('div');div.className='object celestial';const title=document.createElement('strong');title.textContent=row.title;
   const details=document.createElement('span');details.textContent='Bearing '+row.azimuth.toFixed(1)+'° · Elevation '+row.elevation.toFixed(1)+'° · '+(row.elevation>=0?'Above':'Below')+' geometric horizon'+(row.separation===undefined?'':' · Angular separation '+row.separation.toFixed(1)+'°');div.append(title,details);celestial.append(div);
  }
 }else $('celestialStatus').textContent=r.celestial?.reason||'Astronomy model unavailable.';
 $('orbitStatus').textContent=r.orbitNote||'';
 const match=globalThis.DDHistoricalSky.timeCompatibility(caseContext,r.utc);
 if(caseContext){
  $('caseResultCaution').hidden=false;
  $('caseResultCaution').textContent=match==='outside'?'Selected time is outside the reported case period (or the case predates artificial Earth satellites). This is a standalone calculation; case association cannot be exported.':match==='unknown'?'The case date is unverified; any case reference in this snapshot is user-selected, not a verified link.':'Selected time falls within a broad reported period. Confirm the actual UTC time and location independently.';
  $('shareCase').disabled=match==='outside';if(match==='outside')$('shareCase').checked=false;
 }
 $('summary').textContent=(!r.hasCoverage?'No suitable orbital elements for the requested time.':r.above.length+' predicted above horizon; '+r.below+' below horizon.')+' · '+r.epochExcluded+' stale/future entries excluded · '+r.errors+' propagation errors · '+r.invalid+' invalid entries. Showing up to 50 results. '+r.utc;
 if(!r.above.length){const p=document.createElement('p');p.textContent='No above-horizon candidates from this calculation. This is not proof that the sky was empty.';items.append(p)}
}
$('observation').addEventListener('submit',async e=>{
 e.preventDefault();invalidate();++importSeq;const seq=runSeq;
 try{
  const raw=$('utc').value,utc=raw.length===16?raw+':00Z':raw+'Z';
  const input={latitude:$('lat').value,longitude:$('lon').value,heightM:$('height').value,utc,azimuth:$('az').value,elevation:$('el').value};
  const observation=parseObservation(input),year=new Date(observation.t).getUTCFullYear(),celestial=predictCelestial(input);
  let data=empty,note='',selectedSource='Astronomy Engine; no orbital catalogue';
  if(observation.t<SPACE_AGE){note='Before the first artificial Earth satellite (Sputnik 1, 4 October 1957). No artificial satellite candidates.';}
  else if($('sourceMode').value==='manual'){
   if(catalogue){data=catalogue;selectedSource=manualSource;note='Manually supplied element sets; source coverage is not independently established.';}
   else note='No manual orbital file loaded; astronomy is still available.';
  }else if(year>=1980&&year<=2004){
   // Render astronomy immediately while the selected satellite archive loads.
   note='Loading selected historical satellite records…';
   last={...predict(empty,input),celestial,orbitNote:note};render(last);$('calcStatus').textContent=note;
   $('export').disabled=true;
   const request=new AbortController();controller=request;const timeout=setTimeout(()=>request.abort(),12000);
   try{data=await orbitYear(year,request.signal);selectedSource='CelesTrak selected historical NORAD element sets, 1980–2004';
    note='Selected archive only: NOAA 6, 9, 12, 15, Mir and ISS (Zarya); sampled first/last valid elements per UTC day. Not a comprehensive satellite search.';}
   catch{note='Historical satellite file unavailable. Astronomy is shown; try manual TLE/OMM import.';}
   finally{clearTimeout(timeout);if(controller===request)controller=null;}
   if(seq!==runSeq)return;
  }else note='No automatic satellite data for this year. Import date-matched elements if available; astronomy is independent.';
  if(seq!==runSeq)return;
  source=selectedSource;last={...predict(data,input),celestial,orbitNote:note};render(last);$('export').disabled=false;$('calcStatus').textContent='Calculation completed locally.';
 }catch(e){if(seq===runSeq)$('calcStatus').textContent=e.message;}
});
// Editing an observation invalidates results rather than displaying obsolete predictions.
$('observation').addEventListener('input',()=>{invalidate();$('calcStatus').textContent='Observation changed. Recalculate when ready.';});
for(const [id,minutes] of [['backHour',-60],['backMinute',-1],['nextMinute',1],['nextHour',60]]){
 $(id).onclick=()=>{
  const t=Date.parse($('utc').value+'Z');
  if(!Number.isFinite(t)){$('calcStatus').textContent='Enter a valid UTC time first.';return}
  const next=new Date(t+minutes*60000);
  $('utc').value=next.toISOString().slice(0,19);
  $('observation').requestSubmit();
 };
}
$('export').onclick=()=>{
 if(!last||$('export').disabled)return;
 const data=snapshot(last,{includeLocation:$('shareLocation').checked,source});
 if(caseContext&&$('shareCase').checked&&globalThis.DDHistoricalSky.timeCompatibility(caseContext,last.utc)!=='outside'){data.archiveCaseId=caseContext.id;data.caseAssociation='User-selected context only; not a verified match';}
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='uapdisclosuredesk-private-orbit-prediction.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
