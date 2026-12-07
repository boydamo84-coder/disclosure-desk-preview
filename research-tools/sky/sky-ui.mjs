import {prepare,prepareFile,predict,predictCelestial,parseObservation,polar,snapshot,SPACE_AGE} from './sky-core.mjs';
import {landmarks,searchPlaces,validatePlaceRows,countryName,validZone,resolveTime,fieldsAtUTC,clampView,mapCoords,sourceRowContext,validateBasemap,layoutMapPlaces} from './location-core.mjs';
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
let caseContext=globalThis.DDHistoricalSky.fromHash(location.hash);
// Keep the archive case context in the URL when using the keyboard skip link.
$('skySkip').addEventListener('click',e=>{e.preventDefault();$('main-content').focus();$('main-content').scrollIntoView({block:'start'});});
// No geolocation permission, remote geocoder, query string, or coordinate request.
let placePromise=null,basePromise=null,mapPlaces=null,mapButtons=new Map(),mapLayers=new Map(),mapOpenSeq=0,searchSeq=0,locationSeq=0,pendingCase=false,selected=null,view=clampView(180,90,360);
const placeName=p=>[p.name,p.district,p.region,countryName(p.country)].filter((v,i,a)=>v&&a.indexOf(v)===i).join(', ');
async function fixedData(url,signal,limit){
 const res=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'force-cache'});
 if(!res.ok)throw Error('Local data unavailable');
 const raw=await res.arrayBuffer();if(raw.byteLength>limit)throw Error('Local data exceeded its size limit');
 if(new Uint8Array(raw)[0]!==31||new Uint8Array(raw)[1]!==139)return new TextDecoder().decode(raw);
 if(typeof DecompressionStream!=='function')throw Error('This browser cannot load the compressed place index');
 const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),chunks=[];let bytes=0;
 while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw Error('Local data exceeded its size limit')}chunks.push(value)}
 return new Blob(chunks).text();
}
function allPlaces(){
 if(!placePromise){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
  placePromise=Promise.all(Array.from({length:8},(_,i)=>fixedData('./places-v1/cities-'+i+'.json.gz',controller.signal,2_000_000).then(text=>validatePlaceRows(JSON.parse(text)))))
    .then(parts=>{mapPlaces=[...landmarks,...parts.flat()];if($('mapDetails').open)refreshMap();return mapPlaces}).catch(e=>{controller.abort();placePromise=null;throw e}).finally(()=>clearTimeout(timer));
 }
 return placePromise;
}
function loadBasemap(){
 if(!basePromise){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),20000);
  basePromise=fixedData('./map-v2/world.json.gz',c.signal,3_000_000).then(text=>{
   const data=validateBasemap(JSON.parse(text));$('mapBasemap').replaceChildren();mapLayers.clear();
   const styles={land:{fill:'#294b5b',stroke:'#5d7b89','stroke-width':.65},lakes:{fill:'#102b40',stroke:'#638faa','stroke-width':.55},rivers:{fill:'none',stroke:'#679bb4','stroke-width':.65},regions:{fill:'none',stroke:'#8da6b5','stroke-width':.8,'stroke-dasharray':'3 2'},countries:{fill:'none',stroke:'#d7c197','stroke-width':1.1}};
   for(const k of ['land','lakes','rivers','regions','countries']){
    const node=svg('path',{d:data[k],...styles[k],'fill-rule':'evenodd','vector-effect':'non-scaling-stroke','stroke-linejoin':'round','pointer-events':'none'});
    mapLayers.set(k,node);$('mapBasemap').append(node);
   }
   $('mapFallback').setAttribute('visibility','hidden');refreshMap();return true;
  }).catch(e=>{basePromise=null;throw e}).finally(()=>clearTimeout(timer));
 }
 return basePromise;
}
function renderMapPlaces(){
 if(!$('mapDetails').open)return;
 $('mapCities').replaceChildren();mapButtons.clear();$('mapNearbyList').replaceChildren();$('mapNearby').hidden=true;
 if(!mapPlaces)return;
 const node=$('locationMap'),rect=node.getBoundingClientRect();
 const {labels,nearby,scale}=layoutMapPlaces(mapPlaces,view,rect.width,rect.height,selected?.id??null);
 if(!scale)return;
 for(const row of labels){
  const p=row.place,id=String(p.id),g=svg('g',{'data-map-place':id,'class':'sky-map-place'});
  const dot=svg('circle',{cx:row.x,cy:row.y,r:row.radius,fill:row.chosen?'#f1d59f':'#a9d2f1',stroke:'#071a29','stroke-width':1,'vector-effect':'non-scaling-stroke'});
  const text=svg('text',{x:row.tx,y:row.ty,'font-size':row.fontSize,'font-weight':row.chosen?'750':'600',fill:row.chosen?'#ffe2a3':'#edf3f6',stroke:'#0d2230','stroke-width':2.6/scale,'paint-order':'stroke','stroke-linejoin':'round'},row.name);
  g.append(svg('title',{},placeName(p)),dot,text);$('mapCities').append(g);mapButtons.set(id,p);
 }
 $('mapNearby').hidden=!nearby.length;
 for(const p of nearby){
  const b=document.createElement('button');b.type='button';b.className='secondary sky-nearby-place';b.textContent=placeName(p);b.onclick=e=>{setLocation(p);if(e?.detail===0)$('mapNearbyHeading').focus({preventScroll:true})};$('mapNearbyList').append(b);
 }
}
async function openMapData(seq){
 if(!$('mapDetails').open)return;
 $('mapDataStatus').textContent='Loading local geographic detail and place names…';
 const [base,places]=await Promise.allSettled([loadBasemap(),allPlaces()]);
 if(seq!==mapOpenSeq||!$('mapDetails').open)return;
 $('mapDataStatus').textContent=base.status==='fulfilled'&&places.status==='fulfilled'?'Named localities · country and selected regional boundaries · major rivers and lakes.':base.status==='fulfilled'?'Geographic detail loaded; place names unavailable. Close and reopen to retry.':places.status==='fulfilled'?'Place names loaded; detailed basemap unavailable. Close and reopen to retry.':'Detailed map unavailable; pin and manual coordinates still work. Close and reopen to retry.';
 refreshMap();
}
$('mapDetails').addEventListener('toggle',()=>{const seq=++mapOpenSeq;if($('mapDetails').open)openMapData(seq)});
if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if($('mapDetails').open)renderMapPlaces()}).observe($('locationMap'));
function refreshMap(){
 const {x,y,w,h}=view,cx=x+w/2,cy=y+h/2;
 $('locationMap').setAttribute('viewBox',[x,y,w,h].join(' '));
 $('mapCross').setAttribute('d','M'+(cx-w*.02)+' '+cy+'H'+(cx+w*.02)+'M'+cx+' '+(cy-h*.04)+'V'+(cy+h*.04));
 $('mapPin').setAttribute('r',w*.012);
 $('mapPin').setAttribute('visibility',selected?'visible':'hidden');
 if(selected){$('mapPin').setAttribute('cx',selected.lon+180);$('mapPin').setAttribute('cy',90-selected.lat)}
 for(const k of ['regions','rivers'])if(mapLayers.has(k))mapLayers.get(k).setAttribute('visibility',view.w>(k==='regions'?95:40)?'hidden':'visible');
 renderMapPlaces();
 const c=mapCoords(cx,cy);$('mapStatus').textContent='Map centre: '+c.lat.toFixed(4)+'°, '+c.lon.toFixed(4)+'°';
}
function recenter(lat,lon,width=Math.min(view.w,8)){view=clampView(lon+180,90-lat,width);refreshMap()}
function updateTimePreview(){
 const mode=$('timeMode').value||'local',zone=$('timeZone').value.trim();
 $('zoneRow').hidden=mode==='utc';
 try{
  const r=resolveTime($('obsDate').value,$('obsTime').value,mode,zone,$('foldChoice').value);
  const prior=$('foldChoice').value;
  $('foldRow').hidden=r.candidates.length<2;$('foldChoice').replaceChildren();
  if(r.candidates.length>1){
   const label=document.createElement('option');label.value='';label.textContent='Choose a UTC instant';$('foldChoice').append(label);
   for(const utc of r.candidates){const opt=document.createElement('option');opt.value=utc;opt.textContent=utc.replace('T',' ').replace('.000Z',' UTC');$('foldChoice').append(opt)}
   $('foldChoice').value=r.candidates.includes(prior)?prior:'';
  }else $('foldChoice').value='';
  $('utcPreview').textContent=(r.utc?'Calculated UTC: '+r.utc.replace('T',' ').replace('.000Z',' UTC'):r.error)+(r.uncertain?' · Verify the historical time zone independently (before 1970).':'');
  return r;
 }catch(e){$('foldRow').hidden=true;$('foldChoice').value='';$('utcPreview').textContent=e.message;return {utc:null,error:e.message,candidates:[]}}
}
function cancelCaseSuggestion(){
 if(pendingCase){pendingCase=false;++locationSeq;
  $('casePrefillStatus').textContent='An edited observation cancelled the pending location suggestion. Use reported case details again if needed.';
 }
}
function setLocation(p,label){
 cancelCaseSuggestion();++searchSeq;++locationSeq;invalidate();selected=p;
 $('placeResults').replaceChildren();$('placeStatus').textContent='Location selected. Search again to change it.';
 $('lat').value=String(p.lat);$('lon').value=String(p.lon);
 $('timeZone').value=validZone(p.zone)?p.zone:'';
 $('foldChoice').value='';
 $('selectedPlace').replaceChildren();
 const strong=document.createElement('strong');strong.textContent=label||placeName(p);$('selectedPlace').append(strong);
 const description=document.createElement('span');description.textContent=' · '+(p.kind||'user-selected point')+' · '+p.lat.toFixed(4)+'°, '+p.lon.toFixed(4)+'°'+($('timeZone').value?' · Suggested zone: '+$('timeZone').value:' · Choose the observation time zone or UTC.');$('selectedPlace').append(description);
 if(p.source){const link=document.createElement('a');link.href=p.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Location source';$('selectedPlace').append(link)}
 recenter(p.lat,p.lon);updateTimePreview();
 $('calcStatus').textContent='Location selected. Confirm the observation date and time.';
}
function selectPoint(x,y){
 const p=mapCoords(x,y);setLocation({lat:Number(p.lat.toFixed(4)),lon:Number(p.lon.toFixed(4)),zone:'',kind:'approximate map pin'},'Map pin');
}
$('locationMap').addEventListener('click',e=>{
 const named=e.target?.closest?.('[data-map-place]'),p=named&&mapButtons.get(named.getAttribute('data-map-place'));
 if(p){setLocation(p);return}
 const svg=$('locationMap'),matrix=svg.getScreenCTM();if(!matrix)return;
 const point=svg.createSVGPoint();point.x=e.clientX;point.y=e.clientY;const local=point.matrixTransform(matrix.inverse());
 if(local.x<0||local.x>360||local.y<0||local.y>180)return;selectPoint(local.x,local.y);
});
for(const [id,factor,dx,dy] of [['mapIn',.5,0,0],['mapOut',2,0,0],['mapLeft',1,-.3,0],['mapRight',1,.3,0],['mapUp',1,0,-.3],['mapDown',1,0,.3]]){
 $(id).onclick=()=>{view=clampView(view.x+view.w/2+dx*view.w,view.y+view.h/2+dy*view.h,view.w*factor);refreshMap()};
}
$('mapReset').onclick=()=>{view=clampView(180,90,360);refreshMap()};
$('mapCentre').onclick=()=>selectPoint(view.x+view.w/2,view.y+view.h/2);
refreshMap();
async function runPlaceSearch(query,country=''){
 const seq=++searchSeq;const locSeq=locationSeq;
 $('placeResults').replaceChildren();
 if(query.trim().length<2){$('placeStatus').textContent='Enter at least two letters of a place name.';return}
 $('placeStatus').textContent='Searching the local place index…';
 try{
  const special=searchPlaces(landmarks,query,12,country),exact=special.find(p=>p.alias.toLowerCase()===query.trim().toLowerCase()||p.name.toLowerCase()===query.trim().toLowerCase());
  const matches=exact?[exact]:searchPlaces(await allPlaces(),query,12,country);
  if(seq!==searchSeq||locSeq!==locationSeq)return;
  $('placeStatus').textContent=matches.length?matches.length+' matching place'+(matches.length===1?'':'s')+' · choose the correct location.':'No matching towns or cities. Try a nearby larger place, use the map, or enter known coordinates.';
  for(const p of matches){const b=document.createElement('button');b.type='button';b.className='sky-place-option';b.textContent=placeName(p)+' · '+p.kind;b.onclick=()=>{setLocation(p);$('placeResults').replaceChildren();$('placeStatus').textContent='Place selected. Refine the approximate coordinates if needed.'};$('placeResults').append(b)}
 }catch(e){if(seq===searchSeq&&locSeq===locationSeq)$('placeStatus').textContent='Place index unavailable. Use the map or enter coordinates manually.'}
}
$('placeSearchForm').addEventListener('submit',e=>{e.preventDefault();cancelCaseSuggestion();++locationSeq;runPlaceSearch($('placeQuery').value)});
$('placeQuery').addEventListener('input',()=>{cancelCaseSuggestion();++searchSeq;++locationSeq;$('placeResults').replaceChildren();$('placeStatus').textContent='Select Find places to search.'});
$('timeMode').value='local';
try{for(const zone of Intl.supportedValuesOf('timeZone')){const opt=document.createElement('option');opt.value=zone;$('zoneList').append(opt)}}catch{}
function fillUTC(utc){const f=fieldsAtUTC(utc,$('timeMode').value,$('timeZone').value);$('obsDate').value=f.date;$('obsTime').value=f.time;$('foldChoice').value='';updateTimePreview();if(!$('foldRow').hidden){$('foldChoice').value=f.choice;updateTimePreview()}}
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
 $('timeMode').value='utc';setLocation({lat:0,lon:150,zone:'',kind:'illustrative test point'},'Verification fixture');$('height').value='0';fillUTC('2000-06-27T18:50:20Z');
 $('az').value='';$('el').value='';
};
function showCaseContext(){
 if(!caseContext)return;
 $('caseContext').hidden=false;$('fixture').hidden=true;$('fixtureNote').hidden=true;
 $('caseTitle').textContent=caseContext.reviewed?caseContext.title:'Archive case '+caseContext.id;
 $('caseDate').textContent=caseContext.eventLabel?'Reported event period: '+caseContext.eventLabel:'No reviewed event date/time mapped for this case.';
 $('caseArea').textContent=caseContext.area?'Reported area: '+caseContext.area:'No reviewed observer location mapped for this case.';
 $('caseCaution').textContent=caseContext.preSpaceAge?'This reported event predates the first artificial Earth satellite in 1957; orbital tracking cannot explain this event. Meteor, weather and other historical research may still be relevant.':caseContext.reviewed?'The archived area and reported date do not establish a precise UTC instant or observer position. Enter only source-supported coordinates and time.':'Consult the original record. Catalogue dates are not assumed to be observed event dates.';
 if(caseContext.source){$('caseSource').href=caseContext.source;$('caseSource').hidden=false;}
 $('shareCaseLabel').hidden=false;
 $('caseRegistryAttribution').hidden=!caseContext.placeQuery;
 $('useCaseDetails').hidden=!(caseContext.localDate||caseContext.placeRef||caseContext.placeQuery);
}
showCaseContext();
// The source-reviewed geography registry is a fixed file: no case ID leaves the browser.
if(caseContext&&!caseContext.reviewed&&/^uk-mod-ufo-\d{4}-p\d+-t\d+-r\d+$/.test(caseContext.id)){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 fixedData('/data/source-row-geography.json',controller.signal,250000).then(text=>{
  const reviewed=sourceRowContext(caseContext.id,JSON.parse(text));if(reviewed){caseContext=reviewed;showCaseContext()}
 }).catch(()=>{}).finally(()=>clearTimeout(timer));
}
$('useCaseDetails').onclick=async()=>{
 const c=caseContext;if(!c||!c.reviewed)return;
 cancelCaseSuggestion();invalidate();const request=++locationSeq;
 if(c.localDate){$('obsDate').value=c.localDate;$('obsTime').value='';$('foldChoice').value='';updateTimePreview()}
 $('casePrefillStatus').textContent=(c.localDate?'Reported date filled; time remains blank. ':'No exact reported day or time is established here. ')+(c.placeRef?'Finding the approximate locality reference…':c.placeQuery?'Choose the correct reported town from the search results.':'Enter a source-supported location.');
 if(c.placeRef){
  pendingCase=true;
  try{const p=landmarks.find(x=>x.id===c.placeRef)||(await allPlaces()).find(x=>x.id===c.placeRef);
   if(request!==locationSeq)return;if(!p)throw Error('Reference unavailable');
   pendingCase=false;setLocation(p);$('casePrefillStatus').textContent=(c.localDate?'Reported date was filled; verify the time. ':'Choose the reported date and time from the source. ')+'Approximate locality reference selected — not a verified witness location.';
  }catch{if(request===locationSeq){pendingCase=false;$('casePrefillStatus').textContent='Location reference unavailable. Search or choose a map point manually; verify the reported date and time.'}}
 }else if(c.placeQuery){$('placeQuery').value=c.placeQuery;runPlaceSearch(c.placeQuery,c.country||'')}
};
updateTimePreview();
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
 $('observationBasis').textContent=r.researchBasis?'Observation basis: '+r.researchBasis.position+' · '+r.researchBasis.timeBasis+(r.researchBasis.historicalTimeUncertain?' · pre-1970 timezone rules need independent verification.':'.') : '';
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
 e.preventDefault();cancelCaseSuggestion();invalidate();++importSeq;const seq=runSeq;
 try{
  const resolved=updateTimePreview();if(!resolved.utc)throw Error(resolved.error||'Enter an exact observation time.');const utc=resolved.utc;
  const input={latitude:$('lat').value,longitude:$('lon').value,heightM:$('height').value,utc,azimuth:$('az').value,elevation:$('el').value};
  const researchBasis={position:selected?.kind||'manually entered coordinates (not independently verified)',timeBasis:$('timeMode').value==='local'?'local civil time converted using browser timezone rules':'user-entered UTC',historicalTimeUncertain:!!resolved.uncertain,
   ...($('timeMode').value==='local'?{zone:$('timeZone').value.trim()}:{} )};
  const observation=parseObservation(input),year=new Date(observation.t).getUTCFullYear(),celestial=predictCelestial(input);
  let data=empty,note='',selectedSource='Astronomy Engine; no orbital catalogue';
  if(observation.t<SPACE_AGE){note='Before the first artificial Earth satellite (Sputnik 1, 4 October 1957). No artificial satellite candidates.';}
  else if($('sourceMode').value==='manual'){
   if(catalogue){data=catalogue;selectedSource=manualSource;note='Manually supplied element sets; source coverage is not independently established.';}
   else note='No manual orbital file loaded; astronomy is still available.';
  }else if(year>=1980&&year<=2004){
   // Render astronomy immediately while the selected satellite archive loads.
   note='Loading selected historical satellite records…';
   last={...predict(empty,input),celestial,orbitNote:note,researchBasis};render(last);$('calcStatus').textContent=note;
   $('export').disabled=true;
   const request=new AbortController();controller=request;const timeout=setTimeout(()=>request.abort(),12000);
   try{data=await orbitYear(year,request.signal);selectedSource='CelesTrak selected historical NORAD element sets, 1980–2004';
    note='Selected archive only: NOAA 6, 9, 12, 15, Mir and ISS (Zarya); sampled first/last valid elements per UTC day. Not a comprehensive satellite search.';}
   catch{note='Historical satellite file unavailable. Astronomy is shown; try manual TLE/OMM import.';}
   finally{clearTimeout(timeout);if(controller===request)controller=null;}
   if(seq!==runSeq)return;
  }else note='No automatic satellite data for this year. Import date-matched elements if available; astronomy is independent.';
  if(seq!==runSeq)return;
  source=selectedSource;last={...predict(data,input),celestial,orbitNote:note,researchBasis};render(last);$('export').disabled=false;$('calcStatus').textContent='Calculation completed locally.';
 }catch(e){if(seq===runSeq)$('calcStatus').textContent=e.message;}
});
// Editing an observation invalidates results rather than displaying obsolete predictions.
$('observation').addEventListener('input',e=>{
 invalidate();$('calcStatus').textContent='Observation changed. Recalculate when ready.';
 const id=e?.target?.id;
 if(id==='timeZone'||id==='timeMode')cancelCaseSuggestion();
 if(['lat','lon'].includes(id)){
  cancelCaseSuggestion();++locationSeq;++searchSeq;$('placeResults').replaceChildren();$('placeStatus').textContent='Manual coordinates selected. Search again to change them.';selected=null;$('timeZone').value='';$('foldChoice').value='';
  const lat=Number($('lat').value),lon=Number($('lon').value);
  if($('lat').value!==''&&$('lon').value!==''&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){selected={lat,lon};$('selectedPlace').textContent='Manually entered coordinates · '+lat+'°, '+lon+'° · Confirm the time zone.';recenter(lat,lon)}
  else{$('selectedPlace').textContent='Enter valid latitude and longitude.';refreshMap()}
 }
 if(['obsDate','obsTime','timeMode','timeZone'].includes(id))$('foldChoice').value='';
 updateTimePreview();
});
for(const [id,minutes] of [['backHour',-60],['backMinute',-1],['nextMinute',1],['nextHour',60]]){
 $(id).onclick=()=>{
  const r=updateTimePreview(),t=Date.parse(r.utc);
  if(!Number.isFinite(t)){$('calcStatus').textContent='Enter a valid, unambiguous time first.';return}
  const next=new Date(t+minutes*60000);
  fillUTC(next.toISOString());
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
