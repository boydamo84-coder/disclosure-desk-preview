'use strict';
// Offline public website staging: never deploys, never touches real accounts.
// M71 future release safety: only production may publish in actual Netlify production context.
require('./guard_official_deploy.cjs');
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const discovery=require('./build_public_discovery.cjs');
const root=path.resolve(__dirname,'..'),out=path.join(root,'.release-staging','public-site');
if(fs.existsSync(out))throw Error('Refusing to overwrite existing release staging folder');
require('./prepare_bluebook_catalogue.cjs')(root);
const top=['index.html','uap-escape-earth.html','research-gear.html','android-beta.html','search.html','first-investigation.html','site-updates.html','guide.html','sources.html','research-collaborations.html','pursue.html','baass-ten-month-report.html','foia-tracker.html','discussion-hosts.html','investigations.html','rendlesham-forest-1980.html','roswell-1947.html','who-is-who.html','world-uap-programmes.html','community-rules.html','privacy.html','terms.html','research-edition.html',
 'cloud-boards.js','manifest.webmanifest','robots.txt','sitemap.xml','ads.txt','app-ads.txt','50507f47f60a45d58bc76a952ea17474.txt'];
const data=['approved-live-events.json','curated-historical-cases.json','evidence-dna-claim-drafts.json','public-people-directory.json','public-people-directory-additions-m58.json','public-source-verification.json','pursue-index.json','who-editorial-handoff-m29.json','public-person-case-links.json','programmes-places-m58.json','curated-official-videos.json',
 'disclosure-clips.json','dvids-playback-sources.json','disclosure-map.json','source-row-geography.json','historical-news-archive.json',
 'international-source-registry.json','news-alerts.json'];
