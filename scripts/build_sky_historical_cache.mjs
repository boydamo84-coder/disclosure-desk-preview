// Offline only: supply manually downloaded CelesTrak legacy ZIP contents as <slug>.txt.
// Never requests historical data from a live provider.
import fs from 'node:fs';import path from 'node:path';import {gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {prepareTle} from '../research-tools/sky/sky-core.mjs';
const input=process.argv[2];if(!input)throw Error('Supply directory containing original legacy .txt files');
const output=new URL('../research-tools/sky/history-v1/',import.meta.url);fs.mkdirSync(output,{recursive:true});
const sources={'noaa-06':'NOAA 6','noaa-09':'NOAA 9','noaa-12':'NOAA 12','noaa-15':'NOAA 15','mir':'Mir','zarya':'ISS (Zarya)'};
// Conservative verified lifetime bounds (exclude launch/re-entry day when only date is established).
const earliest={'noaa-06':'1980-01-01','noaa-09':'1984-12-13','noaa-12':'1991-05-15','noaa-15':'1998-05-14','mir':'1986-02-20','zarya':'1998-11-21'};
const rows=[],provenance=[];
for(const [slug,name] of Object.entries(sources)){
 const raw=fs.readFileSync(path.join(input,slug+'.txt')),lines=raw.toString('ascii').split(/\r?\n/).filter(l=>l.trim());
 if(lines.length%2)throw Error('Unpaired source records: '+slug);
 let valid=[],rejected=0;
 for(let i=0;i<lines.length;i+=20000){const p=prepareTle(lines.slice(i,i+20000).join('\n'));valid.push(...p.entries);rejected+=p.invalid}
 const before=valid.length;
 valid=valid.filter(r=>r.epoch>=Date.parse(earliest[slug])&&(slug!=='mir'||r.epoch<Date.parse('2001-03-23')));
 rejected+=before-valid.length;
 valid.sort((a,b)=>a.epoch-b.epoch);
 if(!valid.length||new Set(valid.map(r=>r.id)).size!==1)throw Error('Unexpected source: '+slug);
 const days=new Map();
 for(const r of valid){const day=new Date(r.epoch).toISOString().slice(0,10);if(!days.has(day))days.set(day,[r,r]);else days.get(day)[1]=r}
 // Two real, unaltered source records maximum per object/date, first and last valid epoch.
 const chosen=[...days.values()].flatMap(([a,b])=>a.epoch===b.epoch?[a]:[a,b]);
 rows.push(...chosen.map(r=>({...r,title:name})));
 provenance.push({name,id:valid[0].id,url:'https://celestrak.org/norad/archives/legacy/'+slug+'.zip',sourceTextSha256:createHash('sha256').update(raw).digest('hex'),firstEpoch:new Date(chosen[0].epoch).toISOString(),lastEpoch:new Date(chosen.at(-1).epoch).toISOString(),validSourceRecords:valid.length,rejectedSourceRecords:rejected,selectedRecords:chosen.length});
}
const years={};for(let year=1980;year<=2004;year++){
 const start=Date.UTC(year,0,1)-86400000,end=Date.UTC(year+1,0,1);
 const selected=rows.filter(r=>r.epoch>=start&&r.epoch<end).sort((a,b)=>a.epoch-b.epoch||a.id.localeCompare(b.id));
 const text=selected.map(r=>[r.title,...r.tle].join('\n')).join('\n')+'\n';
 const gz=gzipSync(text,{level:9});const file=year+'.tle.gz';fs.writeFileSync(new URL(file,output),gz);
 years[year]={file,records:selected.length,bytes:gz.length,sha256:createHash('sha256').update(gz).digest('hex')};
}
fs.writeFileSync(new URL('manifest.json',output),JSON.stringify({version:1,title:'Selected CelesTrak historical NORAD TLE archive',source:'https://celestrak.org/norad/archives/',attribution:'Historical NORAD element sets, archived by CelesTrak; original US space surveillance tracking data (USSPACECOM, where applicable).',sampling:'First and last valid original element set per satellite per UTC day. Previous December 31 included for age checks at year boundaries; not a full catalogue.',lifetimeChecks:["https://www.nasa.gov/wp-content/uploads/2023/04/sp-4012v8.pdf","https://www.nasa.gov/history/35-years-ago-launch-of-mir-space-stations-first-module/","https://www.nasa.gov/history/20-years-ago-space-station-mir-reenters-earths-atmosphere/","https://www.nasa.gov/international-space-station/zarya-module/"],retrieved:'2026-12-07',sources:provenance,years},null,2)+'\n');
console.log(provenance);console.log('Selected records',rows.length,'Compressed bytes',Object.values(years).reduce((s,v)=>s+v.bytes,0));
