/* UAPDisclosureDesk archive-wide research starter: derived metadata, never verified event evidence.
 * No network, storage, geocoding, uploads or private witness information. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DDResearchPack=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const kinds=new Set(['Featured investigation','Individual government case file','Individual government sighting log entry','Modern government UAP case / official report','Documented historical case']);
 const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const short=months.map(x=>x.slice(0,3));
 const states='Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split('|');
 const codes='AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
 const stateMap=new Map(states.flatMap((s,i)=>[[s.toLowerCase(),s],[codes[i].toLowerCase(),s]]));
 const idOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,150}$/.test(x);
 const str=(x,max=240)=>typeof x==='string'?x.trim().replace(/\s+/g,' ').slice(0,max):'';
 const norm=x=>str(x).normalize('NFKC').toLocaleLowerCase('en-GB').replace(/\s*,\s*/g,',');
 function url(v){try{const x=new URL(v);return x.protocol==='https:'&&!x.username&&!x.password&&!x.port&&x.hostname.includes('.')&&!/^(?:\d+\.){3}\d+$/.test(x.hostname)&&!x.hostname.endsWith('.local')?x:null}catch{return null}}
 function isoDate(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return null;const t=Date.parse(x+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===x?x:null;}
 const pad=x=>String(x).padStart(2,'0');
 function naraKey(v){const u=url(v);if(!u||u.hostname!=='catalog.archives.gov'||u.search)return null;const m=/^\/id\/(\d{5,15})\/?$/.exec(u.pathname);return m?'nara-file:'+m[1]:null;}
 function modDate(r,u){
  if(r.kind!=='Individual government sighting log entry'||r.dateType!=='reported sighting date'||u.hostname!=='assets.publishing.service.gov.uk'||!/^\/media\/[a-f0-9]{24}\/[^/]+\.pdf$/i.test(u.pathname)||u.search)return null;
  const i=/^uk-mod-ufo-(\d{4})-p(\d+)-t(\d+)-r(\d+)$/.exec(r.id);
  const m=/^UK Ministry of Defence UFO sighting log — (\d{1,2}) ([A-Za-z]{3}) (\d{4}) \(entry (\d+), page (\d+)\)$/.exec(r.title);
  if(!i||!m||i[1]!==m[3]||Number(i[1])!==r.year||Number(i[2])!==Number(m[5])||Number(i[4])+1!==Number(m[4])||u.hash!=='#page='+m[5])return null;
  const mon=short.indexOf(m[2])+1;if(!mon)return null;
  return isoDate(m[3]+'-'+pad(mon)+'-'+pad(m[1]));
 }
 function folder(r,u){
  if(r.kind!=='Individual government case file'||r.dateType!=='case-file folder year'||!naraKey(u.href)||r.id!=='nara-bluebook-'+naraKey(u.href).slice(10))return null;
  const m=/^Project Blue Book case file — (.+), ([A-Za-z]+) (\d{4})$/.exec(r.title);
  if(!m||Number(m[3])!==r.year)return null;
  const mon=months.indexOf(m[2])+1;if(!mon)return null;
  const place=/^([\p{L}][\p{L} .'-]{1,65}),\s*([A-Za-z .]{2,25})$/u.exec(m[1]);
  const state=place&&stateMap.get(place[2].trim().replace(/\./g,'').toLowerCase());
  return {period:m[3]+'-'+pad(mon),place:state?place[1].trim()+', '+state:null};
 }
 function mapJoin(r,md,u,pins){
  if(!md||!pins)return null;const rows=pins.get(r.id)||[];
  // A stable archive row ID, identical source page and reported date are required;
  // the existing map importer only publishes exact allowlisted town names.
  const valid=rows.filter(p=>p.id==='dd-'+r.id&&p.archiveRecordId===r.id&&p.locationPrecision==='approximate town centre'&&p.eventDate===md&&url(p.source)?.href===u.href&&Array.isArray(p.documents)&&p.documents.some(d=>url(d?.url)?.href===u.href)&&typeof p.city==='string'&&/^[\p{L}][\p{L} .'-]{1,65}, (?:England|Scotland|Wales|Northern Ireland)$/u.test(p.city));
  if(!valid.length||new Set(valid.map(p=>p.city)).size!==1||rows.length!==valid.length)return null;
  const [locality,region]=valid[0].city.split(', ');
  return {verified:true,locality,region,country:'United Kingdom',countryCode:'GB',language:'en',source:u.href};
 }
 // Reviewed town/county labels from exact public PDF pages; no coordinates or witness data.
 function sourceGeography(records,registry){
  const result=new Map(),claims=new Map(),counts=new Map(),byId=new Map();
  if(registry?.version!==1||!Array.isArray(registry.rows)||registry.rows.length>20000)return result;
  for(const r of records){const u=url(r?.url);if(!u)continue;const d=modDate(r,u);if(!d)continue;const k=u.href+'|'+d;counts.set(k,(counts.get(k)||0)+1);byId.set(r.id,{r,u,d,k});}
  const label=x=>typeof x==='string'&&/^[\p{L}][\p{L} .'-]{1,65}$/u.test(x)&&!/\b(?:road|street|lane|house|flat|avenue|near|unknown|not given)\b/i.test(x);
  const keys=['basis','eventDate','id','locality','region','reviewedOn','source'].sort().join('|');
  for(const row of registry.rows){if(!row||!idOK(row.id))continue;claims.set(row.id,(claims.get(row.id)||0)+1);}
  for(const row of registry.rows){
   if(!row||Object.keys(row).sort().join('|')!==keys||claims.get(row.id)!==1||row.basis!=='unique-reported-date-on-source-page'||!isoDate(row.reviewedOn)||!label(row.locality)||!label(row.region))continue;
   const hit=byId.get(row.id);if(!hit||counts.get(hit.k)!==1||row.source!==hit.u.href||row.eventDate!==hit.d)continue;
   result.set(row.id,{verified:true,locality:row.locality,region:row.region,country:'United Kingdom',countryCode:'GB',language:'en',source:row.source,basis:'official-report-town-county'});
  }
  return result;
 }
 function meta(r,pins,geography){
  if(!r||!idOK(r.id)||!str(r.title)||r.isWitness||r.witnessId||r.private)return null;
  const u=url(r.url);if(!u)return null;
  const isCase=kinds.has(r.kind),isPursue=Boolean(r.pursue)||String(r.kind||'').startsWith('PURSUE ');
  let date=null,precision=null,meaning=null,place=null,placeMeaning=null;
  const nara=isCase?naraKey(r.url):null,md=modDate(r,u),f=folder(r,u),joined=mapJoin(r,md,u,pins)||geography?.get(r.id);
  if(md){date=md;precision='day';meaning='Reported sighting date in MoD log title';}
  else if(f){date=f.period;precision='month';meaning='Case-file folder month (not verified sighting date)';}
  else if(!isPursue&&isCase&&r.dateType==='reported sighting date'&&isoDate(r.eventDate)){date=r.eventDate;precision='day';meaning='Reported sighting date in catalogue metadata';}
  else if(isPursue){if(Number.isInteger(r.documentYear)&&r.documentYear>=1800&&r.documentYear<=2100){date=String(r.documentYear);precision='year';meaning='Document/catalogue year; not a sighting date';}else meaning='Document year uncertain; release year is not an event date';}
  else if(Number.isInteger(r.year)&&r.year>=1800&&r.year<=2100){
   date=String(r.year);precision='year';meaning=str(r.dateType)||'Catalogue year; event date not established';
  }
  // Source place text is only a label, never coordinates or verified observer position.
  if(joined){place=joined.locality+', '+joined.region;placeMeaning=joined.basis==='official-report-town-county'?'Town/county label in original MoD report; not exact observation position':'Source-linked town-centre label; not exact observation position';}
  else if(isCase&&!isPursue&&str(r.city,100)){place=str(r.city,100);placeMeaning='Published archive place label (precision unverified)';}
  else if(f?.place){place=f.place;placeMeaning='Place named in case-file folder title (not verified observer position)';}
  const keys=[];
  if(nara)keys.push(nara);
  const dateKey=md?'mod-day:'+md:null;
  const folderKey=f?.place?'folder-place-month:'+norm(f.place)+'|'+f.period:null;
 const sameTownDayKey=joined?'mod-town-day:'+norm(joined.locality+', '+joined.region)+'|'+md:null;
  return {id:r.id,title:str(r.title,240),kind:str(r.kind,120),publisher:str(r.source,160),source:u.href,isCase,isPursue,date,precision,meaning,place,placeMeaning,keys,dateKey,folderKey,sameTownDayKey,
   eventDay:md||(!isPursue&&isCase&&r.dateType==='reported sighting date'?isoDate(r.eventDate):null),
   // Do not turn folder labels or catalogue coordinates into confirmed event geography.
   searchReady:Boolean(joined),
   discoveryRecord:joined?{id:r.id,title:'MoD UFO report · '+joined.locality+' · '+md,url:u.href,eventDate:md,eventYear:Number(md.slice(0,4)),discoveryGeo:joined}:null,
   gaps:[...(!isCase?['Verify whether this catalogue entry describes an individual event']:[]),...(!md&&!(!isPursue&&isCase&&r.dateType==='reported sighting date'&&isoDate(r.eventDate))?['Verify the actual reported event date/time']:['Verify local time and UTC conversion']), 'Verify observation location, bearing and elevation','Check original documents and independent reporting']};
 }
 function build(records,{evidence,people,mapRecords,sourceGeoRows}={}){
  const geography=sourceGeography(Array.isArray(records)?records:[],sourceGeoRows);
  const byId=new Map(),groups=new Map(),sourceLinks=new Map(),personLinks=new Map(),dossierCount=new Map(),pressCount=new Map();
  const add=(m,k,v)=>{if(!k)return;if(!m.has(k))m.set(k,new Set());m.get(k).add(v)};
  const pins=new Map();for(const p of Array.isArray(mapRecords)?mapRecords:[]){if(!p||!idOK(p.archiveRecordId))continue;if(!pins.has(p.archiveRecordId))pins.set(p.archiveRecordId,[]);pins.get(p.archiveRecordId).push(p)}
  for(const r of Array.isArray(records)?records:[]){const m=meta(r,pins,geography);if(!m||byId.has(m.id))continue;byId.set(m.id,m);for(const k of [...m.keys,m.dateKey,m.folderKey,m.sameTownDayKey])add(groups,k,m.id);}
  const alias=evidence?.version===1&&evidence.aliases&&typeof evidence.aliases==='object'?evidence.aliases:{};
  const canonical=id=>Object.hasOwn(alias,id)&&idOK(alias[id])?alias[id]:id;
  for(const e of evidence?.version===1&&Array.isArray(evidence.sources)?evidence.sources:[]){
   if(!e||!idOK(e.caseId)||!url(e.url))continue;add(sourceLinks,canonical(e.caseId),e.url);const key=naraKey(e.url);
   if(key&&byId.has(e.caseId))add(groups,key,e.caseId);
   dossierCount.set(canonical(e.caseId),(dossierCount.get(canonical(e.caseId))||0)+1);
  }
  for(const [id,rows] of Object.entries(evidence?.version===1&&evidence.press&&typeof evidence.press==='object'?evidence.press:{}))if(idOK(id)&&Array.isArray(rows))pressCount.set(canonical(id),rows.filter(x=>url(x?.url)).length);
  for(const p of people?.valid===true&&Array.isArray(people.links)?people.links:[])if(p&&idOK(p.caseId)&&typeof p.personId==='string'&&p.reviewStatus==='editorial-draft'&&p.eventVerified===false)add(personLinks,canonical(p.caseId),p.personId);
  // Reverse exact keys from source-reviewed dossiers; same object identifier = same file only.
  const reviewedKeys=new Map();
  for(const e of evidence?.version===1&&Array.isArray(evidence.sources)?evidence.sources:[]){const key=naraKey(e?.url);if(key&&byId.has(e.caseId))add(reviewedKeys,e.caseId,key)}
  const stats={records:byId.size,individualCaseRecords:0,knownReportedDay:0,folderMonth:0,placeLabel:0,reviewedExternalSearchReady:0,withDossierSources:0,withPressSources:0,withPersonLinks:0};
  for(const m of byId.values())if(m.isCase){stats.individualCaseRecords++;stats.knownReportedDay+=Number(!!m.eventDay);stats.folderMonth+=Number(m.meaning==='Case-file folder month (not verified sighting date)');stats.placeLabel+=Number(!!m.place);stats.reviewedExternalSearchReady+=Number(m.searchReady);stats.withDossierSources+=Number(dossierCount.has(canonical(m.id)));stats.withPressSources+=Number(pressCount.has(canonical(m.id)));stats.withPersonLinks+=Number(personLinks.has(canonical(m.id)));}
  function pack(id,limit=12){
   if(!Number.isInteger(limit)||limit<1||limit>30)throw Error('Invalid match limit');
   const m=byId.get(id);if(!m)return null;
   const exact=new Set(),folderMatches=new Set(),dayMatches=new Set(),townDayMatches=new Set();
   for(const k of new Set([...m.keys,...(reviewedKeys.get(id)||[])]))for(const other of groups.get(k)||[])if(other!==id)exact.add(other);
   if(m.folderKey)for(const other of groups.get(m.folderKey)||[])if(other!==id)folderMatches.add(other);
   if(m.dateKey)for(const other of groups.get(m.dateKey)||[])if(other!==id)dayMatches.add(other);
   if(m.sameTownDayKey)for(const other of groups.get(m.sameTownDayKey)||[])if(other!==id)townDayMatches.add(other);
   const idsToRows=(set,reason)=>[...set].sort().slice(0,limit).map(other=>({id:other,title:byId.get(other).title,source:byId.get(other).source,reason}));
   const c=canonical(id);
   return {metadata:m,coverage:{sourceLinks:sourceLinks.get(c)?.size||0,pressLinks:pressCount.get(c)||0,people:personLinks.get(c)?.size||0},
    exact:{count:exact.size,rows:idsToRows(exact,'Same NARA catalogue file — not independent evidence')},
    folder:{count:folderMatches.size,rows:idsToRows(folderMatches,'Same folder locality and month — research lead only; not proof of the same event')},
    townDay:{count:townDayMatches.size,rows:idsToRows(townDayMatches,'Same source-linked town and reported day — possible connection, not proof of same event')},
    day:{count:dayMatches.size,rows:idsToRows(dayMatches,'Same MoD reported date — date-only context, not a location or incident match')},
    eventVerified:false};
  }
  return {stats:Object.freeze(stats),pack,discoveryRecords:()=>[...byId.values()].flatMap(m=>m.discoveryRecord?[m.discoveryRecord]:[])};
 }
 return Object.freeze({meta,build,sourceGeography});
});
