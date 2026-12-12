'use strict';

const fs = require('node:fs');
const path = require('node:path');
const relationships = require('../assets/person-case-links.js');

const sections = new Set(['witness', 'press', 'media', 'online', 'official', 'developments', 'analysis']);
const bases = new Set([
  'contemporary-firsthand', 'contemporary-reporting', 'retrospective-firsthand',
  'retrospective-reporting', 'original-recording', 'official-record', 'archive-guide',
  'official-analysis', 'research-analysis', 'second-hand', 'speculation'
]);
const accessTypes = new Set(['archival-reproduction', 'archive-excerpt', 'transcription', 'limited']);
const individualKinds = new Set([
  'Featured investigation', 'Individual government case file', 'Individual government sighting log entry',
  'Modern government UAP case / official report', 'Documented historical case'
]);
const referenceKinds = new Set([
  'Archive collection', 'Government archive index', 'Government archive series', 'Government records',
  'Government records collection', 'Government reports collection', 'Individual declassified document',
  'Original press release', 'Official release', 'Research catalogue', 'Scientific report',
  'Official catalogue file unit (metadata pending)', 'Official catalogue file unit (date unresolved)'
]);
const caseFields = new Set(['id','label','reviewedOn','summary','sources','timeline','questions','page','pageLabel','aliases','relatedRecords']);
const sourceFields = new Set(['id','section','basis','title','publisher','date','attribution','url','locator',
  'context','host','language','access','quote','videoId']);
const categories = new Set(['case', 'reference', 'lead', 'triage']);

