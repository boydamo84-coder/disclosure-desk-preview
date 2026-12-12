'use strict';

// Only deliberately selected public records and editorial text are used here.
const fs = require('node:fs');
const path = require('node:path');
const {extraPages:baseExtraPages,publicPeople}=require('./build_editorial_pages.cjs');
const {articles,additions}=require('./editorial_release_20261208.cjs');
const extraPages = root => ({...baseExtraPages(root),...additions});
const origin = 'https://uapdisclosuredesk.com';
const blueBook = 'https://www.archives.gov/research/military/air-force/ufos';
const nasaReport = 'https://www.nasa.gov/wp-content/uploads/2023/09/uap-independent-study-team-final-report-0.pdf';
const nasaRoster = 'https://www.nasa.gov/general/nasa-announces-unidentified-aerial-phenomena-study-team-members/';
const fravorHearing = 'https://docs.house.gov/Committee/Calendar/ByEvent.aspx?EventID=116282';
const navyRelease = 'https://www.defense.gov/News/Releases/release/article/2165713/statement-by-the-department-of-defense-on-the-release-of-historical-navy-videos/';
const decision = '/data/foia/27-f-0917-decision-extract.pdf';
const extracts = '/data/foia/27-f-0917-referral-extracts.pdf';

const pages = {
  'project-blue-book': {
    heading: 'Project Blue Book files and records',
    description: 'Find Project Blue Book UFO case files in the US National Archives, trace original Air Force records by date and location, and interpret archive gaps.',
    tag: 'Archive review',
    sections: [
      ['What the archive holds', 'The US Air Force ended Project Blue Book in 1969. The National Archives holds its declassified records, including case files and administrative material. The finding aid explains how to look up case files by date and location.'],
      ['How to cite a case', 'Record the reported date and place, the catalogue or microfilm reference and the exact report or analysis you used. Note who made the observation and whether the file includes measurements, original images or correspondence. Preserve the Air Force classification as an attributed historical finding.'],
      ['What a search can establish', 'The National Archives reports that it could not locate documentation discussing the July 1947 Roswell incident among the Blue Book records. Separate GAO, Air Force and FBI material is available for that episode.'],
    ],
    sources: [['Official Project Blue Book research guide', blueBook], ['UAP holdings by record group', 'https://www.archives.gov/research/topics/uaps/rg-collections']],
    related: [['Roswell UFO incident: original records', '/roswell-1947#record-ledger'], ['Government UFO archives by country', '/sources'], ['Evidence Archive', '/?dd_tab=archivePage']],
  },
  'nasa-uap-study': {
    heading: 'NASA’s 2023 UAP study report and recommendations',
    description: 'Read the September 2023 NASA independent study team report and trace its recommendations for improving the quality of future UAP observations.',
    tag: 'Programme review',
    sections: [
      ['What NASA commissioned', 'NASA’s independent study team considered which data and scientific tools could improve future UAP research. Its final report was released on 14 September 2023. The report focused on the methods and data available for study.'],
      ['What to look for in the report', 'The report discusses calibrated sensors, timing and location metadata, transparent methods, and standardised reporting. Use the recommendations to check whether an observation has enough detail to test competing explanations.'],
      ['How to apply it', 'Record the sensor, time, direction and observing location, if safely public and documented. Capture the original file and its provenance. A catalogue entry or a clip with missing metadata leaves limits that belong in the case record.'],
    ],
    sources: [['NASA independent study team final report (PDF)', nasaReport], ['NASA Science study hub', 'https://science.nasa.gov/uap/']],
    related: [['Mike Gold’s NASA study role', '/nasa-mike-gold'], ['Try the guided investigation', '/first-investigation']],
  },
  'pentagon-navy-video-referral': {
    heading: 'Pentagon UFO videos: the Navy release and FOIA referral',
    description: 'Trace the official release of Navy UAP videos FLIR1, GIMBAL and GOFAST in 2020, the seven referred documents and the separate 2026 FOIA response.',
    tag: 'FOIA research review',
    sections: [
      ['Start with the video release', 'The Department of Defense’s 27 April 2020 statement covers the release of one Navy video recorded in November 2004 and two recorded in January 2015. The referral concerns the paperwork behind the decision to release those videos.'],
      ['Follow the document trail', 'The 24 April 2025 NAVAIR letter refers seven documents for Pentagon review. An interim response dated 28 May records receipt on 12 May under case 25-F-3215. The referral letter and interim response appear on original pages 11 and 13 of the administrative packet.'],
      ['Identify the missing decision', 'The 19 November 2026 final response to a separate case, 27-F-0917, released administrative records and described 25-F-3215 as open. A later release or final disposition identifying 25-F-3215 would answer what happened to the seven underlying documents.'],
    ],
    sources: [['DoD video-release statement', navyRelease], ['WHS 27-F-0917 packet: referral and Pentagon acknowledgement (redacted PDF)', extracts], ['Final WHS administrative response (redacted PDF)', decision]],
    related: [['USS Nimitz case in the Archive', '/?dd_tab=archivePage&dd_archive_case=featured-nimitz-2004'], ['Pentagon case 25-F-3215', '/foia-pentagon-25-f-3215'], ['WHS case 27-F-0917', '/foia-whs-27-f-0917'], ['UAP and UFO FOIA tracker', '/foia-tracker'], ['Official UAP releases in PURSUE', '/pursue']],
  },
  'foia-whs-27-f-0917': {
    heading: 'WHS FOIA 27-F-0917: administrative records decision',
    description: 'Follow the November 2026 WHS administrative FOIA decision, which released 14 pages of Navy UAP referral, tracking and correspondence records.',
    tag: 'FOIA case summary · Final response',
    sections: [
      ['Request and response', 'UAPDisclosureDesk dated its request 17 November 2026. The FOIA office received it on 18 November and assigned case 27-F-0917. Its 19 November final response identified 14 responsive administrative pages and applied personal-privacy redactions under Exemption 6.'],
      ['What the extract contains', 'The publication extract reproduces original page 1 of the final response. It documents the administrative decision and describes the separate Pentagon referral as open. The seven records referred for Pentagon review were outstanding as of the decision.'],
    ],
    sources: [['WHS final response, original page 1 (redacted PDF)', decision], ['Official WHS filing guidance', 'https://www.esd.whs.mil/FOID/Submit-Request/']],
    related: [['Full tracker and research actions', '/foia-tracker#request-27-f-0917'], ['Related Pentagon case', '/foia-pentagon-25-f-3215']],
  },
  'foia-pentagon-25-f-3215': {
    heading: 'Pentagon FOIA 25-F-3215: seven referred Navy records',
    description: 'See how the Pentagon received the Navy video-records referral, which documents confirm the case number and what remains outstanding.',
    tag: 'FOIA case summary · Open at last confirmation',
    sections: [
      ['Referral and acknowledgement', 'NAVAIR referred seven documents concerning the release of FLIR1, GIMBAL and GOFAST in a letter dated 24 April 2025. The Pentagon recorded receipt on 12 May and confirmed case 25-F-3215 in the interim response dated 28 May.'],
      ['Last documented status', 'The final WHS response for administrative case 27-F-0917 confirmed the referred case remained open on 19 November 2026. The extracts come from the WHS administrative packet 27-F-0917 and contain the referral and case acknowledgement, not the seven underlying records. A final Pentagon decision or release would establish the disposition of the seven records.'],
    ],
    sources: [['WHS 27-F-0917 packet: referral and interim response, original pages 11 and 13 (redacted PDF)', extracts], ['WHS status confirmation, original page 1 (redacted PDF)', decision]],
    related: [['Full tracker and research actions', '/foia-tracker#request-25-f-3215'], ['Navy video referral research review', '/pentagon-navy-video-referral']],
  },
  'nasa-mike-gold': {
    heading: 'Mike Gold and NASA’s UAP independent study team',
    description: 'Trace Mike Gold’s membership of NASA’s 2022–23 UAP independent study team to the official roster and the team’s final report.',
    tag: 'Who’s Who · Public institutional role',
    sections: [
      ['What NASA’s roster records', 'NASA listed Mike Gold among the members of its UAP independent study team when it announced the roster in October 2022. The roster gives his space-policy and industry background.'],
      ['Where to follow the work', 'The team’s September 2023 report sets out a collective approach to collecting and studying higher-quality UAP observations. The report describes the team’s remit and recommendations.'],
    ],
    sources: [['NASA team announcement and roster', nasaRoster], ['NASA final report (PDF)', nasaReport]],
    related: [['Full Mike Gold directory profile', '/who-is-who?person=mike-gold'], ['NASA study methods review', '/nasa-uap-study']],
  },
  'david-fravor-hearing': {
    heading: 'David Fravor’s UAP testimony: the 2004 Tic Tac encounter',
    description: 'Read David Fravor’s written witness statement on the reported 2004 USS Nimitz encounter, and the official record of the July 2023 congressional UAP hearing.',
    tag: 'Who’s Who · Attributed witness statement',
    sections: [
      ['What the hearing record establishes', 'David Fravor spoke at the House Oversight hearing on 26 July 2023. The committee record includes his written witness statement about his account of an encounter off the coast of Southern California in 2004.'],
      ['Reading the testimony', 'Start with the witness statement and transcript. Record which details Fravor says he observed and which he attributes to other people or instruments. The committee material establishes the testimony and its attribution. Further original data are needed to assess the physical observation.'],
    ],
    sources: [['US House hearing and witness materials', fravorHearing], ['Official hearing transcript and printed record', 'https://www.govinfo.gov/content/pkg/CHRG-118hhrg53022/html/CHRG-118hhrg53022.htm']],
    related: [['USS Nimitz case in the Archive', '/?dd_tab=archivePage&dd_archive_case=featured-nimitz-2004'], ['Full David Fravor directory profile', '/who-is-who?person=david-fravor'], ['Pentagon Navy video release records', '/pentagon-navy-video-referral'], ['Evidence First research guide', '/guide#evidence-first']],
  },
};

