'use strict';
// Loopback only. The browser exercises the shipped UI, never real accounts.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright-core');
const {open}=require('./fixtures/wne-research-qa2.cjs');
const BASE='http://127.0.0.1:4173';
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
for(const width of [320,393,1280]){
 const ctx=await browser.newContext({viewport:{width,height:800},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block',reducedMotion:'reduce'});
 await ctx.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
 const p=await ctx.newPage();p.setDefaultTimeout(18000);
 await p.goto(BASE+'/?dd_tab=archivePage&archive_q=Rendlesham',{waitUntil:'domcontentloaded'});
 const opener=p.locator('[data-open-archive="featured-rendlesham-1980"]');
 await opener.waitFor();await opener.press('Enter');
 const dialog=p.locator('#archiveCaseDialog');await dialog.waitFor();
 await dialog.locator('[data-case-jump=source]').click();
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await p.waitForFunction(()=>document.activeElement?.dataset.openArchive==='featured-rendlesham-1980');
 assert.equal(await p.locator('#archiveSearch').inputValue(),'Rendlesham');
 await p.goto(BASE+'/search?q=Unexplained%20Lights%20memorandum&type=Documents',{waitUntil:'domcontentloaded'});
 const doc=p.locator('#ddSearchList a[href*="dd_archive_source"]').filter({hasText:/Unexplained Lights memorandum/i}).first();
 await doc.waitFor();const href=await doc.getAttribute('href');
 const source=new URL(href,BASE).searchParams.get('dd_archive_source');assert(source);assert.match(await doc.locator('xpath=ancestor::li').innerText(),/Official \/ archival/);
 await doc.click();await dialog.waitFor();
 await p.waitForFunction(s=>{const el=document.getElementById('dd-case-source-'+s);return el?.closest('details').open&&document.activeElement===el.querySelector('h4')},source);
 const parent=dialog.locator('#ddWhoArchiveReturnWrap');assert(!await parent.isVisible());
 await p.goBack(); // Back may close internal modal before leaving page.
 await p.goto(BASE+'/search?q=UFO',{waitUntil:'domcontentloaded'});
 await p.locator('#ddSearchPageJump a').waitFor();await p.locator('#ddSearchPageJump a').press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'ddSearchPager');
 await p.locator('#ddSearchNext').press('Enter');assert.equal(new URL(p.url()).searchParams.get('page'),'2');
 await p.goto(BASE+'/news',{waitUntil:'domcontentloaded'});
 await p.locator('#newsGrid article[data-news-id]').first().waitFor();
 const ad=p.locator('#dd-placement-NEWS-A');await ad.waitFor();
 assert(await p.evaluate(()=>{const first=document.querySelector('#newsGrid article[data-news-id]');return first.nextElementSibling?.id==='dd-placement-NEWS-A'}));
 assert(!/NEWS-A/.test(await ad.getAttribute('aria-label')));
 const vote=p.locator('#newsGrid [data-news-vote]').first();await vote.waitFor();
 await p.waitForFunction(()=>document.querySelector('#newsGrid [data-news-vote]')?.title?.includes('unavailable')||document.querySelector('#newsGrid [data-news-vote]')?.title?.includes('not enabled'));
 assert(await vote.isDisabled());assert(await vote.getAttribute('aria-describedby'));
 await p.goto(BASE+'/people/charles-halt',{waitUntil:'domcontentloaded'});
 const copy=p.locator('[data-profile-copy][data-citation-detail*="DEFE 24/1512"]').first();await copy.waitFor();
 assert.match(await copy.getAttribute('data-citation-detail'),/Unexplained Lights.*1981-01-13.*DEFE 24\/1512.*DEFE 24\/1948\/1/);
 await p.goto(BASE+'/research-edition',{waitUntil:'domcontentloaded'});await p.keyboard.press('Tab');assert.match(await p.evaluate(()=>document.activeElement.textContent),/Skip to Research Edition/);
 console.log('PASS',width,'case focus restoration, document source focus, pagination jump, news first-story before sponsor, honest unavailable vote');
 await ctx.close();
}
}finally{await browser.close()}
for(const width of [393,1280]){
 const q=await open({width,height:width===393?640:850,title:'Private research QA',sections:[{id:'ch1',title:'One',html:'<p>Observation <a href="https://example.org/a" data-wne-citation="1" title="Source A">[1]</a>.</p>'},{id:'ch2',title:'Two',html:'<p><a href="https://example.org/b" data-wne-citation="2" title="Source B">[2]</a>.</p>'}]});
 try{
 const {child,f,ctx}=q;
 const sources=[{url:'https://example.org/a',title:'Source A',date:'1981-01-13',publisher:'Archive A',locator:'p. 6'},{url:'https://example.org/b',title:'Source B',publisher:'example.org'},{url:'https://example.org/unused',title:'Private collection extra',publisher:'Archive B'}];
 await child.evaluate(s=>localStorage.setItem('wne_research_references_v1',JSON.stringify(s)),sources);
 await f.locator('[data-ribbon="citations"]').click();await f.getByRole('button',{name:'Export references',exact:true}).click();
 const d=f.getByRole('dialog',{name:'Export references'});await d.waitFor();
 for(const [fmt,ext,pattern] of [['apa','txt',/1981, January 13/],['bibtex','bib',/@misc\{wne1,/],['ris','ris',/TY  - ELEC/]]){
  await d.locator('[name=format]').selectOption(fmt);
  const dl=ctx.waitForEvent('download');await d.getByRole('button',{name:'Download references'}).click();const file=await dl;
  assert.equal(file.suggestedFilename(),'WNE-references.'+ext);
  const text=fs.readFileSync(await file.path(),'utf8');
  assert.match(text,pattern);assert.match(text,/Source A/);assert.match(text,/Source B/);assert(!text.includes('Private collection extra'));assert(!text.includes(q.DOC));
 }
 await d.locator('[name=scope]').selectOption('collection');
 const dl=ctx.waitForEvent('download');await d.getByRole('button',{name:'Download references'}).click();
 assert.match(fs.readFileSync(await (await dl).path(),'utf8'),/Private collection extra/);
 await d.getByRole('button',{name:'Close',exact:true}).click();
 assert.equal(await q.editor.locator('a[data-wne-citation]').first().innerText(),'[1]');
 console.log('PASS',width,'actual APA-style, BibTeX, RIS downloads; document scope vs collection, no document modification');
 }finally{await q.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1});