function assert(condition, message) {
  if (!condition) throw new Error('Archive research: ' + message);
}
function text(value, max = 600) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function id(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{1,90}$/.test(value);
}
function date(value) {
  if (typeof value !== 'string' || !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) return false;
  const exact = value.length === 4 ? value+'-01-01' : value.length === 7 ? value+'-01' : value;
  const parsed = new Date(exact+'T00:00:00Z');
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0,10) === exact;
}
function url(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && parsed.href.length <= 1800;
  } catch {
    return false;
  }
}
function read(root, file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
}
function archiveRecords(root, ledger) {
  const records = new Map();
  const local = [
    ...read(root, 'data/curated-historical-cases.json'),
    ...read(root, 'data/historical-news-archive.json')
  ];
  for (const record of local) {
    const {id, kind, source, title, url} = record;
    if (records.has(id)) continue;
    const classification = ledger.classificationOverrides[id] ??
      (individualKinds.has(kind) ? 'case' : referenceKinds.has(kind) ? 'reference' :
        kind === 'Historic newspaper page (keyword match)' ? 'lead' : 'triage');
    assert(categories.has(classification), 'unrecognised classification for '+id);
    const collection = kind === 'Individual government case file' ? 'Project Blue Book · '+source :
      kind === 'Individual government sighting log entry' ? 'UK Ministry of Defence sighting logs' : source;
    records.set(id, {id, collection, title, url, classification});
  }
  for (const record of read(root, 'data/pursue-index.json').records) {
    const id = 'pursue-'+record.key;
    const classification = ledger.classificationOverrides[id] ?? 'triage';
    assert(categories.has(classification), 'unrecognised classification for '+id);
    records.set(id, {id, collection:'PURSUE', title:record.title, url:record.source, classification});
  }
  for (const override of Object.keys(ledger.classificationOverrides)) {
    assert(records.has(override), 'unknown classification override '+override);
  }
  return records;
}
function validateSource(source, caseId, videos) {
  const {section, basis, title, publisher, attribution, locator, context, videoId} = source;
  assert(Object.keys(source).every(key => sourceFields.has(key)) &&
    id(source.id) && sections.has(section) && bases.has(basis) &&
    text(title,240) && text(publisher,160) && text(attribution,320) && text(locator,320) &&
    text(context) && url(source.url) && (source.date === null || date(source.date)),
  'incomplete source '+caseId+'/'+source.id);
  assert(source.host === undefined || text(source.host,240), 'invalid source host '+source.id);
  assert(source.access === undefined || accessTypes.has(source.access), 'invalid source access '+source.id);
  assert(source.language === undefined || /^[a-z]{2}(?:-[A-Z]{2})?$/.test(source.language),
    'invalid source language '+source.id);
  assert(source.quote === undefined || (text(source.quote,140) && source.quote.trim().split(/\s+/).length <= 20),
    'invalid quotation '+source.id);
  if (videoId) {
    const video = videos.get(videoId);
    assert(video?.archiveCaseId === caseId && video.source === source.url, 'video attribution mismatch '+videoId);
  }
}
function build(root, extraPages = []) {
  extraPages = [...extraPages,...Object.keys(require('./build_editorial_pages.cjs').extraPages(root))];
  const ledger = read(root, 'docs/archive-research/ledger.json');
  assert(ledger.version === 1, 'unsupported editorial ledger version');
  const records = archiveRecords(root, ledger);
  const extras = read(root, 'data/public-people-directory-additions-m58.json');
  const people = [...read(root, 'data/public-people-directory.json').people,
    ...extras.people.filter(person => extras.enabledProfileIds.includes(person.id))];
  const byPerson = new Map(people.map(person => [person.id,person]));
  const videos = new Map(read(root, 'data/curated-official-videos.json').map(video => [video.id,video]));
  const cases = [];
  const targets = new Map(), collectionLinks = new Map(), articleLinks = new Map();
  const mediaIds = new Set();
  const dir = 'docs/archive-research/cases';
  for (const file of fs.readdirSync(path.join(root,dir)).sort()) {
    const entry = read(root, dir+'/'+file);
    const {id:caseId, label, reviewedOn, page, sources, timeline, questions} = entry;
    assert(Object.keys(entry).every(key => caseFields.has(key)) && id(caseId) && file === caseId+'.json' && records.get(caseId)?.classification === 'case' &&
      text(label,150) && text(entry.summary) && date(reviewedOn) && reviewedOn.length === 10, 'invalid case '+file);
    assert(entry.pageLabel === undefined || text(entry.pageLabel,150), 'invalid dossier label '+caseId);
    if (page) {
      assert(/^\/[a-z0-9-]+$/.test(page) &&
        (extraPages.includes(page.slice(1)) || fs.existsSync(path.join(root,page.slice(1)+'.html'))),
      'unknown dossier route '+page);
    }
    assert(Array.isArray(sources) && sources.length > 0 && Array.isArray(timeline) &&
      Array.isArray(questions) && questions.every(q => text(q)), 'incomplete dossier '+caseId);
    const sourceIds = new Set();
    for (const source of sources) {
      validateSource(source, caseId, videos);
      assert(!sourceIds.has(source.id), 'duplicate source '+caseId+'/'+source.id);
      sourceIds.add(source.id);
      if (source.videoId) mediaIds.add(source.videoId);
      if (source.section === 'press' && !source.host) {
        const key = new URL(source.url).href;
        if (!articleLinks.has(key)) articleLinks.set(key, []);
        articleLinks.get(key).push({id:caseId,label});
      }
    }
    let previous = '';
    for (const event of timeline) {
      assert(Object.keys(event).every(key => ['date','text','sources','graphicLabel','graphicIcon','evidenceType'].includes(key)) &&
        date(event.date) && previous <= event.date && text(event.text) &&
        (event.graphicLabel === undefined || text(event.graphicLabel,100)) &&
        (event.graphicIcon === undefined || ['auto','document','eye','science','news','question','star','clock','pin'].includes(event.graphicIcon)) &&
        (event.evidenceType === undefined || ['Unclassified','Official record','Witness testimony','Scientific analysis','News reporting','Disputed claim','Researcher hypothesis','Other'].includes(event.evidenceType)) &&
        Array.isArray(event.sources) && event.sources.length > 0 &&
        event.sources.every(source => sourceIds.has(source)), 'invalid timeline event '+caseId);
      previous = event.date;
    }
    for (const recordId of [caseId,...(entry.aliases ?? [])]) {
      assert(!targets.has(recordId) && records.get(recordId)?.classification === 'case',
        'duplicate or unknown case reference '+recordId);
      targets.set(recordId, caseId);
    }
    for (const related of entry.relatedRecords ?? []) {
      assert(Object.keys(related).every(key => ['id','label'].includes(key)) &&
        records.get(related.id)?.classification === 'reference' && text(related.label,150),
        'unknown collection reference '+related.id);
      if (!collectionLinks.has(related.id)) collectionLinks.set(related.id,[]);
      collectionLinks.get(related.id).push({id:caseId,label});
    }
    cases.push(entry);
  }
  for (const video of videos.values()) {
    if (video.archiveCaseId) assert(mediaIds.has(video.id), 'video has no matching case source '+video.id);
  }
  const roleLedger = relationships.parse(read(root, 'data/public-person-case-links.json'), {
    personIds: [...byPerson.keys()], caseIds: [...records.values()].filter(r => r.classification === 'case').map(r => r.id)
  });
  assert(roleLedger.valid, 'invalid public people links');
  for (const link of roleLedger.links) {
    const person = byPerson.get(link.personId);
    assert(person.name === link.personName &&
      [...(person.sources ?? []).map(s => s.url),...(person.articles ?? []).map(s => s.url),
        ...(person.milestones ?? []).map(m => m.source)].includes(link.source.url),
    'link source or name missing from profile '+link.id);
  }
  const reviewed = new Set(targets.values());
  for (const item of ledger.reviewOnly) {
    assert(records.get(item.id)?.classification === 'case' && !targets.has(item.id) && !reviewed.has(item.id) &&
      date(item.date) && text(item.note) && ['awaiting-evidence','reviewed'].includes(item.status),
      'invalid review ledger entry '+item.id);
    reviewed.add(item.id);
  }
  for (const id of [...ledger.profiles.added,...ledger.profiles.expanded]) {
    assert(byPerson.has(id), 'unavailable tracked profile '+id);
  }
  for (const lead of ledger.mediaLeads) {
    assert(records.has(lead.caseId) && text(lead.title,240) && text(lead.note) &&
      ['unverified','incomplete','inaccessible','broken'].includes(lead.status) &&
      (!lead.url || url(lead.url)), 'invalid editorial lead for '+lead.caseId);
  }

  const canonical = [...records.values()].filter(r =>
    r.classification === 'case' && (!targets.has(r.id) || targets.get(r.id) === r.id));
  const counts = {
    catalogueRecords:records.size,
    individualCaseRecords:canonical.length,
    reviewed:reviewed.size,
    enriched:cases.length,
    sourcesAdded:cases.reduce((n,c) => n+c.sources.length,0),
    witnessTestimonies:cases.reduce((n,c) => n+c.sources.filter(s => s.basis.endsWith('-firsthand')).length,0),
    awaitingFurtherEvidence:cases.filter(c => c.questions.length).length+
      ledger.reviewOnly.filter(r => r.status === 'awaiting-evidence').length,
    caseRecordsRemaining:canonical.length-reviewed.size,
    aliases:targets.size-cases.length,
    collectionAndReferenceRecords:[...records.values()].filter(r => r.classification === 'reference').length,
    newspaperSearchLeads:[...records.values()].filter(r => r.classification === 'lead').length,
    recordsAwaitingClassification:[...records.values()].filter(r => r.classification === 'triage').length,
    inaccessibleOrBrokenLeads:ledger.mediaLeads.filter(r => ['inaccessible','broken'].includes(r.status)).length,
    profilesAdded:ledger.profiles.added.length,
    profilesExpanded:ledger.profiles.expanded.length,
    profilesPublic:people.length
  };
  const pending = [...canonical.filter(r => !reviewed.has(r.id)),
    ...[...records.values()].filter(r => r.classification === 'triage')]
    .sort((a,b) => a.id.localeCompare(b.id));
  const registry = [...records.values()].filter(record => record.classification === 'case').map(record => {
    assert(id(record.id) || /^[a-z0-9][a-z0-9-]{1,149}$/.test(record.id), 'unsupported public case ID '+record.id);
    const canonicalId = targets.get(record.id) ?? record.id;
    return {id:record.id, caseId:canonicalId, title:records.get(canonicalId).title};
  });
  return {cases, registry, index:{
    version:1, caseIds:Object.fromEntries(targets), collections:Object.fromEntries(collectionLinks),
    articles:Object.fromEntries(articleLinks),
    community:{kinds:[...individualKinds], overrides:Object.fromEntries(
      Object.entries(ledger.classificationOverrides).map(([id,value]) => [id,value==='case']))}
  }, counts, pending};
}

