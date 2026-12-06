'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]), read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const dir=fs.existsSync(path.join(__dirname,'naids.json'))?__dirname:path.join(__dirname,'../recovered-index'), official=read(path.join(dir,'naids.json')), missing=read(path.join(dir,'missing-naids.json'));
const archive=read(path.join(root,'data/historical-news-archive.json')), records=archive.filter(r=>r.id.startsWith('nara-bluebook-'));
const pending=records.filter(r=>r.catalogueMetadataPending), expected=new Set(missing.map(n=>'nara-bluebook-'+n));
assert.deepEqual(records.map(r=>Number(r.id.split('-').at(-1))).sort((a,b)=>a-b),official);
assert.equal(pending.length,394);assert.equal(records.length-pending.length,10228);
assert.equal(new Set(archive.map(r=>r.id)).size,archive.length);
for(const r of pending){
 assert(expected.has(r.id));assert.equal(r.year,null);assert.equal(r.kind,'Official catalogue file unit (metadata pending)');
 assert.equal(r.url,'https://catalog.archives.gov/id/'+r.id.split('-').at(-1));
 assert.match(r.description,/not a verified sighting/);assert(!('city' in r||'eventDate' in r||'lat' in r||'lon' in r));
}
const research=require(path.join(root,'scripts/archive_research.cjs'))(root,Object.keys(require(path.join(root,'scripts/build_public_discovery.cjs')).pages));
assert.equal(research.counts.individualCaseRecords,12945);assert.equal(research.counts.catalogueRecords,13915);
assert.equal(research.counts.collectionAndReferenceRecords,423);
assert(!research.registry.some(r=>expected.has(r.id)),'Pending source references never count as canonical cases');
const out=path.join(root,'.release-staging/public-site');
const search=read(path.join(out,'data/public-search-index.json'));
const result=search.rows.filter(r=>expected.has(new URL(r[2],'https://example.test').searchParams.get('dd_archive_case')));
assert.equal(result.length,394);
for(const r of result){assert.equal(r[4],'');assert.equal(search.dicts[2][r[5]],'Folder date not yet recovered');assert.match(r[8],/^https:\/\/catalog\.archives\.gov\/id\/\d+$/)}
const citations=read(path.join(out,'research/data/public-evidence-index.json')).filter(r=>expected.has(r.id.split('|').at(-1)));
assert.equal(citations.length,394);assert(citations.every(r=>r.year===''&&r.location===''));
console.log('PASS: exact official NAID coverage, 394 pending references, no false cases or dates, all 394 indexed in search and W.NE.');
// Run the exact browser logic in VM without making a production request.
const vm=require('node:vm');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const functionSlice=(name,next)=>{const a=html.indexOf('function '+name+'('),b=html.indexOf('function '+next+'(',a+1);assert(a>=0&&b>a);return html.slice(a,b).trim();};
const box={};vm.createContext(box);
vm.runInContext(functionSlice('ddBlueBookCataloguePending','ddArchiveDocumentYear')+
 functionSlice('ddArchiveDocumentYear','ddArchiveDateLabel')+
 functionSlice('ddArchiveDateLabel','ddPursueArchiveRecords'),box);
for(const r of pending){
 assert(box.ddBlueBookCataloguePending(r));assert.equal(box.ddArchiveDocumentYear(r),null);
 assert.equal(box.ddArchiveDateLabel(r),'Folder date not yet recovered');
 assert(!box.ddBlueBookCataloguePending({...r,url:'https://example.test/id/'+r.id}));
 assert(!box.ddBlueBookCataloguePending({...r,year:1969}));
}
assert.equal(box.ddArchiveDateLabel(records.find(r=>!r.catalogueMetadataPending)).startsWith('Record/event year:'),true);
assert.match(html,/Number\.isInteger\(r\.year\)\|\|ddBlueBookCataloguePending\(r\)/);
assert.match(html,/const researchable=next\.filter\(r=>!ddBlueBookCataloguePending\(r\)\)/);
assert.match(html,/function archiveConnections\(item[^)]*\)\{\s*if\(ddBlueBookCataloguePending\(item\)\)return \[\]/);
const conn=require(path.join(root,'assets/case-connections.js')).build([...pending,{id:'catalogue',title:'US National Archives catalogue',year:1947}]);
assert.equal(conn.size,1);for(const r of pending)assert.deepEqual(conn.search(r),[]);
assert.match(html,/if\(ddBlueBookCataloguePending\(r\)\)return \{newsMatches:\[\],videoMatches:\[\]\}/);
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){
 if(m[0].match(/type=["']application\/(?:ld\+json|json)["']/i)||!m[1].trim())continue;
 new vm.Script(m[1]);
}
console.log('PASS: exact frontend date/pending guards, no speculative matching and inline JavaScript syntax.');
if(process.argv.includes('--static-only'))process.exit(0);
const {chromium}=require('playwright-core'),BASE='http://127.0.0.1:4173';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [393,1280]){
   const c=await browser.newContext({viewport:{width,height:852},isMobile:width===393,hasTouch:width===393,serviceWorkers:'block'});
   await c.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
   await c.route('**/*',route=>new URL(route.request().url()).origin===BASE?route.continue():route.abort('blockedbyclient'));
   const page=await c.newPage();const id='nara-bluebook-'+(width===393?missing.at(-1):missing[0]);
   await page.goto(BASE+'/?dd_tab=archivePage&dd_archive_case='+id,{waitUntil:'domcontentloaded',timeout:30000});
   await page.waitForFunction(()=>typeof historicalRecords!=='undefined'&&historicalRecords.filter(r=>r.catalogueMetadataPending===true).length===394,null,{timeout:30000});
   const dialog=page.locator('#archiveCaseDialog');
   await dialog.waitFor({state:'visible',timeout:15000});
   assert.match(await dialog.locator('#archiveCaseTitle').innerText(),new RegExp(id.split('-').at(-1)));
   assert.match(await dialog.innerText(),/Folder date not yet recovered/);
   assert.match(await dialog.innerText(),/not a verified sighting/);
   assert(await dialog.locator('a[href="https://catalog.archives.gov/id/'+id.split('-').at(-1)+'"]').count()>0);
   const audit=await page.evaluate(id=>{const r=historicalRecords.find(r=>r.id===id);return {media:archiveMediaLinks(r),connections:archiveConnections(r),pack:ddResearchPackIndex.pack(id),total:historicalRecords.filter(r=>r.id.startsWith('nara-bluebook-')).length};},id);
   assert.equal(audit.total,10622);assert.deepEqual(audit.media,{newsMatches:[],videoMatches:[]});assert.deepEqual(audit.connections,[]);assert(!audit.pack);
   await page.locator('#archiveCaseClose').click();
   await dialog.waitFor({state:'hidden',timeout:10000});
   await page.waitForFunction(()=>!history.state?.ddArchiveCaseId,null,{timeout:10000});
   await page.locator('#archiveSearch').fill(id.split('-').at(-1));
   await page.locator('#archiveList [data-archive-id="'+id+'"]').waitFor({state:'visible',timeout:10000});
   await page.locator('#archiveYear').selectOption('unknown');
   await page.locator('#archiveList [data-archive-id="'+id+'"]').waitFor({state:'visible',timeout:10000});
   console.log('PASS '+width+'px: full archive, direct link, undated search, original source, no false links.');
   await c.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
