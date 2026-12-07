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
