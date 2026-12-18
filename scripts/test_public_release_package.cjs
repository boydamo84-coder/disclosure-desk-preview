'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.release-staging','public-site');
if(!fs.existsSync(out))cp.execFileSync(process.execPath,['scripts/build_public_release.cjs'],{cwd:root,stdio:'inherit'});
else console.log('Verifying existing immutable public staging from Android snapshot build; no overwrite');
const m=JSON.parse(fs.readFileSync(path.join(out,'release-manifest.json'),'utf8'));
const paths=m.files.map(f=>f.path),names=new Set(paths);
assert.equal(names.size,paths.length);
const themeHtml=fs.readFileSync(path.join(out,'index.html'),'utf8');
const themeEnabled=themeHtml.includes('id="ddHomeThemeHero" data-media-ready="true"');
const themeAssets=['nightfall','eclipse'].flatMap(n=>['mp4','jpg'].map(e=>'data/'+n+'.'+e));
assert.deepEqual(paths.filter(p=>themeAssets.includes(p)).sort(),themeEnabled?themeAssets.sort():[],'Theme assets must match the explicit activation gate');
assert.ok(!names.has('data/orbital.mp4')&&!names.has('data/orbital.jpg'),'Uncleared Orbital must not ship');
const research=require('./archive_research.cjs')(root,Object.keys(require('./build_public_discovery.cjs').pages));
const updates=require('../assets/case-discovery-updates.js');
const status=updates.validateManifest(JSON.parse(fs.readFileSync(path.join(out,'data/archive-research/discovery-status.json'),'utf8')));
const canonicalIds=new Set(research.registry.filter(row=>row.id===row.caseId).map(row=>row.id));
const statusShards=Object.entries(status.buckets).map(([bucket,entry])=>{
 const file='data/archive-research/discovery-status-'+bucket+'-'+entry.sha256+'.json';
 const bytes=fs.readFileSync(path.join(out,file));
 assert.equal(bytes.length,entry.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);
 updates.validateBucket(JSON.parse(bytes),bucket,entry,status,canonicalIds);return file;
});
assert.deepEqual(paths.filter(p=>p.startsWith('data/archive-research/discovery-status-')).sort(),statusShards.sort());
// The reviewed arcade is shipped as a utility. It is excluded from the canonical sitemap.
const expectedArcade=['uap-escape-earth.html','assets/uap-flight-core.js','assets/uap-flight.js','assets/uap-flight.css',
 'assets/uap-night-flight.mp3','assets/uap-orbital-pulse.mp3','assets/uap-nevada.webp','assets/uap-city.webp',
 'assets/uap-aurora.webp','assets/uap-orbit.webp'];
const expectedNew=[...expectedArcade,'assets/house-euexia.webp','assets/house-pathfinder-grow.webp','assets/dd-timeline-studio.js','data/dvids-playback-sources.json','data/source-row-geography.json','assets/archive-research.js','assets/archive-research.css','assets/archive-community-evidence.js','data/archive-research/index.json',
 'assets/case-context.js','assets/case-research-pack.js','assets/research-pack-ui.js','assets/case-discovery-updates.js',
 'assets/evidence-finder.js','assets/research-leaderboard.js','assets/research-leaderboard.css',
 'data/archive-research/connection-evidence.json','data/archive-research/update-index.json','data/archive-research/discovery-status.json',
 ...statusShards,...require('./research_sky_public_files.cjs'),
 ...research.cases.map(dossier=>'data/archive-research/'+dossier.id+'.json')];
for(const name of expectedNew)assert(names.has(name),'Missing approved public asset '+name);
assert.equal(paths.length,(process.env.CONTEXT==='production'?179:180)+(themeEnabled?4:0)+expectedNew.length+5+Object.keys(require('./build_public_discovery.cjs').extraPages(root)).length+6+2,
 'Unexpected public file count');
