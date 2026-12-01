'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),fs=require('node:fs');
const BASE='http://127.0.0.1:4173',root='.release-staging/public-site';
const packed=JSON.parse(fs.readFileSync(root+'/data/public-search-index.json','utf8'));
assert.equal(packed.version,1);assert.ok(packed.rows.length>=14000);
assert.equal(packed.rows.filter(r=>packed.dicts[0][r[0]]==='People').length,67);
assert.equal(packed.rows.filter(r=>packed.dicts[0][r[0]]==='Archive').length,12982);
const fixture=[
 {id:'official-fixture',headline:'UAP synthetic test official announcement',source:'US agency',sourceType:'government',date:new Date().toISOString(),category:'UAP',url:'https://example.gov/uap'},
 {id:'media-fixture',headline:'UAP synthetic test news report',source:'Reuters',date:new Date(Date.now()-10000).toISOString(),category:'UAP',url:'https://reuters.com/fixture'},
 {id:'unknown-fixture',headline:'UAP synthetic test other reporting',source:'Example publisher',date:new Date(Date.now()-20000).toISOString(),category:'UAP',url:'https://example.org/fixture'},
 {id:'cryptid-fixture',headline:'Bigfoot enthusiast story',source:'Reuters',date:new Date().toISOString(),category:'UAP',url:'https://reuters.com/cryptid'}
];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [320,393,1280]){
  const c=await b.newContext({viewport:{width,height:800},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(()=>{localStorage.setItem('dd-welcome-tour-choice-v2','dismissed');localStorage.setItem('dd-synthetic-private','supersecretphosphorescent')});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await c.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.hostname==='raw.githubusercontent.com'&&u.pathname.endsWith('/data/news-alerts.json'))return r.fulfill({json:fixture,headers:{'access-control-allow-origin':'*'}});
   if(u.origin===BASE)return r.continue();return r.abort();
  });
  const settled=()=>p.waitForFunction(()=>document.getElementById('ddSearchCoverage')?.textContent.includes('public catalogue entries')&&!document.getElementById('ddSearchStatus').textContent.includes('loading'));
  const geom=async()=>{const g=await p.evaluate(()=>({w:innerWidth,s:document.documentElement.scrollWidth}));assert.equal(g.w,g.s,JSON.stringify(g))};
  await p.goto(BASE+'/',{waitUntil:'domcontentloaded'});
  await p.locator('#ddHomeSearchQuery').waitFor();await geom();
  const icon=p.locator('header.top .dd-search-entry-icon');assert(await icon.isVisible());
  const box=await icon.boundingBox();assert(box.width>=32&&box.height>=40&&box.x+box.width<=width,JSON.stringify(box));
  await p.locator('#ddHomeSearchQuery').fill('Rendlesham Forest');
  await p.locator('.dd-home-search button').click();
  await p.waitForURL('**/search?q=*');await settled();await geom();
  assert(await p.locator('#ddSearchList a').filter({hasText:'Rendlesham Forest'}).count()>0);
  await p.locator('[data-search-type="People"]').click();assert(await p.locator('#ddSearchList a[href="/people/charles-halt"]').isVisible());
  await p.locator('[data-search-type="Documents"]').click();assert(await p.locator('#ddSearchList li').count()>0);
  await p.locator('#ddSearchClear').click();
  await p.locator('#ddUniversalQuery').fill('UFO');await p.locator('#ddUniversalForm button').click();
  await p.locator('#ddSearchNext').waitFor();assert.equal(await p.locator('#ddSearchList li').count(),20);
  await p.locator('#ddSearchNext').click();assert.equal(new URL(p.url()).searchParams.get('page'),'2');assert.equal(await p.locator('#ddSearchList li').count(),20);
  await p.reload({waitUntil:'domcontentloaded'});await settled();assert.equal(new URL(p.url()).searchParams.get('page'),'2');
  assert.match(await p.locator('#ddSearchPageInfo').innerText(),/^Page 2 of/);await geom();
  await p.locator('#ddSearchPrev').click();assert.match(await p.locator('#ddSearchPageInfo').innerText(),/^Page 1 of/);
  await p.locator('#ddUniversalQuery').fill('supersecretphosphorescent');await p.locator('#ddUniversalForm button').click();assert.equal(await p.locator('#ddSearchList li').count(),0);
  await p.locator('#ddUniversalQuery').fill('UAP synthetic test');await p.locator('#ddUniversalForm button').click();await p.locator('[data-search-type="News"]').click();
  assert.equal(await p.locator('#ddSearchList li').count(),3);
  await p.locator('#ddSearchFormat').selectOption('official');assert.equal(await p.locator('#ddSearchList li').count(),1);assert.match(await p.locator('#ddSearchList').innerText(),/official announcement/);
  await p.locator('#ddSearchFormat').selectOption('media');assert.match(await p.locator('#ddSearchList').innerText(),/news report/);
  await p.locator('#ddSearchClear').click();await p.locator('#ddUniversalQuery').fill('CIA-UAP-D024');await p.locator('#ddUniversalForm button').click();
  assert(await p.locator('#ddSearchList a[href="/pursue#record-r08-cia-uap-d024"]').isVisible());
  await p.goto(BASE+'/news',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.querySelector('#newsGrid article[data-news-id]'));
  await p.locator('#newsSourceType').selectOption('official');
  assert.equal(await p.locator('#newsGrid article[data-news-id]').count(),1);
  assert.equal(await p.locator('#newsGrid article').first().getAttribute('data-news-id'),'official-fixture');
  assert.equal(new URL(p.url()).searchParams.get('news_source'),'official');
  await p.locator('#ddNewsClearFilters').click();assert.equal(await p.locator('#newsSourceType').inputValue(),'All');
  await p.locator('#ddHomeDock .dd-dock-more').click();assert(await p.locator('#ddDockMore .dd-dock-search').isVisible());
  await p.locator('#ddDockMore .dd-dock-search').click();await p.waitForURL('**/search');
  await p.goto(BASE+'/who-is-who',{waitUntil:'domcontentloaded'});
  await p.locator('#ddWebSecondaryNav .dd-dock-more').click();assert(await p.locator('#ddDockMore .dd-dock-search').isVisible());
  assert.deepEqual(errors.filter(e=>/ReferenceError|SyntaxError|TypeError/.test(e)),[]);
  console.log('PASS '+width+'px Home & header, deep links/filters, category counts, 20-per-page, reload, private keyword exclusion, live-news source-type filter and shared More');await c.close();
 }
 const c=await b.newContext({serviceWorkers:'block'}),p=await c.newPage();
 await c.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===BASE&&u.pathname!=='/data/public-search-index.json'?r.continue():r.abort()});
 await p.goto(BASE+'/search?q=Roswell',{waitUntil:'domcontentloaded'});await p.locator('#ddSearchRetry').waitFor();assert.match(await p.locator('#ddSearchCoverage').innerText(),/Catalogue unavailable|catalogue unavailable/);assert.match(await p.locator('#ddSearchCoverage').innerText(),/Results may be incomplete/);
 console.log('PASS unavailable catalogue and remote feed fallback, honest partial-state/retry');
 await c.close();
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
