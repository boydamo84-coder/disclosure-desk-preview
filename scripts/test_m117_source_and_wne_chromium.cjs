'use strict';
// The actual delayed W.NE boot and failure guard are covered in test_m113_wne_workspace_chromium.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const base='http://127.0.0.1:4173',source='https://www.war.gov/medialink/ufo/docs-112026-release-08/DOW-UAP-D172-BAASS_Ten_Month_Report_July-2009.pdf';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 Android DisclosureDeskAndroid',permissions:['clipboard-read','clipboard-write']});
  let clicks=0;
  await context.route('**/*',route=>{
   if(route.request().url()===source){clicks++;return route.fulfill({status:200,contentType:'text/html',body:'<h1>Simulated official PDF</h1>'});}
   return new URL(route.request().url()).origin===base?route.continue():route.abort('blockedbyclient');
  });
  await context.addInitScript(()=>Object.defineProperty(navigator,'share',{value:undefined,configurable:true}));
  const page=await context.newPage();
  async function check(group,url=source){
   await group.waitFor({state:'visible'});
   const link=group.locator('a[href^="https://www.war.gov/medialink/ufo/"]').first();
   assert.equal(await link.getAttribute('href'),url);
   assert.equal(await link.getAttribute('target'),'_self','Main frame lets Android hand off the external PDF to its viewer');
   await group.locator('[data-baass-share]').click();
   await group.locator('[data-baass-status]').filter({hasText:'Official PDF link copied.'}).waitFor();
   assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),url);
  }
  await page.goto(base+'/?dd_tab=archivePage');
  const release=page.locator('section[data-baass-release]');
  await check(release);
  await release.locator('a[href^="https://www.war.gov/medialink/ufo/"]').click();
  await page.waitForURL(source);
  assert.equal(clicks,1);
  await page.goto(base+'/pursue.html#record-r08-dow-uap-d172');
  await check(page.locator('section[data-baass-release]'));
  await check(page.locator('#record-r08-dow-uap-d172'));
  await page.goto(base+'/baass-ten-month-report.html#page=89&q=radar');
  await check(page.locator('[data-baass-release]'),source+'#page=89');
  assert.equal(await page.locator('#reader,#local-pdf,#document-query').count(),0);
  assert.equal(await page.locator('a[href="https://uapreadingroom.com/file/dow-uap-d172/"]').count(),1);
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async data=>{window.__m117Share=data},configurable:true}));
  await page.locator('[data-baass-share]').click();
  await page.locator('[data-baass-status]').filter({hasText:'PDF link shared.'}).waitFor();
  assert.equal(await page.evaluate(()=>window.__m117Share.url),source+'#page=89');
  assert.match(await page.evaluate(()=>window.__m117Share.text),/Disclosure Desk/);
  for(const width of [320,393]){await page.setViewportSize({width,height:852});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));}
  const manifest=JSON.parse(fs.readFileSync('.release-staging/public-site/release-manifest.json','utf8'));
  assert.ok(manifest.files.some(x=>x.path==='baass-ten-month-report.html'));
  assert.ok(!manifest.files.some(x=>/pdfjs|baass-reader|baass-report\.pdf/.test(x.path)));
  console.log('PASS M117 Archive/PURSUE/D172 direct PDF navigation, clipboard + share, page fragments, mobile source details and no hosted PDF.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
