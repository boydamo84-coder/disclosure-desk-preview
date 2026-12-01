'use strict';
const fs=require('node:fs'),path=require('node:path');
const sourceUrl=url=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
function publicPeople(root){
 const read=n=>JSON.parse(fs.readFileSync(path.join(root,'data',n),'utf8'));
 const extra=read('public-people-directory-additions-m58.json');
 return [...read('public-people-directory.json').people,...extra.people.filter(p=>extra.enabledProfileIds.includes(p.id))].sort((a,b)=>a.name.localeCompare(b.name,'en'));
}
const cases={
 'uss-nimitz-2004':{
 heading:'USS Nimitz / Tic Tac encounter (2004)',description:'Trace the reported November 2004 Navy encounter through David Fravor’s congressional testimony and the Department of Defense’s official video release.',tag:'Archive case · Source-linked editorial summary',
 sections:[
 ['Reported observation','David Fravor’s 2023 congressional statement describes a November 2004 flight with another Navy aircraft, a disturbance on the ocean surface and a white object he described as Tic Tac-shaped. It is a retrospective first-person account of his observation, not the original sensor data.'],
 ['Video and testimony are distinct records','The Department of Defense confirmed the official release of three historical Navy videos on 27 April 2020: one recorded in November 2004 and two recorded in January 2015. The latter two are separate events. Fravor’s testimony and the video release should be cited independently; neither establishes every reported detail.'],
 ['Questions to investigate','Compare the testimony against the precise timing, viewing geometry, instrument records and any contemporaneous documentation that becomes publicly available. Record missing metadata rather than inferring performance or origin. The referral tracker follows the separate administrative paperwork behind the video release.']],
 sources:[['House hearing materials, 26 July 2023','https://docs.house.gov/Committee/Calendar/ByEvent.aspx?EventID=116282'],['Printed hearing record (US Government Publishing Office)','https://www.govinfo.gov/content/pkg/CHRG-118hhrg53022/html/CHRG-118hhrg53022.htm'],['DoD official Navy video release, 27 April 2020','https://www.defense.gov/News/Releases/release/article/2165713/statement-by-the-department-of-defense-on-the-release-of-historical-navy-videos/']],
 related:[['Full interactive case dossier','/?dd_tab=archivePage&dd_archive_case=featured-nimitz-2004'],['David Fravor profile','/people/david-fravor'],['Navy video referral','/pentagon-navy-video-referral'],['Original research','/investigations']]
 },
 'japan-airlines-1628':{
 heading:'Japan Airlines Flight 1628 (1986)',description:'Explore the National Archives’ FAA records relating to the November 1986 Japan Airlines Flight 1628 reported UFO observation over Alaska.',tag:'Archive case · Source-linked editorial summary',
 sections:[
 ['Reported event','The crew of Japan Airlines Flight 1628 reported unusual observations over Alaska on 17 November 1986. The episode is documented in an FAA records series held by the US National Archives. The existence of the records establishes an investigation and associated reports, not the identity of the reported objects.'],
 ['Use the FAA collection','The National Archives catalogue identifies the series relating to the Japan Airlines incident as identifier 733667. Consult the originating material for the reports, communications and records actually held. Cite individual documents and their dates rather than treating a catalogue title as a finding.'],
 ['Research questions','Distinguish crew observations, air traffic communications and any instrument information. Synchronise timestamps only when the original documents support them. A later retelling need not be an independent account; missing records, uncertainty and competing interpretations belong in the case notes.']],
 sources:[['FAA incident records, National Archives identifier 733667','https://catalog.archives.gov/id/733667'],['National Archives overview of UFO-related records','https://www.archives.gov/news/articles/do-records-show-proof-of-ufos']],
 related:[['Evidence Archive','/?dd_tab=archivePage'],['US UAP record groups','/nara-uap-bulk-records'],['Sources and archives','/sources']]
 },
 'trans-en-provence-1981':{
 heading:'Trans-en-Provence UFO report (1981)',description:'Read the French GEIPAN case materials for the reported Trans-en-Provence encounter, including the investigation of physical traces and its limitations.',tag:'Archive case · Source-linked editorial summary',
 sections:[
 ['Reported event','A witness reported an unusual object and a ground mark in Trans-en-Provence, France, on 8 January 1981. The French official case archive preserves the account and the subsequent investigation. The reported object and the observed traces are distinct parts of the evidence.'],
 ['Official investigation','The GEIPAN material describes investigation of soil and vegetation and retains the case under its unexplained category. Read the individual technical analyses and their sampling conditions, rather than treating a case classification as proof of one particular interpretation.'],
 ['Evidence limits','A mark or reported physical alteration does not on its own establish its cause. Compare sample locations, controls, timelines and the investigator’s methods. The surviving case file can support a documented sequence of claims and tests; interpretation should preserve unresolved questions.']],
 sources:[['GEIPAN official case dossier','https://www.geipan.fr/fr/cas/1981-01-00849?field_agregation_index_value=trans-en-proven+e'],['GEIPAN case analysis','https://www.geipan.fr/en/node/48918?field_agregation_index_value=trans-en-proven+e']],
 related:[['Evidence Archive','/?dd_tab=archivePage'],['Government archives and France programme','/sources'],['World UAP programmes','/world-uap-programmes']]
 },
 'uk-ufo-desk-closure':{
 heading:'UK Ministry of Defence UFO desk closure records',description:'Find the National Archives’ guides to the UK Ministry of Defence UFO files, including the final releases covering the closure of the UFO desk in 2009.',tag:'Original document collection · UK National Archives',
 sections:[
 ['Scope of the released material','The National Archives’ final release of Ministry of Defence UFO files in 2013 covered the closing years of the UFO desk, including records from 2007 to November 2009. The material includes correspondence and internal policy records, as well as reports.'],
 ['Locate original documents','The 2013 research guide describes catalogue references and the context of the release. The August 2009 guide also identifies records associated with earlier releases, including Rendlesham. Record both the file reference and document-level page or date when citing.'],
 ['What the records establish','The administrative records describe policy and handling of reports. Closing an official reporting desk is a policy decision, not a determination of the cause of all past observations. Distinguish the decision from individual reported incidents.']],
 sources:[['National Archives UFO research guide, 2013','https://cdn.nationalarchives.gov.uk/documents/ufo-research-guide-2013.pdf'],['August 2009 release highlights','https://cdn.nationalarchives.gov.uk/documents/aug-2009-highlights-guide.pdf']],
 related:[['Rendlesham original records','/rendlesham-forest-1980#record-ledger'],['Sources and archives','/sources'],['Original research','/investigations']]
 },
 'nara-uap-bulk-records':{
 heading:'US National Archives UAP records collections',description:'Research original US government UAP-related record groups and catalogue references through the National Archives, including bulk-access collections.',tag:'Original document collection · US National Archives',
 sections:[
 ['Starting with the official catalogue','The National Archives provides UAP-related holdings organised by record group. They are archival records created by different agencies and for different purposes. The catalogue entries provide descriptions and identifiers, which should be recorded alongside the record itself.'],
 ['Bulk research workflow','Use the official collection and catalogue links to identify available digital material. Large downloadable collections should be handled as collections, not as one report. Preserve the archive identifier, originating agency, date and document page or file name for each item used.'],
 ['Evidence and catalogue metadata','The presence of a term in a finding aid does not establish an event, and the absence of a result is not proof of suppression. A catalogue date can describe the creation, transfer or release of a record rather than the observation it references.']],
 sources:[['UAP holdings by record group','https://www.archives.gov/research/topics/uaps/rg-collections'],['National Archives Project Blue Book finding aid','https://www.archives.gov/research/military/air-force/ufos']],
 related:[['Project Blue Book files','/project-blue-book'],['Japan Airlines Flight 1628 records','/japan-airlines-1628'],['Sources and archives','/sources']]
 }
};
function extraPages(root){
 const pages={...cases};
 const links=JSON.parse(fs.readFileSync(path.join(root,'data/public-person-case-links.json'),'utf8')).links;
 for(const p of publicPeople(root)){
  if(!/^[a-z0-9-]+$/.test(p.id))throw Error('Unsafe public ID');
  const sources=(p.sources||[]).filter(s=>sourceUrl(s.url)&&s.label).map(s=>[s.label,s.url]);
  if(!sources.length||!p.biography?.length)throw Error('Insufficient public source material: '+p.id);
  let description=p.short||p.role;
  if(description.length<55)description+=' Explore the public role, attributed statements and source records.';
  if(description.length>185)description=description.slice(0,180).replace(/\s+\S*$/,'')+'…';
  const related=[['Interactive profile, media and timeline','/who-is-who?person='+p.id],['All public profiles','/who-is-who']];
  const sections=[['Public role',p.role],['Biography and involvement',p.biography],['Attributed position',p.position],['Evidence context',p.context]];
  const associations=links.filter(l=>l.personId===p.id&&sourceUrl(l.source?.url));
  for(const l of associations){
   sections.push(['Documented relationship: '+l.caseLabel,[l.roleLabel,l.statement,l.context]]);
   sources.push([l.source.publisher+' — '+l.source.locator,l.source.url]);
   const direct={'featured-nimitz-2004':'/uss-nimitz-2004','featured-rendlesham-1980':'/rendlesham-forest-1980','featured-roswell-1947':'/roswell-1947'}[l.caseId];
   if(direct&&!related.some(x=>x[1]===direct))related.push([l.caseLabel+' — case record',direct]);
  }
  if(p.id==='david-fravor')related.push(['Congressional testimony','/david-fravor-hearing']);
  if(p.id==='mike-gold')related.push(['NASA study team role','/nasa-mike-gold']);
  pages['people/'+p.id]={profile:p.name,title:p.name+' – UAP role and sources',heading:p.name+': public UAP role and sources',description,tag:'Who’s Who · Source-linked public profile · Editorial review ongoing',sections:sections.filter(([,v])=>v?.length),sources,related};
 }
 return pages;
}
module.exports={extraPages,publicPeople};
