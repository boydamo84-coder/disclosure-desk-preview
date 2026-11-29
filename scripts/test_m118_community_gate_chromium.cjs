'use strict';
// Test the exact embedded snapshot, not a mock publication screen. Never contact live services.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const base='http://127.0.0.1:4173';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [320,393,1280]){
   const page=await browser.newPage({viewport:{width,height:852},userAgent:'Mozilla/5.0 Android DisclosureDeskAndroid'});
   const publicationRequests=[];
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(/community_research|community_publication/.test(url.pathname))publicationRequests.push(url.pathname);
    return url.origin===base?route.continue():route.abort('blockedbyclient');
   });
   await page.goto(base+'/?dd_tab=communityResearchPage&dd_publication=2a2299cb-a794-4060-a0df-3cb546a3c656');
   await page.waitForFunction(()=>window.DD_COMMUNITY_FEATURES!==undefined);
   assert.deepEqual(await page.evaluate(()=>['researchPublishing','researchArticlePublishing','researchEngagement','researchModeration','researchAuthorTools'].map(k=>window.DD_COMMUNITY_FEATURES[k])),[false,false,false,false,false]);
   assert.equal(await page.locator('#communityResearchPage').isVisible(),false);
   assert.equal(await page.locator('[data-tab="communityResearchPage"]').isVisible(),false);
   assert.equal(await page.locator('script[src*="community-publication-preview"]').count(),0);
   await page.locator('[data-tab="archivePage"]').click();
   await page.locator('#archivePage').waitFor({state:'visible'});
   assert.equal(await page.locator('#communityResearchPage').isVisible(),false);
   assert.deepEqual(publicationRequests,[]);
   await page.close();
  }
 }finally{await browser.close()}
 console.log('PASS M118 exact embedded snapshot: community deep link and dock hidden at 320/393/1280px; five flags false; no publication requests; retained archive navigation.');
})().catch(e=>{console.error(e);process.exitCode=1});