// Validate the reviewed metadata before copying it into any public package.
const geoRegistry=JSON.parse(fs.readFileSync(path.join(root,'data/source-row-geography.json'),'utf8'));
const rawGeoRecords=['data/curated-historical-cases.json','data/historical-news-archive.json'].flatMap(f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8')));
if(Object.keys(geoRegistry).sort().join('|')!=='rows|version'||geoRegistry.version!==1||!Array.isArray(geoRegistry.rows)||
 require('../assets/case-research-pack.js').sourceGeography(rawGeoRecords,geoRegistry).size!==geoRegistry.rows.length)
 throw Error('Invalid source-row geography registry; refusing public package');
const webExt=new Set(['.html','.js','.mjs','.txt','.css','.svg','.png','.jpg','.jpeg','.webp','.gif','.ico','.woff2','.mp3']);
const files=[];
// Explicitly excluded development-only worksheet. It remains executable in its
// isolated fixture, but is never copied into the candidate public website.
const developmentOnly=Object.freeze({assets:['who-community-worksheet-m57.js'],research:['community-publication-preview.js']});
function copy(rel){
 const src=path.resolve(root,rel),dest=path.resolve(out,rel);
 if(!src.startsWith(root+path.sep)||!dest.startsWith(out+path.sep))throw Error('Unsafe path '+rel);
 const stat=fs.lstatSync(src);
 if(!stat.isFile()||stat.isSymbolicLink())throw Error('Non-regular source '+rel);
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 if(rel==='pursue.html'||rel==='who-is-who.html'){
  const raw=fs.readFileSync(src,'utf8');
  const isArchive=rel==='pursue.html';
  const marker=isArchive?'<!-- dd-public-pursue-index -->':'<!-- dd-public-people-index -->';
  if(!raw.includes(marker))throw Error('Missing fallback index marker: '+rel);
  const index=isArchive?discovery.pursueIndex(root):discovery.peopleIndex(root);
  fs.writeFileSync(dest,raw.replace(marker,()=>index),{flag:'wx'});
 }else fs.copyFileSync(src,dest,fs.constants.COPYFILE_EXCL);
 const bytes=fs.readFileSync(dest);
 files.push({path:rel,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
}
// Explicit filename review: adding another .js/.html to assets or research
// must never silently make it publicly accessible on a subsequent deploy.
const approvedWeb=Object.freeze({
 assets:[
  'uap-flight-core.js','uap-flight.js','uap-flight.css','uap-night-flight.mp3','uap-orbital-pulse.mp3','uap-nevada.webp','uap-city.webp','uap-aurora.webp','uap-orbit.webp',
  'universal-search.js','universal-search.css','news-source-type.js',
  'archive-research.js','archive-research.css','case-context.js','case-research-pack.js','research-pack-ui.js','case-discovery-updates.js','evidence-finder.js','research-leaderboard.js','research-leaderboard.css','archive-community-evidence.js','baass-source-link.js','research-spotlight.js','research-public.css','research-gear.css','research-public.js','discussion-hosts.js','host-recommendations.js','who-private-worksheet-m76.js','media-submissions.js','community-polish.css','secondary-editorial-nav.css','secondary-editorial-nav.js','site-dock.js','share-desk.jpg','share-research.jpg','share-people.jpg','house-sponsorship.css','house-sponsorship.js','house-bds-solutions.webp','house-bds-business.webp','house-dd-evidence.webp','house-dd-investigation.webp','house-sponsor-your-business.webp','house-euexia.webp','house-pathfinder-grow.webp','site-ad-layout-m01.css','site-ad-layout-m01.js','site-adsterra-m02.js','case-comment-moderation.js','case-connections.js','evidence-dna.js','research-snapshots.js','dd-timeline-studio.js','research-graph-view.js','research-graph-view.css','research-board-integration.js','person-case-links.js','people-directory.js','world-uap-programmes.js','who-archive-return.js','source-verification.js','who-international-programmes-m68.js','source-outreach-digest-m68.js','source-outreach-digest-m68.css','page-help.js','case-discussions.js','chat-tab-ui.js','community-discussions.js',
  'community-test-config.js','community-article.js','community-research.js','community-votes.js','confirmation-dialog.js','disclosure-desk-mark.svg',
  'discussions-admin.js','historical-satellite.js','inline-news-comments.js','unified-action-rails.js',
  'live-chat.js','live-hearings.js','live-schedule.css','live-schedule.js',
  'news-ticker.css','news-ticker.js','news-article-votes.js',
  'profile-avatars.js','member-avatars.js','profile-private-chat.js','public-profiles.js','research-hub.js',
  'support-site.js','watch-read.js','witness-community.js'
 ],
 research:[
  'google-drive-config.js','google-drive.js','vendor-jszip-3.10.1.js','vendor-dompurify-3.4.17.js','vendor-docx-9.5.1.js','vendor-mammoth-1.12.3.js','docx-tools.js','docx-import-worker.js','guest-preview.html','wne-demo-workspace.png','wne-demo-workspace-mobile.png','import-cloud-bridge.js','import.html',
  'index.html','community-article-publish.js','research-auth-guard.js','research-bible.html','research-entry.js',
  'research-library-cloud-bridge.js','research-site-nav.css',
  'research-docx-import.js','research-insert-menu.js','research-site-nav.js','research-text-size.js','research-workspace.html','restore-copy.html',
  'restore-library.html','restore-library-core.js','restore-library.js',
  'restore-copy.js','wne-cloud-bridge.js','wne-export-integration.js',
  'wne-research-live-spelling.js','wne-dialogs-m34.js','wne-polish-m34.css','wne-polish-m34.js',
  'wne-view-m39.css','wne-view-m39.js','wne-ui-m40.css','wne-ui-m40.js','wne-citations.js','wne-document-format.js','wne-word-tools.css','wne-word-tools.js','wne-research-snapshots.js','wne-research-snapshots.css','wne.html'
 ]
});
function websiteDir(dir){
 const allowed=new Set(approvedWeb[dir]),found=new Set();
 for(const d of fs.readdirSync(path.join(root,dir),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  if(developmentOnly[dir]?.includes(d.name)){
   if(!d.isFile()||fs.lstatSync(path.join(root,dir,d.name)).isSymbolicLink())
    throw Error('Non-regular development fixture: '+dir+'/'+d.name);
   continue;
  }
  // The sole approved nested directory is copied by an explicit JSON allowlist below.
  if(dir==='research'&&d.isDirectory()&&d.name==='data')continue;
  if(!d.isFile()||!webExt.has(path.extname(d.name).toLowerCase())||!allowed.has(d.name))
   throw Error('Unexpected or unapproved public web file: '+dir+'/'+d.name);
  found.add(d.name);copy(dir+'/'+d.name);
 }
 for(const required of allowed)if(!found.has(required))
  throw Error('Approved website dependency missing: '+dir+'/'+required);
}
top.forEach(copy);websiteDir('assets');websiteDir('research');
require('./build_public_share_catalogue.cjs')(root);
data.forEach(p=>copy('data/'+p));
function addGenerated(rel, bytes){
 fs.mkdirSync(path.dirname(path.join(out,rel)),{recursive:true});
 const contents=Buffer.from(bytes);
 fs.writeFileSync(path.join(out,rel),contents,{flag:'wx'});
 files.push({path:rel,bytes:contents.length,sha256:crypto.createHash('sha256').update(contents).digest('hex')});
}
addGenerated('news.html',require('./build_news_page.cjs')(root));
const archiveResearch=require('./archive_research.cjs')(root,Object.keys(discovery.pages));
fs.mkdirSync(path.join(out,'data','archive-research'),{recursive:true});
addGenerated('data/archive-research/index.json',JSON.stringify(archiveResearch.index)+'\n');
const connectionEvidence=JSON.stringify(require('./build_case_connection_evidence.cjs')(archiveResearch))+'\n';
if(Buffer.byteLength(connectionEvidence)>1000000)throw Error('Case connection evidence exceeds size budget');
addGenerated('data/archive-research/connection-evidence.json',connectionEvidence);
// This index reports editorial dossier dates, not external search timestamps.
const updateIndex={version:1,cases:Object.fromEntries(archiveResearch.cases.map(c=>[c.id,{reviewedOn:c.reviewedOn,sourceCount:c.sources.length}]))};
addGenerated('data/archive-research/update-index.json',JSON.stringify(updateIndex)+'\n');
const discoveryStatus=require('./shard_discovery_status.cjs').fromFile(process.env.DD_REVIEWED_DISCOVERY_SNAPSHOT,
 new Set(archiveResearch.registry.filter(row=>row.id===row.caseId).map(row=>row.id)));
for(const [file,bytes] of discoveryStatus.files)addGenerated(file,bytes);
const skyFiles=require('./research_sky_public_files.cjs');
for(const file of skyFiles)copy(file);

const searchBuilder=require('./build_universal_search.cjs');
const searchIndex=JSON.stringify(searchBuilder.pack(searchBuilder(root,archiveResearch).rows))+'\n';
if(Buffer.byteLength(searchIndex)>6000000)throw Error('Public search index exceeds size budget');
addGenerated('data/public-search-index.json',searchIndex);
for(const dossier of archiveResearch.cases)
 addGenerated('data/archive-research/'+dossier.id+'.json',JSON.stringify(dossier)+'\n');
for(const [slug,definition] of Object.entries({...discovery.pages,...discovery.extraPages(root)}))addGenerated(slug+'.html',discovery.pageHtml(slug,definition));
addGenerated('data/case-dossier-readers.js',discovery.caseReaders(root));
// Generated from approved public source catalogues; never copy private data.
const spotlightPath='data/research-spotlight.json';
const spotlightBytes=Buffer.from(JSON.stringify(require('./build_spotlight_catalogue.cjs')(root))+'\n');
if(spotlightBytes.length>40000)throw Error('Spotlight catalogue exceeds its size budget');
addGenerated(spotlightPath,spotlightBytes);
// Homepage background assets are only released after exact-source licence review and explicit media gate activation.
const themeEnabled=fs.readFileSync(path.join(root,'index.html'),'utf8').includes('id="ddHomeThemeHero" data-media-ready="true"');
if(themeEnabled){
 for(const name of ['nightfall','eclipse'])for(const ext of ['mp4','jpg']){
  const rel='data/'+name+'.'+ext;
  const size=fs.statSync(path.join(root,rel)).size;
  if(size<1||size>(ext==='mp4'?1500000:150000))throw Error('Theme media size budget exceeded: '+rel);
  copy(rel);
 }
}

copy('research/data/curated-public-cases.json');
const evidenceIndex=JSON.stringify(require('./build_wne_evidence_index.cjs')(root,archiveResearch))+'\n';
if(Buffer.byteLength(evidenceIndex)>15000000)throw Error('W.NE evidence index exceeds its budget');
addGenerated('research/data/public-evidence-index.json',evidenceIndex);
for(const file of ['27-f-0917-decision-extract.pdf','27-f-0917-referral-extracts.pdf'])copy('data/foia/'+file);
// R3: a separately scoped, noindex browser page with opt-in account-backed
// ciphertext only. Original website bundle and navigation stay intact.
require('./build_r3_hosted_assets.cjs')(root,out,files);
const cfg=fs.readFileSync(path.join(out,'assets/community-test-config.js'),'utf8');
for(const flag of ['privateChat:enabled','discussions:enabled','profileAvatars:enabled','researchPublishing:production','researchEngagement:production','researchModeration:production','researchAuthorTools:production','researchArticlePublishing:production','discussionHosts:enabled','hostRecommendations:enabled'])
 if(!cfg.includes(flag))throw Error('Unapproved feature activation detected: '+flag);
// M70 release gate: unfinished claim ballots and real Adsterra cannot be activated by this bundle.
const whoHtml=fs.readFileSync(path.join(out,'who-is-who.html'),'utf8');
if(whoHtml.includes('who-evidence-ballot-m64.js')||whoHtml.includes('who-evidence-ballot-m64.css'))throw Error('Unapproved Who evidence voting runtime bundled');
if(!cfg.includes('evidenceFinder:production')||!cfg.includes('researchLeaderboard:production'))throw Error('Finder and leaderboard must be production-host-only, protected by database gates');
if(!cfg.includes('archiveCommunityEvidence:false'))throw Error('Community Evidence candidate must stay OFF');
if(!cfg.includes('whoEvidenceBallots:false'))throw Error('Who evidence ballots must stay OFF');
// M76 self-evaluation is client-only and must never add voting, API or storage writes.
if(!whoHtml.includes('who-private-worksheet-m76.js'))throw Error('Private worksheet entrypoint missing');
const adSource=fs.readFileSync(path.join(out,'assets/site-adsterra-m02.js'),'utf8');
if(!adSource.includes('const RELEASE_ENABLED=false;'))throw Error('Real Adsterra must stay OFF');
if(files.some(f=>f.path.includes('who-evidence-ballot-m64')||f.path.includes('who-community-approvals-m64')))
 throw Error('Unapproved voting draft in public release');
const manifest={type:'Disclosure Desk candidate static site - NOT DEPLOYED',files:files.sort((a,b)=>a.path.localeCompare(b.path)),
 totalBytes:files.reduce((n,f)=>n+f.bytes,0)};
fs.writeFileSync(path.join(out,'release-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log('PASS allowlisted public staging: '+files.length+' files '+manifest.totalBytes+' bytes; NO deploy');
