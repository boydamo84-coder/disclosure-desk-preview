// Pure, local place discovery and explicit civil-time conversion. No network or storage.
export const landmarks=Object.freeze([Object.freeze({id:'rendlesham-forest-visitor',name:'Rendlesham Forest visitor area',alias:'Rendlesham Forest',country:'GB',region:'England',district:'Suffolk',lat:52.0844,lon:1.4302,zone:'Europe/London',population:0,source:'https://www.forestryengland.uk/rendlesham-forest',kind:'landmark reference (not the sighting point)'})]);
const fold=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\bsaint\b/g,'st').trim();
const labels=new Map();
let regions;try{regions=new Intl.DisplayNames(['en'],{type:'region'})}catch{}
export function countryName(code){if(!labels.has(code)){let v=code;try{v=regions?.of(code)||code}catch{}labels.set(code,v)}return labels.get(code)}
export function validZone(zone){if(typeof zone!=='string'||!zone||zone.length>100)return false;try{new Intl.DateTimeFormat('en-GB',{timeZone:zone});return true}catch{return false}}
export function validatePlaceRows(rows){
 if(!Array.isArray(rows)||rows.length>10000)throw Error('Unexpected place file');
 return rows.map(r=>{
  if(!Array.isArray(r)||r.length!==10||!Number.isInteger(r[0])||r[0]<=0||!r[1]||!r.slice(1,6).every(s=>typeof s==='string'&&s.length<300)||!(/^[A-Z]{2}$/.test(r[3]))||!Number.isFinite(r[6])||Math.abs(r[6])>90||!Number.isFinite(r[7])||Math.abs(r[7])>180||typeof r[8]!=='string'||r[8].length>100||!Number.isFinite(r[9])||r[9]<0)throw Error('Unexpected place record');
  return {id:r[0],name:r[1],alias:r[2],country:r[3],region:r[4],district:r[5],lat:r[6],lon:r[7],zone:r[8],population:r[9],kind:'approximate locality centre',source:'https://www.geonames.org/'+r[0]};
 });
}
export function searchPlaces(places,query,limit=12,country=''){
 const q=fold(query);if(q.length<2)return [];
 const words=q.split(' ').filter(Boolean),matches=[];
 for(const p of places){
  if(country&&p.country!==country)continue;
  const n=fold(p.name),a=fold(p.alias),c=fold(countryName(p.country)),r=fold(p.region),d=fold(p.district);
  const all=[n,a,c,r,d,p.country.toLowerCase(),p.country==='GB'?'uk great britain britain':p.country==='US'?'usa united states america':''].join(' ');
  if(!words.every(w=>all.includes(w))||!words.some(w=>n.includes(w)||a.includes(w)))continue;
  let rank=(n===q||a===q)?100:n.startsWith(q)||a.startsWith(q)?85:(n.startsWith(words[0])||a.startsWith(words[0]))?60:40;
  if(words.every(w=>n.includes(w)||a.includes(w)))rank+=5;
  if(p.kind?.startsWith('landmark'))rank+=10;
  matches.push({p,rank});
 }
 return matches.sort((a,b)=>b.rank-a.rank||b.p.population-a.p.population||a.p.name.localeCompare(b.p.name)||String(a.p.id).localeCompare(String(b.p.id))).slice(0,Math.max(1,Math.min(25,limit))).map(v=>v.p);
}
function wall(date,time){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}(?::\d{2})?$/.test(time))throw Error('Enter the reported date and time. A date alone is not enough to reconstruct the sky.');
 const iso=date+'T'+(time.length===5?time+':00':time),t=Date.parse(iso+'Z');
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,19)!==iso)throw Error('Enter a valid observation date and time.');
 return {iso,t};
}
function formatter(zone){return new Intl.DateTimeFormat('en-GB-u-ca-iso8601-nu-latn',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})}
function localISO(t,fmt){const p=Object.fromEntries(fmt.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year.padStart(4,'0')+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second}
export function resolveTime(date,time,mode='utc',zone='',choice=''){
 const w=wall(date,time);
 if(mode==='utc')return {utc:new Date(w.t).toISOString(),candidates:[new Date(w.t).toISOString()],uncertain:false};
 if(mode!=='local')throw Error('Choose a time basis.');
 const year=Number(date.slice(0,4));if(year<1900||year>2100)throw Error('Local time conversion is supported for 1900–2100. Use independently verified UTC outside this range.');
 if(!validZone(zone))throw Error('Choose a location time zone, or select UTC if your source already uses UTC.');
 const fmt=formatter(zone),offsets=new Set();
 // Sample both sides of any transition (including unusual historical offsets).
 for(let h=-48;h<=48;h+=6){const probe=w.t+h*3600000;const offset=Date.parse(localISO(probe,fmt)+'Z')-probe;if(Number.isFinite(offset))offsets.add(offset)}
 const epochs=[...offsets].map(o=>w.t-o).filter(t=>localISO(t,fmt)===w.iso).sort((a,b)=>a-b);
 const candidates=[...new Set(epochs)].map(t=>new Date(t).toISOString());
 if(!candidates.length)return {utc:null,candidates,error:'This local clock time did not exist in the selected zone (a clock change). Check the source or enter verified UTC.',uncertain:year<1970};
 if(candidates.length>1&&!candidates.includes(choice))return {utc:null,candidates,error:'This local clock time occurred more than once. Choose the UTC instant supported by the source.',uncertain:year<1970};
 return {utc:candidates.length===1?candidates[0]:choice,candidates,uncertain:year<1970};
}
export function fieldsAtUTC(utc,mode,zone){
 const t=Date.parse(utc);if(!Number.isFinite(t))throw Error('Invalid UTC instant.');
 const iso=mode==='local'?localISO(t,formatter(zone)):new Date(t).toISOString().slice(0,19);
 return {date:iso.slice(0,10),time:iso.slice(11,19),choice:new Date(t).toISOString()};
}
export function clampView(cx,cy,width){
 const w=Math.max(.25,Math.min(360,width)),h=w/2;
 return {x:Math.max(0,Math.min(360-w,cx-w/2)),y:Math.max(0,Math.min(180-h,cy-h/2)),w,h};
}
export function mapCoords(x,y){return {lat:Math.max(-90,Math.min(90,90-y)),lon:Math.max(-180,Math.min(180,x-180))}}
export function sourceRowContext(id,raw){
 if(!raw||!Array.isArray(raw.rows))return null;
 const row=raw.rows.find(r=>r.id===id&&r.basis==='unique-reported-date-on-source-page');
 if(!row||typeof row.locality!=='string'||!row.locality.trim()||row.locality.length>160||typeof row.region!=='string'||row.region.length>160||!/^\d{4}-\d{2}-\d{2}$/.test(row.eventDate)||!/^https:\/\/assets\.publishing\.service\.gov\.uk\/media\/[a-f0-9]+\/[A-Za-z0-9_.-]+\.pdf#page=\d+$/.test(row.source))return null;
 try{wall(row.eventDate,'00:00')}catch{return null}
 return {id,reviewed:true,title:row.locality+' · UK MOD report',area:row.locality+(row.region?', '+row.region:'')+', United Kingdom',eventLabel:row.eventDate+' (reported date; time not mapped)',period:row.eventDate,localDate:row.eventDate,placeQuery:row.locality,country:'GB',source:row.source};
}

// Fixed, trusted geometry paths only; never inject arbitrary SVG or HTML.
export function validateBasemap(value){
 const keys=['land','lakes','rivers','countries','regions'];
 if(value?.version!==2||!value.paths||Object.keys(value.paths).length!==keys.length)throw Error('Unexpected map data');
 let bytes=0;for(const key of keys){const d=value.paths[key];
  if(typeof d!=='string'||!d.length||d.length>1_000_000||!/^M[MLZ0-9.,]+$/.test(d))throw Error('Invalid map path');
  bytes+=d.length;
 }
 if(bytes>3_000_000)throw Error('Map data is too large');
 return value.paths;
}
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
// Place names are laid out in screen pixels, then projected back to map units.
// This preserves a readable label size at every zoom and avoids colliding labels.
export function layoutMapPlaces(places,view,viewportWidth,viewportHeight,selectedId=null){
 const scale=Math.min(viewportWidth/view.w,viewportHeight/view.h);
 if(!Number.isFinite(scale)||scale<=0)return {labels:[],nearby:[],scale:0};
 const sw=view.w*scale,sh=view.h*scale,centreX=sw/2,centreY=sh/2;
 if(sw<100||sh<50)return {labels:[],nearby:[],scale};
 const points=[];
 for(const place of places){
  const x=(place.lon+180-view.x)*scale,y=(90-place.lat-view.y)*scale;
  if(x<5||y<5||x>sw-5||y>sh-5)continue;
  const chosen=selectedId!==null&&String(place.id)===String(selectedId);
  const d=Math.hypot((x-centreX)/Math.max(1,sw),(y-centreY)/Math.max(1,sh));
  // World and continental views prioritise larger cities; at local zoom, names of smaller towns become eligible.
  const minimum=view.w>=100?500_000:view.w>=40?100_000:view.w>=16?25_000:0;
  if(!chosen&&place.population<minimum)continue;
  points.push({place,x,y,chosen,d,score:(chosen?1000:0)+Math.log10(1+place.population)-(view.w<=16?3:1)*d});
 }
 points.sort((a,b)=>b.score-a.score||a.d-b.d||String(a.place.id).localeCompare(String(b.place.id)));
 const occupied=[],labels=[],limit=Math.min(38,Math.max(5,Math.floor(sw*sh/2700)));
 for(const point of points){
  if(labels.length>=limit)break;
  const {place,x,y,chosen}=point;
  const runes=Array.from(place.name),name=runes.length>27?runes.slice(0,26).join('')+'…':place.name;
  const fontPx=chosen?13:12;
  const textW=Math.min(sw-12,Math.max(24,Array.from(name).reduce((s,c)=>s+(c.codePointAt(0)>0x2ff?fontPx:fontPx*.69),0)+5));
  const textH=fontPx+5,dot={x:x-4,y:y-4,w:8,h:8};
  if(occupied.some(o=>overlaps(o,dot)))continue;
  const placements=[{x:x+7,y:y-textH/2},{x:x-7-textW,y:y-textH/2},{x:x-textW/2,y:y-7-textH},{x:x-textW/2,y:y+7}];
  const box=placements.map(b=>({...b,w:textW,h:textH})).find(b=>b.x>=2&&b.y>=2&&b.x+b.w<=sw-2&&b.y+b.h<=sh-2&&!occupied.some(o=>overlaps(o,b)));
  if(!box)continue;
  occupied.push(dot,box);
  labels.push({place,name,x:view.x+x/scale,y:view.y+y/scale,tx:view.x+(box.x+2)/scale,ty:view.y+(box.y+fontPx+1)/scale,fontSize:fontPx/scale,radius:(chosen?4:2.8)/scale,chosen,box});
 }
 // Closest named places in the local view provide large, keyboard-accessible alternatives to map dots.
 const nearby=(view.w<=16?points.slice().sort((a,b)=>Number(b.chosen)-Number(a.chosen)||a.d-b.d||b.score-a.score):points).slice(0,6).map(p=>p.place);
 return {labels,nearby,scale};
}