const dvidsPlayback=JSON.parse(fs.readFileSync(path.join(out,'data/dvids-playback-sources.json'),'utf8'));
assert.equal(dvidsPlayback.version,1);
assert(Object.keys(dvidsPlayback.sources).length>0,'Verified DVIDS playback metadata');
for(const [id,value] of Object.entries(dvidsPlayback.sources)){
 assert.match(id,/^\d{5,10}$/);
 const url=new URL(value);
 assert.equal(url.origin,'https://d34w7g4gy10iej.cloudfront.net');
 assert(!url.username&&!url.password&&!url.search&&!url.hash&&url.pathname.startsWith('/video/')&&/\.mp4$/i.test(url.pathname),'Only publisher-linked MP4 URLs may ship');
}
for(const f of m.files){
 const bytes=fs.readFileSync(path.join(out,f.path));
 assert.equal(bytes.length,f.bytes,f.path);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),f.sha256,f.path);
 assert.doesNotMatch(f.path,/(^|\/)(?:scripts|supabase|finance_local|finance-review|finance|android-test|docs|\.github)(\/|$)|\.(?:zip|sql|py|md|env)$/i);
}
assert.equal(fs.readFileSync(path.join(out,'50507f47f60a45d58bc76a952ea17474.txt'),'utf8'),'50507f47f60a45d58bc76a952ea17474','Public IndexNow ownership key');
for(const f of ['index.html','research-gear.html','assets/research-gear.css','android-beta.html','news.html','data/case-dossier-readers.js','assets/site-dock.js','assets/house-sponsorship.js','assets/house-sponsorship.css','assets/house-bds-solutions.webp','assets/house-bds-business.webp','assets/house-dd-evidence.webp','assets/house-dd-investigation.webp','assets/house-sponsor-your-business.webp','assets/share-desk.jpg','assets/share-research.jpg','assets/share-people.jpg','first-investigation.html','assets/research-spotlight.js','data/research-spotlight.json','site-updates.html','guide.html','sources.html','investigations.html','research-collaborations.html','pursue.html','foia-tracker.html','data/pursue-index.json','data/foia/27-f-0917-decision-extract.pdf','data/foia/27-f-0917-referral-extracts.pdf','rendlesham-forest-1980.html','roswell-1947.html','who-is-who.html','terms.html','research/wne.html','research/index.html','research/wne-citations.js','research/wne-document-format.js','research/wne-word-tools.js','research/wne-word-tools.css','research/wne-demo-workspace.png','research/wne-demo-workspace-mobile.png','research/data/public-evidence-index.json',
 'research/research-site-nav.js','research/google-drive.js','research/google-drive-config.js',
 'research/vendor-jszip-3.10.1.js','research/vendor-docx-9.5.1.js','research/vendor-dompurify-3.4.17.js','research/vendor-mammoth-1.12.3.js','research/docx-import-worker.js',
 'assets/community-polish.css','assets/media-submissions.js','assets/community-test-config.js','assets/profile-private-chat.js',
 'assets/community-discussions.js','assets/community-article.js','assets/community-research.js','research/community-article-publish.js','assets/host-recommendations.js','assets/page-help.js','assets/evidence-dna.js','assets/person-case-links.js','assets/people-directory.js','data/public-people-directory.json','data/evidence-dna-claim-drafts.json','data/public-person-case-links.json','data/approved-live-events.json','data/historical-news-archive.json'])
 assert.ok(names.has(f),'Required site dependency missing: '+f);
// Owner-approved text-only pilot. All five runtime gates must be production-only; previews and loopback stay disabled.
assert.ok(!names.has('research/community-publication-preview.js'),'Local publication fixture must not ship');
const communityCfg=fs.readFileSync(path.join(out,'assets/community-test-config.js'),'utf8');
for(const flag of ['researchPublishing','researchArticlePublishing','researchEngagement','researchModeration','researchAuthorTools','evidenceFinder','researchLeaderboard']){
 const entries=[...communityCfg.matchAll(new RegExp('\\b'+flag+'\\s*:\\s*([^,}\\n]+)','g'))];
 assert.equal(entries.length,1,'Expected exactly one feature flag: '+flag);
 assert.equal(entries[0][1].trim().split('//')[0].trim(),'production','Unapproved community flag: '+flag);
}
const vm=require('node:vm');
for(const host of ['uapdisclosuredesk.com','www.uapdisclosuredesk.com','uap-disclosure-desk.netlify.app','deploy-preview-1--uap-disclosure-desk.netlify.app','localhost','127.0.0.1','example.invalid','uapdisclosuredesk.com.evil.invalid']){
 const window={};vm.runInNewContext(communityCfg,{window,location:{hostname:host}},{timeout:1000});
 const live=['uapdisclosuredesk.com','www.uapdisclosuredesk.com','uap-disclosure-desk.netlify.app'].includes(host);
 for(const flag of ['researchPublishing','researchArticlePublishing','researchEngagement','researchModeration','researchAuthorTools','evidenceFinder','researchLeaderboard'])
  assert.equal(window.DD_COMMUNITY_FEATURES[flag],live,host+' '+flag);
 assert.notEqual(window.DD_COMMUNITY_FEATURES.researchPdfPreview,true,'No file upload in public config');
}
assert.doesNotMatch(fs.readFileSync(path.join(out,'research/wne.html'),'utf8'),/community-publication-preview\.js/);
// R3 public route is an explicit, allowlisted browser interface, never a
// server-side engine, SQL schema, private profile, file export or account data.
for(const f of ['research/r3-lab/index.html','research/r3-lab/hypothesis-ui.js',
 'research/r3-lab/hypothesis-cloud.js','research/r3-lab/hypothesis-vault.js',
 'research/r3-lab/curated-public-cases.js','research/r3-lab/hypothesis-hosted.css'])
 assert.ok(names.has(f),'Hosted R3 reviewed dependency missing: '+f);
const production=process.env.CONTEXT==='production';
if(production)
 assert.ok(!names.has('research/r3-lab/hypothesis-session-qa.js'),
  'Production must not ship private QA helper code');
else assert.ok(names.has('research/r3-lab/hypothesis-session-qa.js'),
  'Preview must include opt-in QA helper');
