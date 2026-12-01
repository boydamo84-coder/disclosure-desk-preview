'use strict';
// Isolated local browser acceptance. No traffic to source publishers or live accounts.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright-core');
const BASE='http://127.0.0.1:4173';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const width of [393,1280]){
  const context=await browser.newContext({viewport:{width,height:850},isMobile:width===393,hasTouch:width===393});
  await context.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
  await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===BASE)return r.continue();if(u.hostname==='unpkg.com'&&u.pathname==='/leaflet@1.9.4/dist/leaflet.js')return r.fulfill({path:path.resolve('node_modules/leaflet/dist/leaflet.js'),contentType:'application/javascript'});return r.abort();});
  const page=await context.newPage();
  await page.goto(BASE+'/uap-congressional-hearings');
  assert.match(await page.locator('h1').innerText(),/congressional UAP hearings/i);
  for(const id of ['alexandro-wiggins','jeffrey-nuccetelli','dylan-borland','joe-spielberger','david-grusch'])assert.equal(await page.locator('a[href="/people/'+id+'"]').count(),1);
  await page.locator('a[href="/people/alexandro-wiggins"]').click();
  assert.match(await page.locator('h1').innerText(),/Alexandro Wiggins/);
  assert.match(await page.locator('main').innerText(),/personal views/);
  await page.locator('a[href="/uss-jackson-2023"]').click();
  assert.match(await page.locator('main').innerText(),/Source ledger.+attribution and limitations/s);
  assert.equal(await page.locator('a[href="https://www.weaponizedpodcast.com/episodes-3/episode-73"]').count(),1);
  await page.locator('a[href*="dd_archive_case=featured-uss-jackson-2023"]').click();
  const dlg=page.locator('#archiveCaseDialog');
  await dlg.waitFor({state:'visible'});
  await dlg.locator('#dd-case-source-wiggins-statement').waitFor({state:'attached'});
  for(const [id,sourceId] of [['featured-go-fast-2015','aaro-analysis'],['featured-langley-2012','borland-statement'],['featured-vandenberg-2005','nuccetelli-statement'],['nara-bluebook-302532129','chieftain-1964']]){
   await page.evaluate(id=>archiveCaseOpen(id),id);
   const row=dlg.locator('#dd-case-source-'+sourceId);await row.waitFor({state:'attached'});
   await row.evaluate(el=>{let d=el.closest('details');while(d){d.open=true;d=d.parentElement.closest('details');}});
   assert(await row.isVisible(),id+' evidence source visible');
   assert.equal(await row.locator('[data-evidence-action="citation"]').count(),1);
   assert.equal(await row.locator('[data-evidence-action="board"]').count(),1);
  }
  assert.match(await dlg.locator('#dd-case-source-chieftain-1964').innerText(),/partial front-page reproduction/);
  await page.goto(BASE+'/who-is-who?person=dylan-borland',{waitUntil:'domcontentloaded'});
  await page.locator('#personProfile').waitFor({state:'visible'});assert.equal(await page.locator('#profileName').innerText(),'Dylan Borland');
  assert.match(await page.locator('body').innerText(),/Langley/);
  console.log('PASS '+width+'px: hearing → person → source guide → interactive archive; all 4 new dossiers and local press source; citation and Board actions present; directory deep link');
  await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
