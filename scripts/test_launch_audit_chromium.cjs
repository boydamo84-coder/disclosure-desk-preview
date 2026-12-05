'use strict';
// All requests intercepted; fixture news and genuine static candidate catalogue.
// No production traffic, auth, writes or external sources.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const stage=path.resolve(__dirname,'../.release-staging/public-site'),base='http://127.0.0.1:4173';
const rows=Array.from({length:77},(_,i)=>({id:'launch-qa-'+i,headline:'Pentagon fictional QA case '+i,source:'QA fixture',url:'https://fixture.invalid/case/'+i,date:new Date(Date.UTC(2026,10,29,12)-i*3600000).toISOString(),category:'UAP',country:'United Kingdom',sourceType:'publisher'}));
(async()=>{
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 for(const width of [393,1280]){
  const ctx=await browser.newContext({viewport:{width,height:840},isMobile:width<600,hasTouch:width<600,reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']});
  await ctx.addInitScript(()=>{try{localStorage.setItem('dd-welcome-tour-choice-v2','dismissed')}catch(_){}});
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='raw.githubusercontent.com'&&u.pathname.endsWith('/data/news-alerts.json'))return route.fulfill({json:rows,headers:{'access-control-allow-origin':'*'}});
   if(u.origin!==base||route.request().method()!=='GET')return route.abort();
   const f=path.resolve(stage,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!f.startsWith(stage+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({path:f,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream'});
  });
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/',{waitUntil:'load'});
  await p.waitForFunction(()=>document.getElementById('feedStatus').textContent.includes('77 sourced stories'),null,{timeout:25000});
  // The packaged browser's system-ui font cannot type into native controls;
  // independent Chrome validated production search. Fix test-font ONLY.
  await p.addStyleTag({content:'input[type=search], select {font-family:Arial!important}'});
  if(await p.locator('#ddNewsFilterToggle').isVisible()&&await p.locator('#ddNewsFilterToggle').getAttribute('aria-expanded')==='false')await p.locator('#ddNewsFilterToggle').click();await p.locator('#newsSearch').fill('Pentagon');
  assert.equal(await p.locator('#newsSearch').inputValue(),'Pentagon');
  await p.locator('#ddLatestNewsPagerTop [data-page-next]').click();
  await p.waitForFunction(()=>new URL(location.href).searchParams.get('page')==='2');
  const first=await p.locator('#newsGrid [data-news-id]').first().getAttribute('data-news-id');
  await p.locator('#newsGrid details[data-news-rabbit-panel]').first().locator('summary').click();
  const archive=p.locator('#newsArchiveTab');
  await archive.scrollIntoViewIfNeeded();
  await p.waitForTimeout(100);
  const before=await p.evaluate(()=>scrollY);
  await archive.click();
  await p.locator('#archivePage').waitFor({state:'visible'});
  assert(new URL(p.url()).searchParams.get('dd_tab')==='archivePage','inline archive route creates browser entry');
  await p.locator('#ddSiteBack').click();
  await p.locator('#discover').waitFor({state:'visible'});
  await p.waitForTimeout(300);
  assert.equal(await p.locator('#newsSearch').inputValue(),'Pentagon');
  assert.equal(new URL(p.url()).searchParams.get('page'),'2');
  assert.equal(await p.locator('#newsGrid [data-news-id]').first().getAttribute('data-news-id'),first);
  assert(await p.locator('#newsGrid details[data-news-rabbit-panel]').first().evaluate(e=>e.open),'expanded related research restored');
  const after=await p.evaluate(()=>scrollY);assert(Math.abs(after-before)<100,'restore scroll: '+before+'→'+after);
  await p.locator('#newsArchiveTab').click();
  await p.goBack({waitUntil:'domcontentloaded'});await p.locator('#discover').waitFor({state:'visible'});
  assert.equal(await p.locator('#newsSearch').inputValue(),'Pentagon','native Back preserves query');
  await p.locator('#newsArchiveTab').click();
  await p.waitForFunction(()=>document.getElementById('archiveStatus').textContent.includes('13515'),null,{timeout:30000});
  await p.locator('#archiveSearch').fill('Tremonton');
  await p.locator('#archiveYear').selectOption('1952');
  const count=await p.locator('#archiveList .dd-archive-card').count();assert.equal(count,3,'1952 Tremonton source records');
  assert.match(await p.locator('#archiveList .dd-archive-card').first().innerText(),/Document year: 1952.*Release year: 2026/s);
  await p.locator('#archiveYear').selectOption('2026');assert.equal(await p.locator('#archiveList .dd-archive-card').count(),0,'release year not treated as event/document date');
  await p.locator('#archiveYear').selectOption('1952');
  await p.locator('#archiveList [data-open-archive]').first().click();
  await p.locator('[data-copy-archive-citation]').click();
  const copied=await p.evaluate(()=>navigator.clipboard.readText());assert.match(copied,/Tremonton.*1952.*https:\/\/www\.war\.gov/s);
  await p.locator('#archiveCaseClose').click();
  await p.waitForFunction(()=>!history.state?.ddArchiveCaseId);
  await p.locator('#ddCompareCases summary').click();
  await p.locator('#ddCompareLeft').selectOption('featured-rendlesham-1980');await p.locator('#ddCompareRight').selectOption('featured-roswell-1947');
  assert.match(await p.locator('#ddCompareSelection').innerText(),/Rendlesham.*Roswell/s);
  await p.locator('#ddCompareRun').click();assert(await p.locator('.dd-compare-table').isVisible());
  // Focused controls must not be hidden beneath sticky dock/ticker/header.
  await p.locator('#ddSiteHome').click();
  await p.locator('#discover').waitFor({state:'visible'});
  await p.keyboard.press('Tab'); // activate keyboard focus modality
  const links=['a[href="/foia-tracker"]','[data-go="hub"]','[data-go="watchRead"]'];
  for(const sel of links){
   const el=p.locator('#discover '+sel).first();
   await el.evaluate(n=>{const r=n.getBoundingClientRect();window.scrollBy(0,r.top-innerHeight+20);n.focus({preventScroll:true})});
   await p.waitForTimeout(120);
   const hit=await el.evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
   assert(hit,'keyboard focused control visible: '+sel);
  }
  const dateCases=await p.evaluate(()=>[ddPursueDocumentYear('7/2/52','Tremonton Film, Utah, 1952','2026-11-20'),ddPursueDocumentYear('7/30/09','Ten Month Report July 2009','2026-11-20'),ddPursueDocumentYear('1/2/09','Unclear title','2026-11-20'),ddPursueDocumentYear('None','Undated','2026-11-20')].map(x=>x.year));
  assert.deepEqual(dateCases,[1952,2009,null,null]);
  assert.equal(await p.evaluate(()=>ddDecodeMediaTitle('Source&#39;s &amp; &lt;safe&gt;')),"Source's & <safe>");
  await p.locator('#discover [data-go=watchRead]').click();await p.locator('#watchRead').waitFor({state:'visible'});
  await p.goBack({waitUntil:'domcontentloaded'});await p.locator('#discover').waitFor({state:'visible'});
  assert(!errors.length,'page exceptions '+errors.join('; '));
  console.log('PASS launch audit '+width+'px: news context/history/scroll, doc vs release year, archive citation, compare summary, keyboard focus');
  await p.goto(base+'/foia-tracker.html');await p.locator('[data-copy-foia-citation="27-F-0917"]').click();
  assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/27-F-0917.*\/data\/foia\/27-f-0917-decision-extract\.pdf/s);
  console.log('PASS FOIA source citation '+width+'px');
  await ctx.close();
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