// Release notes live on their own accessible static page, not hidden in the Home DOM.
const homeHtml=fs.readFileSync(path.join(out,'index.html'),'utf8');
const updatesHtml=fs.readFileSync(path.join(out,'site-updates.html'),'utf8');
assert.match(homeHtml,/<a href="\/site-updates.html" id="ddSiteUpdatesButton">/);
assert.doesNotMatch(homeHtml,/id="ddR3ReleaseAnnouncement"|id="ddResearchReleaseNotes"|PINNED SITE NEWS/);
assert.equal((updatesHtml.match(/id="ddR3ReleaseAnnouncement"/g)||[]).length,1);
assert.match(updatesHtml,/id="ddR3ReleaseGuide"/);
assert.match(updatesHtml,/href="\/research\/r3-lab\/"/);
for(const term of ['Research Gap Finder','Hypothesis Lab','Compare','History','Enable encrypted saving','Save encrypted backup to account','manual','independent security review','521 indexed records','27-F-0917','42-topic, 14-day scheduled trial','pending media clearance and playback testing','Android beta'])assert(updatesHtml.includes(term),'Release notes missing '+term);
const r3Html=fs.readFileSync(path.join(out,'research/r3-lab/index.html'),'utf8');
assert.match(r3Html,/data-r3-hosted="true"/);
assert.match(r3Html,/noindex,nofollow,noarchive/);
assert.match(r3Html,/\/assets\/community-test-config\.js|\.\.\/\.\.\/assets\/community-test-config\.js/);
assert.match(r3Html,/r3CloudPanel/);
if(production){
 assert.doesNotMatch(r3Html,/r3QaPanel|r3QaOwnId|hypothesis-session-qa\.js|dd_r3_qa/,
  'Production must not contain the preview-only account QA UI');
}else{
 assert.match(r3Html,/r3QaPanel/);
 assert.ok(r3Html.includes('hypothesis-session-qa.js'),'Hosted R3 QA script link missing');
}
assert.match(r3Html,/integrity="sha384-uteMfOloLDGt042uDz\+xHGF3ym63\/WQ6rFq7murQRG8Ih7QrXGEGNtWd8688sb4O"/);
assert.match(r3Html,/@supabase\/supabase-js@2\.119\.0/,'R3 cloud SDK must stay pinned');
assert.doesNotMatch(r3Html,/127\.0\.0\.1:4175/,'Hosted R3 must not claim localhost origin');
assert.ok(!paths.some(p=>p.startsWith('experiments/')||
 p.startsWith('supabase/')||p.endsWith('.cjs')||p.endsWith('.sql')),
 'No R3 experiments/SQL/server/test files in public output');
for(const f of ['MASTER_HANDOVER.md','finance_local/vault.py','supabase/PRIVATE_CHAT_CONSENT_REVIEW.sql',
 'data/gep-2026-09-preflight-summary.json','data/news-feed-health.json','data/modern-official-uap-seed.json'])
 assert.ok(!names.has(f),'Internal file leaked: '+f);
assert.equal(m.totalBytes,m.files.reduce((n,f)=>n+f.bytes,0));
const pages=fs.readFileSync(path.join(root,'.github/workflows/pages.yml'),'utf8');
assert.match(pages,/path: \.release-staging\/public-site/);
assert.doesNotMatch(pages,/path: \.\s*(?:\n|$)/);
// Check actual HTML static paths and literal JSON dependencies. The previous
// hash/allowlist test did not detect accidentally omitted relative scripts.
function assetPath(file,target){
 const url=target.split(/[?#]/)[0].trim();
 if(!url||/^(?:https?:)?\/\//i.test(url)||url.startsWith('data:')||
   url.startsWith('mailto:')||url.startsWith('#')||
   !/\.(?:html?|mjs|js|css|svg|json|webmanifest|png|ico|txt|xml|pdf)$/i.test(url))
  return null;
 return url.startsWith('/')?url.slice(1):
  path.posix.normalize(path.posix.join(path.posix.dirname(file),url));
}
let dependencyCount=0;
for(const file of paths.filter(p=>p.endsWith('.html'))){
 const html=fs.readFileSync(path.join(out,file),'utf8');
 // Inline code may contain CSS selectors like a[href="./old-page.html"].
 // Those are NOT navigational HTML references and must not fail publication.
 const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
                  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
 for(const m of markup.matchAll(/<(?:a|img|iframe|script|link|source)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"'<>]+)["'][^>]*>/gi)){
  const rel=assetPath(file,m[1]);if(!rel)continue;
  assert.ok(names.has(rel),'Public page references omitted file '+file+' => '+m[1]+' => '+rel);
  dependencyCount++;
 }
}
for(const file of ['index.html','assets/live-hearings.js','assets/live-schedule.js']){
 const text=fs.readFileSync(path.join(out,file),'utf8');
 for(const m of text.matchAll(/fetch\(\s*['"](data\/[^'"?]+\.json)['"]/g)){
  assert.ok(names.has(m[1]),'Public JS fetch references omitted file '+file+' => '+m[1]);
  dependencyCount++;
 }
}
console.log('PASS '+dependencyCount+' actual HTML/static JSON references are in public-only bundle');
console.log('PASS release packaging: '+m.files.length+' files; internal finance/SQL/QA excluded; root Pages upload disabled');
