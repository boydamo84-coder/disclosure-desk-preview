// UAPDisclosureDesk. Local orbital predictions; never an object identification.
import * as sat from './vendor/satellite-js/index.mjs';
export const MODEL='satellite.js 6.0.1 · SGP4';
export const MAX_ROWS=20000, MAX_AGE_HOURS=24;
export const SPACE_AGE=Date.parse('1957-10-04T19:28:34Z');
// Conservative day-level Mir re-entry cutoff: NASA record, 23 March 2001.
const MIR_END=Date.parse('2001-03-23T00:00:00Z');
const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
function num(value){
 if(typeof value!=='number'&&typeof value!=='string'||String(value).trim()==='')return NaN;
 return Number(value);
}
const fields={MEAN_MOTION:[0.01,20],ECCENTRICITY:[0,0.999999],INCLINATION:[0,180],RA_OF_ASC_NODE:[0,360],ARG_OF_PERICENTER:[0,360],MEAN_ANOMALY:[0,360],BSTAR:[-100,100],MEAN_MOTION_DOT:[-100,100],MEAN_MOTION_DDOT:[-100,100]};
function epochTime(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z?$/.test(value))return null;
 const text=value.endsWith('Z')?value:value+'Z',t=Date.parse(text);
 if(!finite(t)||new Date(t).toISOString().slice(0,19)!==text.slice(0,19))return null;
 return t;
}
function record(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 let id=String(raw.NORAD_CAT_ID??'');
 if(!/^\d{1,9}$/.test(id)||Number(id)<=0)return null;
 id=String(Number(id));
 const epoch=epochTime(raw.EPOCH);
 if(epoch===null||epoch<SPACE_AGE)return null;
 // CelesTrak omits known defaults. If the fields are present, require SGP4/Earth/TEME/UTC.
 for(const [k,v] of Object.entries({CENTER_NAME:'EARTH',REF_FRAME:'TEME',TIME_SYSTEM:'UTC',MEAN_ELEMENT_THEORY:'SGP4'}))
  if(raw[k]!==undefined&&String(raw[k]).toUpperCase()!==v)return null;
 const values={NORAD_CAT_ID:Number(id),EPOCH:new Date(epoch).toISOString()};
 for(const [k,[lo,hi]] of Object.entries(fields)){
  const n=num(raw[k]);if(!finite(n)||n<lo||n>hi)return null;values[k]=n;
 }
 const title=typeof raw.OBJECT_NAME==='string'?raw.OBJECT_NAME.trim().slice(0,100):'';
 return {id,title:title||'NORAD '+id,epoch,values};
}
export function prepare(raw){
 if(!Array.isArray(raw)||raw.length>MAX_ROWS)throw Error('Expected an OMM JSON array with at most '+MAX_ROWS+' entries.');
 const entries=[],seen=new Set();let invalid=0;
 for(const row of raw){
  const r=record(row);
  if(!r){invalid++;continue}
  const key=r.id+'|'+r.epoch;
  if(seen.has(key)){invalid++;continue}
  try{
   const rec=sat.json2satrec(r.values);
   if(rec.error)throw Error('Invalid orbit');
   entries.push({id:r.id,title:r.title,epoch:r.epoch,rec,values:r.values});seen.add(key);
  }catch{invalid++}
 }
 return {entries,invalid,inputCount:raw.length};
}
// Strict legacy 2LE / 3LE import. Use OMM for newer six-digit identifiers.
export function tleChecksum(line){
 if(typeof line!=='string'||line.length!==69||!/^\d$/.test(line[68]))return false;
 let sum=0;for(const c of line.slice(0,68))sum+=/^\d$/.test(c)?Number(c):c==='-'?1:0;
 return sum%10===Number(line[68]);
}
function tleRecord(line1,line2,title){
 if(!tleChecksum(line1)||!tleChecksum(line2)||!/^1 [0-9]{5}[A-Z] /.test(line1)||!/^2 [0-9]{5} /.test(line2))return null;
 if(line1.slice(2,7)!==line2.slice(2,7))return null;
 const id=String(Number(line1.slice(2,7)));if(id==='0')return null;
 if(!/^\d{2}$/.test(line1.slice(18,20))||!/^\d{3}\.\d{8}$/.test(line1.slice(20,32)))return null;
 const yy=Number(line1.slice(18,20)),year=yy<57?2000+yy:1900+yy;
 const epochDay=Number(line1.slice(20,32)),start=Date.UTC(year,0,1),days=(Date.UTC(year+1,0,1)-start)/86400000;
 if(epochDay<1||epochDay>=days+1)return null;
 const ep=start+(epochDay-1)*86400000;
 if(ep<SPACE_AGE)return null;
 const angle=(from,to,max)=>{const f=line2.slice(from,to).trim();return /^\d{1,3}\.\d{4}$/.test(f)&&Number(f)<=max};
 if(!angle(8,16,180)||!angle(17,25,360)||!angle(34,42,360)||!angle(43,51,360))return null;
 if(!/^\d{7}$/.test(line2.slice(26,33))||!/^\d{1,2}\.\d{8}$/.test(line2.slice(52,63).trim()))return null;
 const meanMotion=Number(line2.slice(52,63));if(meanMotion<.01||meanMotion>20)return null;
 if(!/^[ +\-]\.\d{8}$/.test(line1.slice(33,43))||!(/^[ +\-]\d{5}[+\-]\d$/.test(line1.slice(44,52)))||!(/^[ +\-]\d{5}[+\-]\d$/.test(line1.slice(53,61))))return null;
 // Explicit ephemeris type 0 for standard SGP4.
 if(line1[62]!=='0')return null;
 try{
  const rec=sat.twoline2satrec(line1,line2);if(rec.error||!finite(rec.jdsatepoch))return null;
  return {id,title:(title||'NORAD '+id).slice(0,100),epoch:Math.round(ep),tle:[line1,line2]};
 }catch{return null}
}
export function prepareTle(text){
 if(typeof text!=='string'||text.length>20_000_000)throw Error('TLE text must be at most 20 MB.');
 const lines=text.replace(/^﻿/,'').split(/\r?\n/).filter(x=>x.trim());const rows=[],seen=new Set();
 let invalid=0,inputCount=0;
 for(let i=0;i<lines.length;){
  let title='';
  if(!lines[i].startsWith('1 ')&&!lines[i].startsWith('2 ')){title=lines[i++].replace(/^0 /,'').trim();if(title.length>100||/[\x00-\x1f]/.test(title))throw Error('Invalid TLE name line.');}
  const a=lines[i++],b=lines[i++];
  if(!a?.startsWith('1 ')||!b?.startsWith('2 '))throw Error('Unpaired TLE lines; verify file format.');
  if(++inputCount>MAX_ROWS)throw Error('TLE file exceeds '+MAX_ROWS+' entries.');
  const r=tleRecord(a,b,title);
  if(!r||seen.has(r.id+'|'+r.epoch)){invalid++;continue}
  seen.add(r.id+'|'+r.epoch);rows.push(r);
 }
 return {entries:rows,invalid,inputCount};
}
export function prepareFile(text){
 if(typeof text!=='string'||!text.trim())throw Error('Orbital file is empty.');
 const clean=text.replace(/^﻿/,'');return clean.trimStart().startsWith('[')?{...prepare(JSON.parse(clean)),format:'OMM JSON'}:{...prepareTle(clean),format:'TLE'};
}
export function parseObservation(input){
 const latitude=num(input.latitude),longitude=num(input.longitude),heightM=num(input.heightM??0);
 if(!finite(latitude)||Math.abs(latitude)>90||!finite(longitude)||Math.abs(longitude)>180||!finite(heightM)||heightM< -500||heightM>9000)throw Error('Enter valid observer latitude, longitude and altitude.');
 const t=epochTime(input.utc);
 if(t===null)throw Error('Enter an exact UTC date and time (include seconds).');
 let target=null;
 if(input.azimuth!==undefined&&input.azimuth!==''||input.elevation!==undefined&&input.elevation!==''){
  const azimuth=num(input.azimuth),elevation=num(input.elevation);
  if(!finite(azimuth)||azimuth<0||azimuth>=360||!finite(elevation)||elevation<0||elevation>90)throw Error('Enter both bearing (0–359.999°) and elevation (0–90°), or leave both blank.');
  target={azimuth,elevation};
 }
 return {latitude,longitude,heightM,t,target};
}
const rad=n=>n*Math.PI/180,deg=n=>n*180/Math.PI;
export function separation(a,b){
 const x=rad(a.elevation),y=rad(b.elevation),d=rad(a.azimuth-b.azimuth);
 return deg(Math.acos(Math.min(1,Math.max(-1,Math.sin(x)*Math.sin(y)+Math.cos(x)*Math.cos(y)*Math.cos(d)))));
}
export function predict(prepared,input){
 const o=parseObservation(input),date=new Date(o.t),gmst=sat.gstime(date);
 const observer={latitude:rad(o.latitude),longitude:rad(o.longitude),height:o.heightM/1000};
 const best=new Map();let unusable=0;
 // An epoch after the observation is not acceptable for historical reconstruction.
 for(const e of prepared.entries){
  const age=(o.t-e.epoch)/3600000;
  if(o.t<SPACE_AGE||e.epoch<SPACE_AGE||(e.id==='16609'&&o.t>=MIR_END)||age<0||age>MAX_AGE_HOURS){unusable++;continue}
  if(!best.has(e.id)||best.get(e.id).epoch<e.epoch)best.set(e.id,e);
 }
 const above=[];let errors=0,below=0;
 for(const e of best.values()){
  try{
   // Propagator mutates its state; reinitialize for every independent observation.
   const rec=e.tle?sat.twoline2satrec(...e.tle):sat.json2satrec(e.values),p=sat.propagate(rec,date);
   if(rec.error||!p||!p.position||!['x','y','z'].every(k=>finite(p.position[k])))throw Error('Propagation failed');
   const radius=Math.hypot(p.position.x,p.position.y,p.position.z);
   if(radius<6371||radius>1e6)throw Error('Unphysical position');
   const look=sat.ecfToLookAngles(observer,sat.eciToEcf(p.position,gmst));
   const azimuth=(deg(look.azimuth)+360)%360,elevation=deg(look.elevation);
   if(!finite(azimuth)||!finite(elevation)||!finite(look.rangeSat)||look.rangeSat<=0)throw Error('Invalid look angles');
   if(elevation<0){below++;continue}
   const row={id:e.id,title:e.title,epoch:new Date(e.epoch).toISOString(),ageHours:(o.t-e.epoch)/3600000,azimuth,elevation,rangeKm:look.rangeSat};
   if(o.target)row.separation=separation(row,o.target);
   above.push(row);
  }catch{errors++}
 }
 above.sort((a,b)=>o.target?a.separation-b.separation||b.elevation-a.elevation:b.elevation-a.elevation);
 return {model:MODEL,utc:date.toISOString(),catalogueCount:prepared.inputCount,validEntries:prepared.entries.length,invalid:prepared.invalid,epochExcluded:unusable,uniqueUsable:best.size,below,errors,above,hasCoverage:best.size>errors,observer:{latitude:o.latitude,longitude:o.longitude,heightM:o.heightM},target:o.target};
}
// Geometric topocentric positions; neither refraction nor visible brightness is modelled.
export function predictCelestial(input,engine=globalThis.Astronomy){
 const o=parseObservation(input),date=new Date(o.t),year=date.getUTCFullYear();
 if(year<1900||year>2100)return {available:false,reason:'Astronomy is supported for 1900–2100 UTC.',objects:[]};
 if(!engine)return {available:false,reason:'Astronomy model unavailable.',objects:[]};
 try{
  const observer=new engine.Observer(o.latitude,o.longitude,o.heightM);
  const objects=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'].map(name=>{
   const eq=engine.Equator(name,date,observer,true,true),h=engine.Horizon(date,observer,eq.ra,eq.dec);
   if(!finite(h.azimuth)||!finite(h.altitude))throw Error('Invalid celestial position');
   const row={title:name,azimuth:h.azimuth,elevation:h.altitude};
   if(o.target)row.separation=separation(row,o.target);
   return row;
  });
  return {available:true,model:'Astronomy Engine 2.1.19 · geometric horizon',objects};
 }catch{return {available:false,reason:'Astronomy calculation failed.',objects:[]}}
}
export function polar(azimuth,elevation,radius=100){
 const r=radius*(90-elevation)/90,a=rad(azimuth);
 return {x:r*Math.sin(a),y:-r*Math.cos(a)};
}
// Metadata only. Coordinates stay local, included only when explicitly selected.
export function snapshot(result,{includeLocation=false,source='User-imported orbital elements'}={}){
 const data={version:1,kind:'orbital-prediction',model:result.model,utc:result.utc,source:String(source).slice(0,200),
  coverage:{validEntries:result.validEntries,epochExcluded:result.epochExcluded,errors:result.errors,above:result.above.length},
  candidates:result.above.slice(0,50).map(({id,title,epoch,ageHours,azimuth,elevation,rangeKm,separation})=>({id,title,epoch,ageHours,azimuth,elevation,rangeKm,...(finite(separation)?{separation}:{})})),
  caution:'Calculated positions, not observed objects or a confirmed identification. Visible brightness is not calculated. Time and calculated directions can indirectly reveal observer location even when exact coordinates are omitted.'};
 if(result.celestial)data.celestial=result.celestial;
 if(result.researchBasis){
  const {position,timeBasis,historicalTimeUncertain,zone}=result.researchBasis;
  data.observationBasis={position,timeBasis,historicalTimeUncertain:!!historicalTimeUncertain};
  // The timezone can indirectly expose the location. Export it only with explicit location opt-in.
  if(includeLocation&&zone)data.observationBasis.timeZone=zone;
 }
 if(result.orbitNote)data.orbitNote=result.orbitNote;
 if(includeLocation)data.observer=result.observer;
 if(result.target)data.target=result.target;
 return data;
}
