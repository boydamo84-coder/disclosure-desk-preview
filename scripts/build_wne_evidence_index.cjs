'use strict';
// Derive a read-only discovery index from existing APPROVED public records.
// Metadata is for discovery, not an independent determination of the claim.
const fs=require('node:fs'),path=require('node:path');
module.exports=function build(root){
 const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const str=(v,n=600)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n);
 const url=v=>{try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}};
 const groups={
  'Case dossiers':load('data/curated-historical-cases.json'),
  'PURSUE releases':load('data/pursue-index.json').records.map(r=>({...r,id:r.key,url:r.source,source:r.agency,year:(r.date||'').match(/\b(?:19|20)\d{2}\b/)?.[0]||'',description:'Official release catalogue entry; inspect the original record. '+str(r.identifier,80),evidenceStatus:'Official catalogue record; explanation not established'})),
  'Historical archive':load('data/historical-news-archive.json'),
  'Video library':[...load('data/curated-official-videos.json'),...load('data/disclosure-clips.json')].map(r=>({...r,url:r.source,source:r.publisher,year:r.publishedAt?.slice(0,4),dateType:'Publication year (not necessarily incident year)',kind:'Video',evidenceStatus:r.status||r.evidenceStatus})),
  'Map records':load('data/disclosure-map.json').map(r=>({...r,url:r.source,source:r.documents?.[0]?.publisher||'Public map record',location:r.city,year:r.eventDate?.slice(0,4),description:r.desc,evidenceStatus:'Mapped record; location may be approximate'})),
  'FOIA tracker':[
   {id:'whs-27-f-0917-decision',title:'WHS FOIA 27-F-0917 — administrative decision extract',source:'Washington Headquarters Services',url:'https://uapdisclosuredesk.com/data/foia/27-f-0917-decision-extract.pdf',year:2026,description:'Redacted administrative decision excerpt, not a physical UAP determination.',kind:'FOIA record',category:'FOIA',evidenceStatus:'Published document extract'},
   {id:'whs-27-f-0917-referral',title:'WHS 27-F-0917 / Pentagon 25-F-3215 — NAVAIR referral and interim response extracts',source:'NAVAIR / Pentagon FOIA',url:'https://uapdisclosuredesk.com/data/foia/27-f-0917-referral-extracts.pdf',year:2025,description:'Selected referral and interim response excerpts; not complete case files.',kind:'FOIA record',category:'FOIA',evidenceStatus:'Published document extracts'}
  ]
 };
 const seen=new Set(),rows=[];
 for(const [collection,records] of Object.entries(groups))for(const r of records){
  const title=str(r.title,240),id=str(r.id||r.identifier,160),href=url(r.url);
  if(!title||!id||!href)continue;
  const key=collection+'|'+id;if(seen.has(key))continue;seen.add(key);
  rows.push({id:key,title,collection,year:str(r.year,20),location:str(r.location||r.city||r.country,150),category:str(r.category||r.kind,100),publisher:str(r.source,160),source:href,description:str(r.description,500),evidenceStatus:str(r.evidenceStatus||r.status||'Catalogue metadata — inspect original source',240),dateType:str(r.dateType||r.date,150)});
 }
 return rows;
};
if(require.main===module){const rows=module.exports(path.resolve(__dirname,'..'));process.stdout.write(JSON.stringify(rows)+'\n')}
