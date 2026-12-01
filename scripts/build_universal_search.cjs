'use strict';
// Only explicitly public catalogue inputs. No account, localStorage, private
// submissions, unpublished research, chat, credentials, or arbitrary file crawl.
const fs=require('node:fs'),path=require('node:path');
module.exports=function build(root,archiveResearch){
 const load=n=>JSON.parse(fs.readFileSync(path.join(root,'data',n+'.json'),'utf8'));
 const clean=(v,max=300)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,max);
 const external=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}};
 const route=(tab,key,id)=>'/?dd_tab='+tab+'&'+key+'='+encodeURIComponent(id);
 const validId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9._:-]{0,179}$/i.test(id);
 const rows=[],seen=new Set();
 function add(r){
  const title=clean(r.title,260),href=String(r.href||'');
  if(!title||!/^\/(?!\/)[^\s<>"']{1,500}$/.test(href))return;
  const k=r.type+'|'+href+'|'+title;if(seen.has(k))return;seen.add(k);
  const source=external(r.source);
  const year=String(r.year||'').match(/\b(?:1[5-9]|20)\d{2}\b/)?.[0]||'';
  rows.push({type:r.type,title,href,publisher:clean(r.publisher,160),year,dateLabel:clean(r.dateLabel,120),description:clean(r.description,300),status:clean(r.status,150),source,format:r.format||'other',keywords:clean(r.keywords,500),featured:!!r.featured});
 }
 const links=load('public-person-case-links').links;
 const discovery=require('./build_public_discovery.cjs');
 const people=require('./build_editorial_pages.cjs').publicPeople(root);
 for(const p of people){
  if(!validId(p.id))continue;
  const related=links.filter(l=>l.personId===p.id).map(l=>l.caseLabel+' '+l.roleLabel);
  add({type:'People',title:p.name,href:'/people/'+p.id,publisher:'Public profile · Who’s Who',description:p.short||p.role,status:'Source-linked public involvement; not a credibility score',keywords:[p.role,...(p.category||[]),...related].join(' '),featured:true});
 }
 for(const r of load('curated-historical-cases')){
  if(!validId(r.id))continue;
  add({type:'Cases',title:r.title.replace(/^FEATURED INVESTIGATION\s*·\s*/i,''),href:route('archivePage','dd_archive_case',r.id),publisher:r.source,year:r.year,dateLabel:r.dateType,description:r.description,status:r.evidenceStatus,source:r.url,format:'editorial',keywords:[r.id,...links.filter(l=>l.caseId===r.id).map(l=>l.personName)].join(' '),featured:true});
 }
 for(const r of load('historical-news-archive')){
  if(!validId(r.id))continue;
  const format=/newspaper/i.test(r.kind)?'media':/scientific/i.test(r.kind)?'science':/government|declassified|official|original press release/i.test(r.kind)?'official':'other';
  add({type:'Archive',title:r.title,href:route('archivePage','dd_archive_case',r.id),publisher:r.source,year:r.year,dateLabel:r.dateType,description:r.description,status:r.evidenceStatus,source:r.url,format,keywords:[r.id,r.category,r.kind,r.location||r.city].join(' ')});
 }
 for(const d of archiveResearch.cases)for(const r of d.sources){
  if(!validId(d.id)||!external(r.url))continue;
  const format=(d.id==='featured-rendlesham-1980'&&r.id==='halt-memo')||/^official-|^archive-guide$/.test(r.basis)||r.section==='official'?'official':r.basis==='research-analysis'?'science':['press','media'].includes(r.section)?'media':'other';
  add({type:'Documents',title:r.title,href:route('archivePage','dd_archive_case',d.id)+'&dd_archive_source='+encodeURIComponent(r.id),publisher:r.publisher,year:r.date,dateLabel:r.date?'Source date '+r.date:'Source date not available',description:d.label+' · '+r.context,status:'Source attribution reviewed; claim requires separate evaluation',source:r.url,format,keywords:d.label+' '+r.section});
 }
 for(const r of load('pursue-index').records){
  if(!validId(r.key))continue;
  add({type:'Documents',title:r.title,href:'/pursue#record-'+r.key,publisher:r.agency,year:r.date||r.title,dateLabel:r.date?'Catalogue date as supplied: '+r.date:'Catalogue date not supplied',description:'PURSUE release '+r.release+' · '+r.kind+' · '+[r.identifier,r.location].filter(Boolean).join(' · '),status:'Official release catalogue · underlying explanation not established',source:r.source,format:'official',keywords:[r.identifier,r.virin,r.key,r.location].join(' ')});
 }
 const videoIds=new Set();
 for(const r of [...load('curated-official-videos'),...load('disclosure-clips')]){
  if(!validId(r.id)||r.videoAvailable===false||!external(r.source))continue;
  const key=r.youtubeId?'yt:'+r.youtubeId:r.dvidsId?'dvids:'+r.dvidsId:external(r.source);if(videoIds.has(key))continue;videoIds.add(key);
  add({type:'Videos',title:r.title.replace(/&#39;/g,"'").replace(/&amp;/g,'&'),href:route('clips','dd_videos',r.id),publisher:r.publisher,year:r.publishedAt,dateLabel:r.publishedAt?'Published '+r.publishedAt:'Publication date unavailable',description:r.description,status:r.status||r.evidenceStatus,source:r.source,format:r.evidenceStatus==='official'?'official':'media',keywords:r.group+' '+(r.archiveCaseId||'')});
 }
 for(const [slug,p] of Object.entries({...discovery.pages,...discovery.extraPages(root)})){
  if(slug.startsWith('people/'))continue;
  add({type:/case|investigation/i.test(p.tag||'')?'Cases':'Documents',title:p.heading,href:'/'+slug,publisher:'UAPDisclosureDesk · '+(p.tag||'Research guide'),description:p.description,status:'Source-linked editorial review',keywords:(p.sources||[]).map(s=>s[0]).join(' '),format:'editorial',featured:true});
 }
 for(const p of [
  ['rendlesham-forest-1980','Rendlesham Forest (1980): official record','Case dossier · Halt memorandum · RAF Woodbridge · DEFE 24/1512 and DEFE 24/1948/1','Cases'],
  ['roswell-1947','Roswell (1947): official record','Case dossier · Project Mogul · Air Force and GAO records','Cases'],
  ['foia-tracker','FOIA tracker','Official request histories · original responses · Pentagon 25-F-3215 and WHS 27-F-0917','Documents'],
  ['pursue','PURSUE — official UAP files','Original government documents, videos, images and audio','Documents'],
  ['baass-ten-month-report','BAASS ten-month report','Report guide · page references · source limitations','Documents'],
  ['sources','Sources & Archives','Source registry · original collections · reuse guidance','Tools'],
  ['world-uap-programmes','Worldwide UAP programmes','Government and scientific programmes by country','Tools'],
  ['investigations','Original investigations','Source-linked case dossiers and evidence methodology','Tools'],
  ['first-investigation','Try your first investigation','Guided source trail · no account needed','Tools'],
  ['guide','Guide & FAQ','Evidence DNA, Source Lineage, Contradiction Radar and research workflows','Tools'],
  ['research-edition','W.NE Research Studio','Write reports, citations, comparisons and local research','Tools'],
  ['?dd_tab=archivePage','Evidence Archive','Search historical collections by case, date or source','Tools'],
  ['?dd_tab=boards','Investigation Boards','Save leads, timeline events, graphs and private notes (your saved content is not indexed)','Tools'],
  ['research/r3-lab/','Hypothesis Lab (beta)','Compare competing explanations and find research gaps','Tools'],
  ['?dd_tab=mapPage','Disclosure Map','Explore documented approximate locations','Tools'],
  ['?dd_tab=watchRead','Watch & Read','Curated documentaries, books and podcasts','Tools'],
  ['?dd_tab=podcasts','Podcasts & Interviews','Public source-linked episodes','Tools'],
  ['?dd_tab=discussionsPage','Discussions','Open community forum; individual posts are not indexed','Tools'],
  ['?dd_tab=livePage','LIVE hearings','Official scheduled and recorded hearings','Tools']
 ])add({type:p[3],title:p[1],href:'/'+p[0],description:p[2],publisher:'UAPDisclosureDesk',format:'editorial',featured:true});
 return {version:1,rows};
};

// Column dictionaries keep repetitive catalogue metadata small without
// discarding provenance or forcing the browser to load the 11 MB source file.
module.exports.pack=function pack(rows){
 const fields=['type','publisher','dateLabel','description','status','format'];
 const dicts=fields.map(()=>[]),maps=fields.map(()=>new Map());
 const ref=(i,v)=>{const m=maps[i],d=dicts[i];if(!m.has(v)){m.set(v,d.length);d.push(v)}return m.get(v)};
 return {version:1,dicts,rows:rows.map(r=>[
  ref(0,r.type),r.title,r.href,ref(1,r.publisher),r.year,ref(2,r.dateLabel),
  ref(3,r.description),ref(4,r.status),r.source,ref(5,r.format),r.keywords,r.featured?1:0
 ])};
};
