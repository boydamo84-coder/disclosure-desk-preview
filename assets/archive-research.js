(() => {
 'use strict';
 const sections = {
  witness:'Witness testimony', press:'Contemporary press coverage', media:'Television, radio, video & audio',
  online:'Social media & online reporting', official:'Official documentation',
  developments:'Subsequent developments', analysis:'Alternative explanations & analysis'
 };
 const bases = {
  'contemporary-firsthand':'Firsthand account recorded around the time',
  'contemporary-reporting':'Contemporary reporting',
  'retrospective-firsthand':'Retrospective firsthand account',
  'retrospective-reporting':'Retrospective reporting',
  'original-recording':'Original recording, published later',
  'official-record':'Official record',
  'archive-guide':'Archival finding aid',
  'official-analysis':'Official analysis',
  'research-analysis':'Published research analysis',
  'second-hand':'Second-hand account',
  speculation:'Speculation'
 };
 const access = {'archival-reproduction':'Archival reproduction', 'archive-excerpt':'Archive excerpt',
  transcription:'Transcription', limited:'Public excerpt or metadata checked'};
 const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{1,90}$/.test(value);
 const esc = value => String(value ?? '').replace(/[&<>"']/g, ch =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 function sourceUrl(value) {
  try {
   const url = new URL(value);
   return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
   return '';
  }
 }
 const caseUrl = value => '/?dd_tab=archivePage&dd_archive_case='+encodeURIComponent(value);
 const videoUrl = value => '/?dd_tab=clips&dd_videos='+encodeURIComponent(value);
 async function fetchData(file) {
  const response = await fetch('/data/archive-research/'+file, {
   credentials:'same-origin', signal:AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Archive evidence HTTP '+response.status);
  return response.json();
 }
 let indexRequest;
 const caseRequests = new Map();
 function loadIndex() {
  indexRequest ??= fetchData('index.json').then(data => {
   if (data.version !== 1 || !data.caseIds || !data.collections || !data.articles) {
    throw new Error('Unexpected archive evidence index');
   }
   return data;
  }).catch(error => {
   indexRequest = null;
   throw error;
  });
  return indexRequest;
 }
 function loadCase(caseId) {
  if (!caseRequests.has(caseId)) {
   caseRequests.set(caseId,fetchData(caseId+'.json').then(data => {
    if (data.id !== caseId || !Array.isArray(data.sources) || !Array.isArray(data.timeline) ||
        !Array.isArray(data.questions) || !data.sources.every(s =>
         id(s.id) && Object.hasOwn(sections,s.section) && Object.hasOwn(bases,s.basis) && sourceUrl(s.url))) {
     throw new Error('Unexpected Archive case evidence');
    }
    return data;
   }).catch(error => {
    caseRequests.delete(caseId);
    throw error;
   }));
  }
  return caseRequests.get(caseId);
 }
 function dated(value) {
  return typeof value === 'string' && /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)
   ? '<time datetime="'+esc(value)+'">'+esc(value)+'</time>' : 'Publication date unavailable';
 }
 function caseLinks(matches) {
  return Array.isArray(matches) ? matches.filter(item => id(item?.id)).map(item =>
   '<a href="'+esc(caseUrl(item.id))+'">'+esc(item.label)+'</a>').join(' · ') : '';
 }
 function details(label, body, name) {
  return '<details class="dd-archive-evidence-group" data-evidence-section="'+esc(name)+'"><summary>'+
   esc(label)+'</summary>'+body+'</details>';
 }
 function sourceHtml(source, options) {
  const url = sourceUrl(source.url);
  const newsId = source.section === 'press' && !source.host ? options.newsId(url) : null;
  const recentNews = newsId && /^[a-zA-Z0-9_-]{1,150}$/.test(newsId)
   ? '<a href="/?dd_tab=discover&amp;dd_news='+esc(encodeURIComponent(newsId))+'">Open News record</a>' : '';
  const video = id(source.videoId) ? '<a href="'+esc(videoUrl(source.videoId))+'">Open video library record</a>' : '';
  return '<article class="dd-archive-evidence-source" id="dd-case-source-'+esc(source.id)+'">'+
   '<h4 tabindex="-1">'+esc(source.title)+'</h4>'+
   '<p class="meta">'+esc(source.publisher)+' · '+dated(source.date)+' · '+esc(bases[source.basis])+
   (source.language==='fr'?' · French-language source':'')+'</p>'+
   '<p>'+esc(source.attribution)+'</p><p>'+esc(source.context)+'</p>'+
   (source.quote?'<blockquote><p>“'+esc(source.quote)+'”</p></blockquote>':'')+
   '<p class="muted small">'+esc(source.locator)+(source.host?' · Access copy: '+esc(source.host):'')+
   (source.access&&Object.hasOwn(access,source.access)?' · '+esc(access[source.access]):'')+'</p>'+
   '<div class="dd-archive-evidence-actions"><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+
   (source.host?'Open cited copy ↗':'Open original source ↗')+'</a>'+recentNews+video+
   '<button class="outline" type="button" data-evidence-action="citation" data-evidence-id="'+esc(source.id)+'" aria-label="Save '+esc(source.title)+' to W.NE citations">'+
   (options.citationSaved(url)?'✓ Added to citations':'Add to W.NE citations')+'</button>'+
   '<button class="outline" type="button" data-evidence-action="board" data-evidence-id="'+esc(source.id)+'" aria-label="Save '+esc(source.title)+' to Investigation Board">Save to Board</button></div></article>';
 }
 function renderCase(host, data, options) {
  const sources = new Map(data.sources.map(source => [source.id,source]));
  const timeline = data.timeline.map((event, index) =>
   '<li>'+dated(event.date)+' · '+esc(event.text)+'<div class="dd-archive-evidence-actions">'+
   event.sources.filter(source => sources.has(source)).map(source =>
    '<a href="#dd-case-source-'+esc(source)+'" data-evidence-source-link="'+esc(source)+'">'+esc(sources.get(source).title)+'</a>').join('')+
   '<button class="outline" type="button" data-evidence-action="timeline" data-evidence-id="'+index+'">Add to my timeline</button>'+
   '</div></li>').join('');
  const related = caseLinks(data.relatedRecords);
  const page = typeof data.page === 'string' && /^\/[a-z0-9-]+$/.test(data.page)?
   '<p><a href="'+esc(data.page)+'">'+esc(data.pageLabel||'Read the research dossier')+'</a></p>':'';
  host.innerHTML = '<h3>Source-checked case research</h3><p>'+esc(data.summary)+'</p>'+
   '<p class="muted small">Sources reviewed '+dated(data.reviewedOn)+
   '. Publication and attribution checks establish where evidence came from. Each claim still depends on what the underlying evidence can show.</p>'+
   page+(related?'<p>Related archive records · '+related+'</p>':'')+
   (timeline?details('Research timeline', '<ol class="dd-archive-evidence-timeline">'+timeline+'</ol>', 'timeline'):'')+
   Object.entries(sections).map(([key,label]) => {
    const rows = data.sources.filter(source => source.section === key);
    return rows.length ? details(label+' ('+rows.length+')', rows.map(s => sourceHtml(s,options)).join(''),key) : '';
   }).join('')+
   (data.questions.length ? details('Unresolved questions', '<ul>'+data.questions.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul>', 'questions'):'')+
   (host.dataset.archiveEvidenceCase !== data.id ? options.people(data.id) : '');
  host.addEventListener('click', event => {
   const reference = event.target.closest('[data-evidence-source-link]');
   if (reference) {
    if (revealSource(host,reference.dataset.evidenceSourceLink)) event.preventDefault();
    return;
   }
   const button = event.target.closest('button[data-evidence-action]');
   if (!button) return;
   const {evidenceAction, evidenceId} = button.dataset;
   if (evidenceAction === 'timeline') {
    const item = data.timeline[Number(evidenceId)];
    if (item) options.saveEvent(data,item,sources.get(item.sources[0]),evidenceId,item.sources.map(id=>sources.get(id)).filter(Boolean));
   } else if (sources.has(evidenceId)) {
    const source = sources.get(evidenceId);
    if (evidenceAction === 'board') options.saveBoard(source);
    if (evidenceAction === 'citation' && options.saveCitation(source)) {
     button.textContent = '✓ Added to citations';
     button.setAttribute('aria-label','Source saved in W.NE My saved references');
    }
   }
  });
 }
 function revealSource(host,sourceId) {
  if(!id(sourceId))return false;
  const target=host.querySelector('#dd-case-source-'+sourceId);
  if(!target)return false;
  target.closest('details').open=true;
  const heading=target.querySelector('h4');
  heading.focus({preventScroll:true});
  requestAnimationFrame(()=>{if(heading.isConnected){heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',behavior:'instant'});}});
  return true;
 }
 async function mount(host, options) {
  const recordId = host.dataset.archiveEvidenceCase;
  try {
   const index = await loadIndex();
   if (!host.isConnected) return;
   const caseId = Object.hasOwn(index.caseIds,recordId) ? index.caseIds[recordId] : '';
   if (id(caseId)) {
    host.hidden = false;
    host.innerHTML = '<p role="status">Loading source-checked case research…</p>';
    const data = await loadCase(caseId);
    if (host.isConnected) {
     renderCase(host,data,options);
     if(options.sourceId)revealSource(host,options.sourceId);
    }
   } else {
    const related = Object.hasOwn(index.collections,recordId) ? caseLinks(index.collections[recordId]) : '';
    if (related) {
     host.hidden = false;
     host.innerHTML = '<h3>Cases documented in this collection</h3><p>'+related+'</p>';
    }
   }
  } catch {
   if (!host.isConnected) return;
   host.hidden = false;
   host.innerHTML = '<p role="status">Source-checked case research is temporarily unavailable.</p>'+
    '<button type="button" class="outline">Retry case research</button>';
   host.querySelector('button').addEventListener('click', () => { void mount(host,options); }, {once:true});
  }
 }
 async function linkNews(grid) {
  try {
   const {articles} = await loadIndex();
   for (const slot of grid.querySelectorAll('[data-archive-article]')) {
    const url = sourceUrl(slot.dataset.archiveArticle);
    const matched = Object.hasOwn(articles,url) ? caseLinks(articles[url]) : '';
    if (matched) {
     slot.innerHTML = matched;
     slot.hidden = false;
    }
   }
  } catch {
   // The current News catalogue continues to work if the optional index is unavailable.
  }
 }

 async function isIndividual(record) {
  try {
   const {community} = await loadIndex();
   const key = String(record.id);
   return Object.hasOwn(community.overrides,key) ? community.overrides[key] === true : community.kinds.includes(record.kind);
  } catch {
   return false;
  }
 }

 window.DDArchiveResearch = Object.freeze({mount,linkNews,isIndividual});
})();
