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
// Each guide has its own research intent and canonical route. Links go to original
// publishers; case-specific ledgers are derived from the approved dossier, not a duplicate data set.
const hearings={
 'uap-congressional-hearings':{
  heading:'US congressional UAP hearings and witness testimony',
  description:'Find the official 2023, 2024 and 2025 House UAP hearing recordings, written testimony and transcripts, with links to individual witness profiles.',
  tag:'Congressional records · Selected hearing guide',
  sections:[
   ['26 July 2023 — public safety and government oversight','The House subcommittee heard Ryan Graves, David Grusch and David Fravor. In the printed hearing, their oral statements begin on pages 10, 11 and 12 respectively. Fravor described the 2004 Nimitz encounter; Graves addressed flight safety and reporting; Grusch recounted allegations about government programmes. The accounts must be evaluated separately.'],
   ['13 November 2024 — disclosure and testimony','Tim Gallaudet, Luis Elizondo, Michael Shellenberger and Michael Gold testified at a joint House hearing. Their opening remarks begin on printed pages 9, 11, 13 and 16, respectively. Preserve the distinction between personal accounts, claims from sources, policy recommendations and NASA study work.'],
   ['9 September 2025 — transparency and whistleblower protection','The House task force heard Jeffrey Nuccetelli, Alexandro Wiggins, George Knapp, Dylan Borland and Joe Spielberger. The committee’s hearing page links each written statement and its full recording. Wiggins described a reported 2023 USS Jackson encounter; Nuccetelli and Borland described earlier observations. Spielberger addressed policy; Knapp brought journalistic reporting.'],
   ['How to research a hearing','Read the original written statement, then the transcript and questioning. Cite the speaker, date and printed page. A document entered for the record or a statement under oath is evidence of what was submitted or said, not independent confirmation of the claimed event. This is a selected guide, not a comprehensive or continuously updated list of hearings.']
  ],
  sources:[
   ['2023 House hearing — official video and written testimony','https://oversight.house.gov/hearing/unidentified-anomalous-phenomena-implications-on-national-security-public-safety-and-government-transparency/'],
   ['2023 printed transcript, serial 118-53','https://www.govinfo.gov/content/pkg/CHRG-118hhrg53022/html/CHRG-118hhrg53022.htm'],
   ['2024 House hearing — official video and written testimony','https://oversight.house.gov/hearing/unidentified-anomalous-phenomena-exposing-the-truth/'],
   ['2024 printed transcript, serial 118-135','https://www.govinfo.gov/content/pkg/CHRG-118hhrg57440/html/CHRG-118hhrg57440.htm'],
   ['2025 House hearing — official video and written testimony','https://oversight.house.gov/hearing/restoring-public-trust-through-uap-transparency-and-whistleblower-protection/'],
   ['2025 printed hearing record','https://www.govinfo.gov/content/pkg/CHRG-119hhrg61718/html/CHRG-119hhrg61718.htm']
  ],
  related:[['All public profiles','/who-is-who'],['Fravor testimony guide','/david-fravor-hearing'],['NASA study','/nasa-uap-study'],['USS Jackson case','/uss-jackson-2023'],['Latest UAP and UFO news','/news']]
 },
 'aaro-uap-reports':{
  heading:'AARO UAP reports, case resolutions and official records',
  description:'Find AARO’s annual UAP reports, historical record analysis and individual case reports. Learn how to distinguish a reporting count from a resolved explanation.',
  tag:'Original document collection · Official reports',
  sections:[
   ['Annual reporting and historical review','AARO publishes congressional products including annual UAP reports and a 2024 historical-record report, Volume 1. These documents concern different time periods and questions. Consult the reporting interval and stated methodology before comparing their figures or conclusions.'],
   ['What a case resolution means','AARO publishes case-specific assessments alongside imagery. A lack of enough information to identify an object is not a finding of extraordinary performance. Read the evidence, limitations and stated confidence of each assessment rather than generalising to unrelated reports.'],
   ['Worked example: Go Fast','AARO’s February 2025 report assesses the apparent high speed in the 2015 Navy video as a motion-parallax effect. The agency modelled a range of aircraft headings because the exact heading was not available, and did not establish the object’s identity. See the separate case guide for sources and chronology.']
  ],
  sources:[
   ['AARO congressional and press products','https://www.aaro.mil/Congressional-Press-Products/'],
   ['FY23 consolidated UAP annual report','https://www.aaro.mil/Portals/136/PDFs/UNCLASSIFIED-FY23_Consolidated_Annual_Report_on_UAP-Oct_25_2023_1236.pdf'],
   ['2024 historical record report, Volume 1','https://www.aaro.mil/Portals/136/PDFs/AARO_Historical_Record_Report_Volume_1_2024.pdf'],
   ['AARO official imagery and case listing','https://www.aaro.mil/UAP-Cases/Official-UAP-Imagery/'],
   ['Go Fast resolution report','https://www.aaro.mil/Portals/136/PDFs/case_resolution_reports/AARO_GoFast_Case_Resolution_Card_Methodology_Final.pdf']
  ],
  related:[['Go Fast case','/go-fast-2015'],['PURSUE official files','/pursue'],['NASA UAP study','/nasa-uap-study'],['Sean Kirkpatrick profile','/people/sean-kirkpatrick'],['Government sources','/sources']]
 },
 'go-fast-2015':{
  heading:'Go Fast (2015): Navy UAP video and AARO analysis',
  description:'Read the official Go Fast video-release record and AARO’s 6 February 2025 analysis of viewing geometry, altitude, wind and speed.',
  tag:'Archive case · Source-linked editorial summary',
  sections:[['The historical clip','A Navy infrared sensor recorded the reported object in January 2015, off Florida, according to AARO. The Department of Defense officially released the recording in 2020 with two other historical Navy videos.'],
   ['What AARO calculated','The agency estimated an altitude of roughly 13,000 feet and wind-adjusted speed of 5–92 mph. Its model considered uncertain aircraft headings; it did not recover a single exact speed or determine the object’s identity.'],
   ['How to compare interpretations','Motion parallax can produce the appearance of rapid movement from a mobile observing platform. Check distance, aircraft motion and wind conditions before estimating speed. The 2025 report notes the absence of the original file and its metadata.']],
  sources:[],related:[['Interactive Go Fast dossier','/?dd_tab=archivePage&dd_archive_case=featured-go-fast-2015'],['AARO reports','/aaro-uap-reports'],['Navy release and FOIA referral','/pentagon-navy-video-referral']]
 },
 'socorro-1964':{
  heading:'Socorro UFO report (1964): Lonnie Zamora and local press',
  description:'Trace the April 1964 Socorro report through Zamora’s Project Blue Book statement, Air Force records and a reproduction of local newspaper coverage.',
  tag:'Archive case · Source-linked editorial summary',
  sections:[['The witness and original file','Police officer Lonnie Zamora reported an observation on 24 April 1964 in Socorro, New Mexico. The original Blue Book case file is held by the US National Archives (NAID 302532129). A cited report documents his account, rather than determining the object’s identity.'],
   ['Contemporary local reporting','Four days later the El Defensor Chieftain reported the observation and site marks. A 2008 historical article reproduces part of the newspaper’s front page and excerpts. It also documents interviews by the local paper. The full 1964 issue and original photographs remain research tasks.'],
   ['Separate the accounts','The newspaper relays an unnamed traveller’s report indirectly. A repeated witness claim or site photograph does not independently establish an object or its origin. Compare the witness statement, dated reports and the investigation of possible explanations.']],
  sources:[],related:[['Interactive Socorro case','/?dd_tab=archivePage&dd_archive_case=nara-bluebook-302532129'],['Lonnie Zamora profile','/people/lonnie-zamora'],['Project Blue Book files','/project-blue-book']]
 },
 'uss-jackson-2023':{
  heading:'USS Jackson reported UAP encounter (2023)',
  description:'Follow Alexandro Wiggins’s account, the April 2025 publisher footage and interview, and the September 2025 congressional record.',
  tag:'Archive case · Source-linked editorial summary',
  sections:[['Reported observation','Wiggins’s September 2025 testimony dates his reported encounter aboard USS Jackson to 15 February 2023. He describes a visual observation and shipboard sensor displays. His testimony is expressly personal rather than a Navy position.'],
   ['Public video and interview','WEAPONIZED published footage and metadata on 8 April 2025 and an interview with Wiggins on 15 April. Its footage post describes processing of handheld recordings. The interview repeats the same witness’s account and must not count as independent corroboration.'],
   ['What remains open','The original synchronized sensor data, calibration and full unprocessed recording are not established in these materials. A reported similarity in shape does not prove a connection to the 2004 Nimitz event.']],
  sources:[],related:[['Interactive USS Jackson dossier','/?dd_tab=archivePage&dd_archive_case=featured-uss-jackson-2023'],['Alexandro Wiggins profile','/people/alexandro-wiggins'],['Congressional hearing guide','/uap-congressional-hearings']]
 }
};
const caseRoutes={
 'featured-nimitz-2004':'uss-nimitz-2004','featured-jal-1628':'japan-airlines-1628',
 'featured-trans-en-provence-1981':'trans-en-provence-1981','nara-bluebook-302532129':'socorro-1964',
 'featured-go-fast-2015':'go-fast-2015','featured-uss-jackson-2023':'uss-jackson-2023'
};
function extraPages(root){
 const pages={...cases,...hearings};
 // Use a fresh copy so calling the generator multiple times never mutates a definition.
 for(const [id,slug] of Object.entries(caseRoutes)){
  const d=JSON.parse(fs.readFileSync(path.join(root,'docs/archive-research/cases',id+'.json'),'utf8'));
  const original=pages[slug];
  pages[slug]={...original,sources:[...original.sources],sections:[...original.sections],related:[...original.related]};
  const page=pages[slug];
  page.sections.push(['Source ledger — attribution and limitations',d.sources.map(s=>
    [s.date||'Date not established',s.publisher,s.title,s.locator,s.context].join(' · '))]);
  for(const s of d.sources)if(!page.sources.some(([,u])=>u===s.url))page.sources.push([s.title+' — '+s.publisher+(s.host?' (via '+s.host+')':''),s.url]);
  const archiveUrl='/?dd_tab=archivePage&dd_archive_case='+id;
  if(!page.related.some(([,u])=>u===archiveUrl))page.related.unshift(['Full interactive case dossier',archiveUrl]);
 }
 const witnesses=['ryan-graves','david-fravor','david-grusch','tim-gallaudet','luis-elizondo','michael-shellenberger','mike-gold','jeffrey-nuccetelli','alexandro-wiggins','george-knapp','dylan-borland','joe-spielberger'];
 pages['uap-congressional-hearings']={...pages['uap-congressional-hearings'],related:[...pages['uap-congressional-hearings'].related,...publicPeople(root).filter(p=>witnesses.includes(p.id)).map(p=>[p.name+' — public profile','/people/'+p.id])]};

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
   const slug=caseRoutes[l.caseId];
   const direct=slug?'/'+slug:({'featured-rendlesham-1980':'/rendlesham-forest-1980','featured-roswell-1947':'/roswell-1947'}[l.caseId]||'/?dd_tab=archivePage&dd_archive_case='+l.caseId);
   if(direct&&!related.some(x=>x[1]===direct))related.push([l.caseLabel+' — case record',direct]);
  }
  if(witnesses.includes(p.id))related.push(['Congressional hearings and official transcripts','/uap-congressional-hearings']);
  if(p.id==='jim-penniston')related.push(['Rendlesham source dossier','/rendlesham-forest-1980']);
  if(p.id==='sean-kirkpatrick')related.push(['AARO official reports and case resolutions','/aaro-uap-reports']);
  if(p.id==='david-fravor')related.push(['Congressional testimony','/david-fravor-hearing']);
  if(p.id==='mike-gold')related.push(['NASA study team role','/nasa-mike-gold']);
  const citationDetails={};
  for(const a of associations){
   const matches=associations.filter(l=>l.source.url===a.source.url);
   if(matches.length!==1)continue;
   const source=p.sources?.find(s=>s.url===a.source.url);
   citationDetails[a.source.url]=[source?.label,a.source.publisher,a.source.date,a.source.locator].filter(Boolean).join(' · ');
  }
  pages['people/'+p.id]={citationDetails,profile:p.name,title:p.name+' – UAP role and sources',heading:p.name+': public UAP role and sources',description,tag:'Who’s Who · Source-linked public profile · Editorial review ongoing',sections:sections.filter(([,v])=>v?.length),sources,related,personId:p.id,milestones:(p.milestones||[]).filter(m=>m.date&&m.title&&sourceUrl(m.source))};
 }
 return pages;
}
module.exports={extraPages,publicPeople};
