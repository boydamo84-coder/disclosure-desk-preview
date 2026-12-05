'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright-core');
const BASE='http://127.0.0.1:4173';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [320,393,1280]){
   const ctx=await browser.newContext({viewport:{width,height:width===320?640:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block',acceptDownloads:true});
   await ctx.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
   await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===BASE)return r.continue();if(u.hostname==='unpkg.com'&&u.pathname.endsWith('/leaflet.js'))return r.fulfill({path:path.resolve('node_modules/leaflet/dist/leaflet.js'),contentType:'application/javascript'});if(u.hostname==='unpkg.com'&&u.pathname.endsWith('/leaflet.css'))return r.fulfill({path:path.resolve('node_modules/leaflet/dist/leaflet.css'),contentType:'text/css'});return r.abort()});
   const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(18000);page.on('pageerror',e=>errors.push(e.message));
   for(const p of ['/investigations','/privacy','/nasa-uap-study']){
    const resp=await page.goto(BASE+p,{waitUntil:'domcontentloaded'});assert.equal(resp.status(),200,p);
    await page.locator('#ddWebSecondaryNav.dd-site-dock').waitFor();const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,more:document.querySelector('.dd-dock-more').getBoundingClientRect().right}));
    assert(geometry.scroll<=width+1,p+' overflow '+JSON.stringify(geometry));assert(geometry.more<=width+1,p+' More clipped');
   }
   await page.goto(BASE+'/',{waitUntil:'domcontentloaded'});
   await page.locator('#ddHomeDock.dd-site-dock').waitFor();
   const cta=page.getByRole('button',{name:'Start researching',exact:false}).first();
   await cta.waitFor();const hit=await cta.evaluate(el=>{const r=el.getBoundingClientRect();return [r.left+5,r.right-5].every(x=>el.contains(document.elementFromPoint(x,r.top+r.height/2)))});assert(hit,'Home primary CTA has covered tap area');
   await cta.click();await page.locator('#originalResearchPage[role=main]').waitFor();assert.equal(await page.evaluate(()=>document.activeElement.id),'originalResearchPage','focus should land on selected main');await page.locator('#ddHomeDock .nav-inner [data-tab=archivePage]').click();await page.locator('#archivePage[role=main]').waitFor();
   await page.waitForFunction(()=>typeof historicalRecords!=='undefined'&&historicalRecords.length>10000);
   const search=page.locator('#archiveSearch');assert((await search.boundingBox()).y<450,'Archive search must be above first-screen content');
   await search.fill('Rendlesham');await page.waitForFunction(()=>document.getElementById('archiveStatus').textContent.startsWith('1 of '));
   assert.match(page.url(),/archive_q=Rendlesham/);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof historicalRecords!=='undefined'&&historicalRecords.length>10000);
   assert.equal(await page.locator('#archiveSearch').inputValue(),'Rendlesham');assert.match(await page.locator('#archiveStatus').innerText(),/^1 of /);
   await page.locator('#ddArchiveClear').click();assert.equal(await page.locator('#archiveSearch').inputValue(),'');
   await page.goto(BASE+'/news',{waitUntil:'domcontentloaded'});if(await page.locator('#ddNewsFilterToggle').isVisible()&&await page.locator('#ddNewsFilterToggle').getAttribute('aria-expanded')==='false')await page.locator('#ddNewsFilterToggle').click();await page.locator('#newsSearch').fill('unlikely-match-xyz123');await page.getByText('No stories match your active search and filters.',{exact:false}).waitFor();await page.locator('#ddNewsClearFilters').click();assert.equal(await page.locator('#newsSearch').inputValue(),'');assert(!page.url().includes('news_q='));
   assert.equal(await page.evaluate(()=>ddNewsEditorialEligible({headline:'Unidentified Murder review – playful sendup of alien abduction | Movies',source:'The Guardian',url:'https://www.theguardian.com/test'})),false);
   assert.equal(await page.evaluate(()=>ddNewsEditorialEligible({headline:'Trump says review of UFO files found interesting documents',source:'Reuters',url:'https://www.reuters.com/test'})),true);
   await page.goto(BASE+'/?dd_tab=mapPage',{waitUntil:'domcontentloaded'});await page.locator('#mapItems .dd-map-result').first().waitFor();assert(await page.locator('#mapItems').isVisible());
   await page.locator('#mapCountry').selectOption('Northern Ireland');await page.waitForFunction(()=>document.querySelector('#mapSelectionStatus').textContent.includes('8 matching'));
   assert.equal(await page.locator('#mapItems .dd-map-result').count(),8);assert.match(page.url(),/map_country=Northern\+Ireland|map_country=Northern%20Ireland/);
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#mapSelectionStatus').textContent.includes('8 matching'));
   const pins=page.locator('#map .leaflet-marker-icon[role=button]');if(await pins.count())assert(await pins.evaluateAll(nodes=>nodes.every(n=>n.getAttribute('aria-label')?.length>5)));
   await page.locator('#mapViewMode').selectOption('witness');await page.waitForFunction(()=>/unavailable|not enabled/i.test(document.getElementById('mapSelectionStatus').textContent));assert(!/0 cases/.test(await page.locator('#mapSelectionStatus').innerText()));
   await page.goto(BASE+'/?dd_tab=boards',{waitUntil:'domcontentloaded'});const bname=page.locator('#boardName');assert((await bname.boundingBox()).y<600,'Board creation reachable');await bname.fill('QA collection');await page.locator('#boardCreate button').click();await page.locator('#boardList [data-board-index]').first().waitFor();
   await bname.fill('qa COLLECTION');await page.locator('#boardCreate button').click();assert.match(await page.locator('#ddBoardCreateStatus').innerText(),/already exists/);assert.equal(await page.locator('#boardList [data-board-index]').count(),1);
   await page.goto(BASE+'/?dd_tab=archivePage&dd_archive_case=featured-rendlesham-1980',{waitUntil:'domcontentloaded'});const dlg=page.locator('#archiveCaseDialog');await dlg.waitFor();const group=dlg.locator('[data-evidence-section=timeline]');await group.locator('summary').click();await group.getByRole('button',{name:'Add to my timeline'}).first().click();
   await page.locator('#collectionPicker').getByRole('button',{name:/QA collection/}).click();await page.locator('#pickerTimelineOpenBoard').click();await page.locator('#boards[role=main]').waitFor();assert.match(await page.locator('#boardList [data-board-index="0"] .meta').first().innerText(),/1 events/);assert(await page.locator('#boardList [data-board-index="0"] details.connections').evaluate(n=>n.open));assert(!await dlg.isVisible());
   const original=await page.evaluate(()=>JSON.parse(JSON.stringify(investigationBoards[0].timeline[0])));
   await page.locator('[data-edit-timeline]').first().click();const editor=page.locator('#ddTimelineEditForm');await editor.locator('[name=date]').fill('1980-13');await editor.getByRole('button',{name:/save/i}).click();assert.match(await page.locator('#ddTimelineEditStatus').innerText(),/valid/);
   await editor.locator('[name=date]').fill('1980-12');await editor.locator('[name=title]').fill('Private QA annotation');await editor.locator('[name=note]').fill('Synthetic private note');await editor.getByRole('button',{name:/save/i}).click();
   const edited=await page.evaluate(()=>investigationBoards[0].timeline[0]);assert.equal(edited.datePrecision,'month');assert.equal(edited.title,'Private QA annotation');assert.equal(edited.note,'Synthetic private note');assert.deepEqual(edited.sources,original.sources);assert.equal(edited.archiveEventId,original.archiveEventId);assert.equal(edited.originalDate,original.originalDate);
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof investigationBoards!=='undefined'&&investigationBoards.length);assert.equal(await page.evaluate(()=>investigationBoards[0].timeline[0].title),'Private QA annotation');
   await page.goto(BASE+'/?dd_tab=witness',{waitUntil:'domcontentloaded'});await page.locator('#witnessForm').waitFor();await page.locator('#reportDate').fill('2026-10-01');await page.locator('#reportCity').fill('Test City');await page.locator('#reportCountry').fill('United Kingdom');await page.locator('#reportStory').fill('Synthetic QA observation for a private draft only.');await page.locator('#ddPrivateDraftSave').click();
   await page.locator('[data-draft-edit]').first().click();assert.equal(await page.locator('#reportCountry').inputValue(),'United Kingdom');assert.equal(await page.locator('#witnessPublicConsent').isChecked(),false);await page.locator('#reportStory').fill('Edited synthetic QA observation for a private draft only.');await page.locator('#ddPrivateDraftSave').click();assert.equal(await page.locator('[data-draft-edit]').count(),1);
   await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-draft-edit]').first().click();assert.match(await page.locator('#reportStory').inputValue(),/^Edited synthetic/);await page.locator('#reportStory').fill('Uncommitted synthetic draft change, not persisted.');await page.locator('#ddDraftCancel').click();await page.locator('[data-draft-edit]').first().click();assert.match(await page.locator('#reportStory').inputValue(),/^Edited synthetic/);
   page.once('dialog',d=>d.accept());const dl=page.waitForEvent('download');await page.locator('[data-draft-export]').first().click();const download=await dl;const payload=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(payload.draft.country,'United Kingdom');assert.match(payload.draft.story,/^Edited synthetic/);assert(!('publicConsent' in payload.draft));await page.locator('#ddDraftCancel').click();
   await page.goto(BASE+'/?dd_tab=mapPage',{waitUntil:'domcontentloaded'});await page.locator('#mapJumpNI').click();assert.match(page.url(),/map_region=ni/);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.getElementById('mapJumpNI').getAttribute('aria-pressed')==='true');await page.locator('#mapJumpWorld').click();assert(!page.url().includes('map_region='));
   // Customised tab remains consistent in hosted Hypothesis Lab, retaining no live account.
   await page.evaluate(()=>localStorage.setItem('dd-web-dock-order-v1',JSON.stringify(['homePage','boards','archivePage','originalResearchPage','peopleDirectory','researchStudio'])));
   await page.goto(BASE+'/research/r3-lab/',{waitUntil:'domcontentloaded'});const nav=page.locator('#ddWebSecondaryNav.dd-site-dock');await nav.waitFor();assert.equal(await nav.locator('.nav-inner > .tab').count(),7);assert.equal(await nav.locator('.nav-inner > .tab').nth(1).getAttribute('data-tab'),'boards');assert((await nav.boundingBox()).height<80);
   assert.deepEqual(errors,[],'uncaught page errors');
   console.log('PASS '+width+'px: geometry, CTA/focus, Archive filters/reload, News reset/filter, Map readable list/labels/reload/unavailable, new duplicate Board protection/timeline edit and source preservation, draft edit/cancel/download, map region reload, R3 custom dock');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
