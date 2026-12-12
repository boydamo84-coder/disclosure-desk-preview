/* Private research snapshots: data-only validation shared by Boards and W.NE.
 * No network, storage, publication, or inferred evidence relationships. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.DDResearchSnapshots=api})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const text=(v,max=2000)=>typeof v==='string'?v.trim().slice(0,max):'';
 const safeUrl=value=>{try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=1800&&!/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[)/i.test(u.hostname)?u.href:''}catch{return ''}};
 const LIMIT=6, CAUTION='Source-attributed snapshot. A documented statement or authorship does not verify an event, prove corroboration, or establish a connection between incidents. Checked references refer only to published documents.';
 function dateInfo(value,precision){
  const s=typeof value==='string'?value.trim():'';
  if(!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(s))return null;
  const [y,m='01',d='01']=s.split('-'),p=precision||(['year','month','day'][s.split('-').length-1]);
  if(!['year','month','day'].includes(p)||Number(y)<1||Number(m)<1||Number(m)>12||Number(d)<1||Number(d)>31)return null;
  const dt=new Date(0);dt.setUTCFullYear(Number(y),Number(m)-1,Number(d));dt.setUTCHours(0,0,0,0);
  if(dt.getUTCFullYear()!==Number(y)||dt.getUTCMonth()!==Number(m)-1||dt.getUTCDate()!==Number(d))return null;
  if(p==='day'&&s.length!==10||p==='month'&&s.length<7)return null;
  const date=y+'-'+(p==='year'?'01':m)+'-'+(p==='day'?d:'01');
  return {date,datePrecision:p,display:date.slice(0,p==='year'?4:p==='month'?7:10)};
 }
 function recordedDate(value){
  const exact=dateInfo(value);if(exact)return exact;
  const s=text(value,120),m=s.match(/^(?:(\d{1,2})\s+)?([A-Za-z]+)\s+(\d{4})$/);
  if(!m)return null;
  const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
  const index=months.findIndex(x=>x===m[2].toLowerCase()||x.slice(0,3)===m[2].toLowerCase());
  if(index<0)return null;
  return dateInfo(m[3]+'-'+String(index+1).padStart(2,'0')+(m[1]?'-'+m[1].padStart(2,'0'):''));
 }
 function source(s){
  const url=safeUrl(s?.url);if(!url)return null;
  return {title:text(s.title,220)||url,url,publisher:text(s.publisher,180),locator:text(s.locator,400),date:text(s.date,40)};
 }
 function timelineEvent(v){
  if(!v||typeof v!=='object')return null;
  const di=dateInfo(v.date,v.datePrecision),title=text(v.title,500);if(!di||!title)return null;
  const src=(Array.isArray(v.sources)?v.sources:[]).slice(0,16).map(source).filter(Boolean);
  if(safeUrl(v.sourceUrl)&&!src.some(s=>s.url===safeUrl(v.sourceUrl)))src.unshift(source({url:v.sourceUrl,title:v.sourceTitle||'Original source'}));
  const sources=src.filter((s,i)=>src.findIndex(t=>t.url===s.url&&t.locator===s.locator)===i).slice(0,16);
  return {date:di.date,datePrecision:di.datePrecision,title,note:text(v.note,2000),...(v.evidenceType&&["Unclassified","Official record","Witness testimony","Scientific analysis","News reporting","Disputed claim","Researcher hypothesis","Other"].includes(v.evidenceType)?{evidenceType:v.evidenceType}:{}),sourceUrl:sources[0]?.url||'',sources,archiveEventId:text(v.archiveEventId,240),caseLabel:text(v.caseLabel,180),originalDate:text(v.originalDate,120),...(["above","below","auto"].includes(v.graphicLane)?{graphicLane:v.graphicLane}:{}),...(["auto","document","eye","science","news","question","star","clock","pin"].includes(v.graphicIcon)?{graphicIcon:v.graphicIcon}:{}),...(typeof v.graphicLabel==="string"?{graphicLabel:text(v.graphicLabel,100)}:{}),...(typeof v.graphicImage==="string"&&v.graphicImage.length<=18000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v.graphicImage)?{graphicImage:v.graphicImage}:{})};
 }
 const timeline=rows=>(Array.isArray(rows)?rows:[]).slice(0,250).map(timelineEvent).filter(Boolean);
 function graph(v){
  if(!v||!Array.isArray(v.nodes)||!Array.isArray(v.edges)||!v.nodes.length||v.nodes.length>100||v.edges.length>260)return null;
  const nodes=[],ids=new Set(),types=['case','person','claim','document','organisation'],statuses=['editorial-draft','draft-needs-review','context-only','source-page-unassessed','reviewed','proposed','disputed'];
  for(const n of v.nodes){
   const id=text(n?.id,240),label=text(n?.label,240);
   if(!id||!label||ids.has(id)||!types.includes(n.type))return null;
   ids.add(id);nodes.push({id,label,type:n.type,reviewStatus:statuses.includes(n.reviewStatus)?n.reviewStatus:'context-only',...(Number.isFinite(n.x)&&Number.isFinite(n.y)?{x:Math.max(0,Math.min(1,n.x)),y:Math.max(0,Math.min(1,n.y))}:{}),...(safeUrl(n.url)?{url:safeUrl(n.url)}:{})});
  }
  const edges=[];
  for(const e of v.edges){
   if(!ids.has(e?.from)||!ids.has(e?.to)||e.from===e.to||!text(e.relation,90))return null;
   const evidence=source(e.evidence);
   const reviewStatus=statuses.includes(e.reviewStatus)?e.reviewStatus:'context-only';
   // An imported snapshot is an attributed saved state, not a new review.
   if(reviewStatus==='reviewed'&&(!evidence||!evidence.locator))return null;
   edges.push({from:e.from,to:e.to,relation:text(e.relation,90),reviewStatus,roleLabel:text(e.roleLabel,160),evidence:evidence?{url:evidence.url,locator:evidence.locator,context:text(e.evidence.context,480)}:null});
  }
  const selectedCaseId=text(v.selectedCaseId,180)||'all';
  return {version:1,selectedCaseId,nodes,edges,truncated:v.truncated===true,
   savedAt:/^\d{4}-\d{2}-\d{2}T/.test(v.savedAt||'')?text(v.savedAt,40):'',
   label:text(v.label,180)||(selectedCaseId==='all'?'All curated cases':nodes.find(n=>n.type==='case')?.label||selectedCaseId),caution:CAUTION};
 }
 function graphs(rows){return (Array.isArray(rows)?rows:[]).slice(0,LIMIT).map(graph).filter(Boolean)}
 function fingerprint(g){return JSON.stringify([g.selectedCaseId,g.nodes,g.edges,g.truncated])}
 function dateLabel(v){return dateInfo(v.date,v.datePrecision)?.display||'Date unknown'}
 function labelRelation(v){return String(v||'').replace(/[_-]/g,' ')}
 return Object.freeze({LIMIT,CAUTION,safeUrl,dateInfo,recordedDate,dateLabel,timelineEvent,timeline,graph,graphs,fingerprint,labelRelation});
});