module.exports = build;

if (require.main === module) {
  const {pages} = require('./build_public_discovery.cjs');
  const research = build(path.resolve(__dirname,'..'),Object.keys(pages));
  const options = new Map(process.argv.slice(2).map(arg => arg.split('=')));
  if (options.has('--registry-sql')) {
    const literal = value => "'" + String(value).replaceAll("'","''") + "'";
    console.log('begin;\nupdate dd_archive_private.case_registry set active=false where active;');
    for (let i=0;i<research.registry.length;i+=500) {
      const values = research.registry.slice(i,i+500).map(row => '('+
        [row.id,row.caseId,row.title.slice(0,300)].map(literal).join(',')+',true)').join(',\n');
      console.log('insert into dd_archive_private.case_registry (record_id,case_id,title,active) values\n'+
        values+'\non conflict(record_id) do update set case_id=excluded.case_id,title=excluded.title,active=true;');
    }
    console.log('commit;');
    process.exit(0);
  }
  const filter = options.get('--collection')?.toLowerCase();
  const next = Number(options.get('--next') ?? 0);
  assert(Number.isInteger(next) && next >= 0 && next <= 100, '--next takes an integer between 0 and 100');
  const queue = research.pending.filter(item => !filter || item.collection.toLowerCase().includes(filter));
  console.log(JSON.stringify({...research.counts, ...(next ? {nextBatch:queue.slice(0,next)} : {})}, null, 2));
}