function escape(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
}
function links(entries) {
  return '<ul>' + entries.map(([label, url]) => '<li><a href="' + escape(url) + '">' + escape(label) + '</a></li>').join('') + '</ul>';
}
function pageHtml(slug, info) {
  const article = articles[slug];
  if(article) info={...info,heading:article.heading,title:article.title,description:article.description,tag:'Original research · Document review'};
  const canonical = origin + '/' + slug;
  const title = escape((info.title || info.heading) + ' | UAPDisclosureDesk');
  const description = escape(info.description);
  const isProfile = info.tag.startsWith('Who’s Who');
  const image = origin + '/assets/share-' + (isProfile ? 'people' : 'research') + '.jpg';
  const alt = 'UAPDisclosureDesk emblem and ' + (isProfile ? 'Who’s Who' : 'Original Research') + ' wordmark on a navy background';
  const schema = JSON.stringify({
    '@context': 'https://schema.org', '@type': article ? 'Article' : info.profile ? 'ProfilePage' : 'WebPage',
    ...(article ? {headline:article.heading, dateModified:article.modified, ...(article.published?{datePublished:article.published}:{}), author:{'@type':'Organization',name:'UAPDisclosureDesk editorial research',url:origin+'/investigations'}, publisher:{'@type':'Organization',name:'UAPDisclosureDesk',url:origin+'/'},mainEntityOfPage:canonical}:{}),
    ...(info.profile ? {mainEntity:{'@type':'Person',name:info.profile}} : {}),
    name: (info.title || info.heading) + ' | UAPDisclosureDesk', description: info.description,
    url: canonical, isPartOf: {'@type': 'WebSite', name: 'UAPDisclosureDesk', url: origin + '/'}
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b131c">
<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${canonical}">
<meta property="og:type" content="${info.profile ? 'profile' : 'article'}"><meta property="og:site_name" content="UAPDisclosureDesk">
<meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}"><meta name="twitter:image:alt" content="${alt}">
<script type="application/ld+json">${schema}</script>
<link rel="icon" href="/assets/disclosure-desk-mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/research-public.css"><link rel="stylesheet" href="/assets/secondary-editorial-nav.css?v=search1">
<script src="/assets/site-dock.js?v=search1" defer></script><script src="/assets/secondary-editorial-nav.js?v=issue22" defer></script>
${info.personId?'<script defer src="/assets/research-public.js?v=launch-acceptance"></script>':''}
</head><body><a class="skip" href="#main-content">Skip to content</a>
<header class="top"><div class="wrap"><a class="brand" href="/"><img src="/assets/disclosure-desk-mark.svg" alt="">UAPDisclosureDesk</a>
<nav class="navigation" aria-label="Research navigation"><a href="/investigations">Original Research</a><a href="/sources">Sources &amp; Archives</a><a href="/guide">Help</a></nav></div></header>
<main class="wrap" id="main-content" tabindex="-1"><article${article?' class="dd-editorial-article"':''}><p class="record-id">${escape(info.tag)}</p>
${info.personId?'<p class="actions"><a class="action" id="ddProfileDirectoryReturn" href="/who-is-who">‹ Back to directory</a><a class="action" id="ddProfileInteractive" data-person="'+escape(info.personId)+'" href="/who-is-who?person='+escape(info.personId)+'">Open interactive profile</a></p>':''}
<h1>${escape(info.heading)}</h1><p class="intro">${description}</p>
<p class="muted">${article?'UAPDisclosureDesk editorial research · '+(article.published?'Published':'Updated')+' <time datetime="'+article.modified+'">8 December 2026</time>':(info.profile ? 'Public profile summary · Editorial review ongoing' : 'Source summary')+' · 1 December 2026'}</p>${article?'\n<p class="muted">AI-assisted source review; evidence limits and source provenance are stated in the article. Corrections are invited.</p>':''}
${info.personId?'<nav class="panel block dd-summary-toc" aria-label="Profile contents"><strong>On this profile</strong><ul>'+info.sections.map(([h],i)=>'<li><a href="#profile-section-'+i+'">'+escape(h)+'</a></li>').join('')+(info.milestones.length?'<li><a href="#profile-timeline">Attributed involvement timeline</a></li>':'')+'<li><a href="#primary-sources">Sources &amp; attribution</a></li><li><a href="#continue-researching">Related research</a></li></ul></nav>':''}
${article?'<div class="dd-editorial-body">'+article.body+'</div>':info.sections.map(([heading, paragraph],i) => '<section class="panel block" id="profile-section-'+i+'"><h2>' + escape(heading) + '</h2>' + (Array.isArray(paragraph)?paragraph:[paragraph]).map(p=>'<p>'+escape(p)+'</p>').join('') + '</section>').join('\n')}
${info.personId&&info.milestones.length?'<section id="profile-timeline" class="panel block"><h2>Attributed involvement timeline</h2><p class="muted">Dates and statements are attributed to the linked source or existing editorial notes. They do not independently verify the underlying event. Editorial review remains ongoing.</p><ol class="timeline">'+info.milestones.map(m=>'<li><strong>'+escape(m.date)+' · '+escape(m.title)+'</strong><p>'+escape(m.detail||'')+'</p><a href="'+escape(m.source)+'">Read cited source</a> <div class="actions"><button type="button" data-profile-copy data-citation-detail="'+escape(info.citationDetails?.[m.source]||'')+'">Copy citation</button><span role="status" class="muted small"></span></div></li>').join('')+'</ol></section>':''}
${article&&!info.sources.length?'':'<section id="primary-sources" class="panel block"><h2>Sources and attribution</h2>'+ (info.personId?'<ol class="dd-profile-citations">'+info.sources.map(([label,url])=>'<li><a href="'+escape(url)+'">'+escape(label)+'</a><div class="actions"><button type="button" data-profile-copy data-citation-detail="'+escape(info.citationDetails?.[url]||'')+'">Copy citation</button><span role="status" class="muted"></span></div></li>').join('')+'</ol>':links(info.sources))+'</section>'}
<section class="block" id="continue-researching"><h2>Continue researching</h2>${links(info.related)}</section>
</article></main><footer><div class="wrap"><a href="/investigations">Original Research</a> · <a href="/sources">Sources &amp; Archives</a> · <a href="/site-updates">Site Updates</a> · <a href="/privacy">Privacy</a></div></footer>
</body></html>\n`;
}

function pursueIndex(root) {
  const catalogue = JSON.parse(fs.readFileSync(path.join(root, 'data/pursue-index.json'), 'utf8'));
  // Public catalogue metadata only. Include every approved source record in
  // HTML, not just the first three; the interactive catalogue remains paginated.
  const safe = catalogue.records.filter(record => {
    try {
      const url = new URL(record.source);
      return /^r\d{2}-[a-z0-9-]{2,75}$/.test(record.key) &&
        url.protocol === 'https:' && !url.username && !url.password &&
        (['www.war.gov', 'www.dvidshub.net'].includes(url.host) || (record.release===9&&record.hostedCopy===true&&(url.origin==='https://uap-evidence.boyddigitalstudios.workers.dev'&&url.pathname==='/file'&&!url.hash&&url.searchParams.size===1&&/^(?:(?:release[-_ ]?0?9|documents|docs|files)\/)*(?:DOW|FAA|NARA)-UAP-D\d{3}[-_ ].+\.pdf$/i.test(url.searchParams.get('key')||''))));
    } catch { return false; }
  });
  return '<details id="archive-public-index" class="panel block" open><summary>Browse all ' +
    safe.length + ' record links by release</summary>' +
    '<p class="muted">Expand a release to find its catalogue titles and record identifiers. Links open government records or clearly marked preserved copies. Release 09 hosted copies use filename-derived metadata.</p>' +
    catalogue.releases.slice().reverse().map(release => {
      const records = safe.filter(record => record.release === release.number);
      const label = 'Release ' + String(release.number).padStart(2, '0') + ' · ' + release.date +
        ' · ' + records.length + ' records';
      return '<details class="dd-public-release"><summary>' + escape(label) + '</summary><ul>' +
        records.map(record => '<li><a href="' + escape(record.source) + '">' + escape(record.title) + '</a>' +
          '<small class="record-meta"> · ' + escape([record.identifier && !record.title.includes(record.identifier) ? record.identifier : '',
            record.agency, record.kind, record.hostedCopy?'Preserved PDF copy':''].filter(Boolean).join(' · ')) + '</small></li>').join('') +
        '</ul></details>';
    }).join('') + '</details>';
}

function peopleIndex(root) {
  const people = publicPeople(root);
  return '<div class="card"><details open><summary>Browse the public people index</summary>' +
    '<p>Open a public record summary or interactive directory profile. Directory editorial review is ongoing; the names and role labels are search entry points, not findings about the people listed.</p>' +
    '<ul class="link-list">' + people.map(p =>
      '<li><a href="' + escape('/people/'+p.id) + '">' +
      escape(p.name) + '</a> <small class="muted">· ' + escape(p.role) + '</small> · <a href="/who-is-who?person=' + escape(p.id) + '">Interactive profile</a></li>').join('') + '</ul>' +
    '</details></div>';
}

function caseReaders(root) {
  const cases = {};
  for (const key of ['rendlesham-forest-1980', 'roswell-1947']) {
    const html = fs.readFileSync(path.join(root, key + '.html'), 'utf8');
    const match = /<!-- dd-case-reader:start -->([\s\S]*?)<!-- dd-case-reader:end -->/.exec(html);
    if (!match) throw Error('Missing editorial reader section in ' + key);
    const prefix = 'dd-reader-' + key + '-';
    cases[key] = match[1].trim()
      .replace(/(id="|href="#)([a-z0-9-]+)"/g, (_text, attr, id) => attr + prefix + id + '"')
      .replace(/class="grid"/g, 'class="dd-reader-grid"')
      .replace(/class="side"/g, 'class="dd-reader-side"')
      .replace(/class="card"/g, 'class="dd-reader-card"')
      .replace(/class="kicker"/g, 'class="dd-reader-kicker"')
      .replace(/class="lead"/g, 'class="dd-reader-lead"')
      .replace(/class="facts"/g, 'class="dd-reader-facts"')
      .replace(/class="button"/g, 'class="dd-reader-cta"');
  }
  const payload = JSON.stringify(cases).replace(/</g, '\\u003c');
  return `'use strict';\nwindow.DDCaseReaders = Object.freeze(${payload});\n`;
}

module.exports = {pages, extraPages, pageHtml, pursueIndex, peopleIndex, caseReaders};
