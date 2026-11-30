'use strict';
// Exact production bundle served from local files; every remote/non-GET request blocked.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright-core');
const stage=path.resolve(__dirname,'../.release-staging/public-site'),base='https://uapdisclosuredesk.com';
const rows=Array.from({length:77},(_,i)=>({id:'house-qa-'+i,headline:'Pentagon fictional QA story '+i,source:'QA fixture',url:'https://fixture.invalid/case/'+i,date:new Date(Date.UTC(2026,10,29,12)-i*3600000).toISOString(),category:'UAP',country:'United Kingdom',sourceType:'official'}));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const width of [320,393,1280]){
 const ctx=await browser.newContext({viewport:{width,height:840},isMobile:width<=393,hasTouch:width<=393,reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']});
 await ctx.addInitScript(()=>{try{localStorage.setItem('dd-welcome-tour-choice-v2','dismissed')}catch{}});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname==='raw.githubusercontent.com'&&u.pathname.endsWith('/data/news-alerts.json'))return route.fulfill({json:rows,headers:{'access-control-allow-origin':'*'}});if(u.origin!==base||route.request().method()!=='GET')return route.abort();let f=path.resolve(stage,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(u.pathname!=='/'&&!path.extname(f)&&!fs.existsSync(f))f+='.html';if(!f.startsWith(stage+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});return route.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'});});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/?dd_tab=discover',{waitUntil:'load'});await p.waitForFunction(()=>document.getElementById('feedStatus').textContent.includes('77 sourced stories'),null,{timeout:25000});
 const A=p.locator('#dd-placement-NEWS-A'),B=p.locator('#dd-placement-NEWS-B'),C=p.locator('#dd-placement-NEWS-C');
 await A.waitFor();await B.waitFor();await C.waitFor();await p.locator('#dd-placement-HEADER-P').waitFor();assert(await p.locator('#dd-placement-HEADER-P').getByRole('link',{name:'Boyd Digital Studios, house promotion'}).isVisible());
 assert(await p.evaluate(()=>{const rows=['#ddSiteHome','#ddHeaderSponsor','.dd-header-support','#ddProfileShortcut'].map(sel=>document.querySelector(sel).getBoundingClientRect());return Math.max(...rows.map(r=>r.top))<Math.min(...rows.map(r=>r.bottom))}), 'brand, Sponsor, Ko-fi and Profile on first row');
 assert.equal(await p.locator('#discover .dd-house-ad').count(),3);
 assert.equal(await A.evaluate(n=>n.previousElementSibling.classList.contains('dd-investigator-start')),true);
 assert.equal(await B.evaluate(n=>n.previousElementSibling.id),'ddLatestNewsPager');
 assert.equal(await C.evaluate(n=>Array.from(n.parentNode.children).filter(x=>x.matches('article[data-news-id]')&&x.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING).length),6);
 for(const n of [A,B,C]){assert(await n.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}));assert(await n.getByRole('link',{name:/Enquire NEWS-/}).getAttribute('href').then(h=>h.includes('support@uapdisclosuredesk.com')&&h.includes('NEWS-')))}
 assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'bds');
 assert.equal(await A.getByRole('button',{name:'Play',exact:true}).count(),1,'reduced motion defaults paused');
 await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'desk');await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'sponsor');
 await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'bds');
 if(width===393){await p.locator('header.top').screenshot({path:'/tmp/dd-house-masthead.png'});await A.scrollIntoViewIfNeeded();await A.screenshot({path:'/tmp/dd-house-bds.png'});await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();await A.screenshot({path:'/tmp/dd-house-desk.png'});await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();await A.screenshot({path:'/tmp/dd-house-sponsor.png'});}
 await p.locator('#ddLatestNewsPagerTop [data-page-next]').click();await p.waitForFunction(()=>new URL(location.href).searchParams.get('page')==='2');await C.waitFor();assert.equal(await p.locator('#discover .dd-house-ad').count(),3,'pagination does not duplicate banners');
 await p.addStyleTag({content:'input[type=search], select {font-family:Arial!important}'});
 await p.locator('#newsSearch').fill('nonexistent fictional text xyz');await p.waitForFunction(()=>!document.querySelector('#dd-placement-NEWS-C'));assert.equal(await p.locator('#discover .dd-house-ad').count(),2,'no mid-feed banner in empty results');await p.locator('#newsSearch').fill('');
 await p.locator('#ddHeaderSponsor').click();await p.locator('#sponsor-us').waitFor();assert.equal(await p.locator('#sponsor-us .dd-sponsor-price').count(),4);assert.match(await p.locator('#sponsor-us').innerText(),/£99 \/ 30 days.*£25 \/ 30 days.*£49 \/ 30 days/s);
 await p.locator('[data-dd-copy-sponsor-email]').click();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'support@uapdisclosuredesk.com');
 if(width===393)await p.locator('#sponsor-us').screenshot({path:'/tmp/dd-house-guide.png'});
 await p.locator('#sponsor-us a[href*="dd_placement=NEWS-C"]').click();await C.waitFor();await p.waitForFunction(()=>window.__ddPlacementScrolled);assert.equal(new URL(p.url()).searchParams.get('dd_placement'),'NEWS-C');assert.equal(await C.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),true);
 await p.evaluate(()=>ddUserNavigateTo('archivePage'));await p.locator('#archivePage').waitFor();assert.equal(await p.locator('.dd-house-ad:visible,#dd-placement-HEADER-P:visible').count(),0);
 await p.evaluate(()=>ddUserNavigateTo('profilePage'));await p.locator('#profilePage').waitFor();assert.equal(await p.locator('.dd-house-ad:visible,#dd-placement-HEADER-P:visible').count(),0);
 await p.evaluate(()=>ddUserNavigateTo('hub'));await p.locator('#hub').waitFor();assert.equal(await p.locator('.dd-house-ad:visible,#dd-placement-HEADER-P:visible').count(),0);
 for(const tab of ['researchStudio','boards','witness','chatPage']){await p.evaluate(t=>ddUserNavigateTo(t),tab);await p.locator('#'+tab).waitFor();assert.equal(await p.locator('.dd-house-ad:visible,#dd-placement-HEADER-P:visible').count(),0,tab);}
 for(const [tab,slot] of [['mapPage','MAP-A'],['clips','VIDEO-A'],['livePage','LIVE-A'],['watchRead','MEDIA-A'],['originalResearchPage','RESEARCH-A'],['discussionsPage','COMMUNITY-A'],['communityResearchPage','COMMUNITY-RESEARCH-A']]){
 await p.evaluate(tab=>ddUserNavigateTo(tab),tab);await p.locator('#'+tab).waitFor({timeout:10000});await p.locator('#dd-placement-'+slot).waitFor({timeout:10000});assert.equal(await p.locator('.dd-house-ad:visible').count(),1,tab);assert(await p.locator('#dd-placement-HEADER-P').isVisible(),tab); }
 await p.evaluate(()=>ddUserNavigateTo('originalResearchPage'));await p.locator('[data-dd-research-panel="ddResearchFoia"]').click();const citation=p.locator('#ddResearchFoia [data-copy-foia-citation="27-F-0917"]');await citation.click();assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/27-F-0917.*decision-extract\.pdf/s);
 await p.goto(base+'/research/guest-preview.html');assert.equal(await p.locator('.dd-house-ad').count(),0);
 await p.goto(base+'/who-is-who.html?dd_placement=PEOPLE-A');await p.locator('#dd-placement-PEOPLE-A').waitFor();await p.goto(base+'/who-is-who.html?person=david-grusch');assert.equal(await p.locator('.dd-house-ad').count(),0,'individual biographical profiles ad-free');
 if(width===1280){
 await p.emulateMedia({reducedMotion:'no-preference'});
 await p.goto(base+'/?dd_tab=discover',{waitUntil:'load'});await p.locator('#dd-placement-NEWS-A').waitFor();await p.locator('#dd-placement-NEWS-A').scrollIntoViewIfNeeded();await p.mouse.move(0,0);await p.evaluate(()=>document.activeElement?.blur());
 const creative=await p.locator('#dd-placement-NEWS-A .dd-house-art').getAttribute('data-creative');
 await p.waitForFunction(v=>document.querySelector('#dd-placement-NEWS-A .dd-house-art')?.dataset.creative!==v,creative,{timeout:26000});
 console.log('PASS automatic visible house banner rotation (20 seconds, normal motion)');
 const priority=await p.evaluate(()=>{document.getElementById('clipDiscoveryMode').value='recommended';return orderDiscovery([{id:'unverified',evidenceStatus:'unverified',publishedAt:new Date().toISOString()},{id:'traceable',evidenceStatus:'traceable'},{id:'official',evidenceStatus:'official'}]).map(c=>c.id)});
 assert.deepEqual(priority,['official','traceable','unverified']);console.log('PASS evidence-first default video sorting');
 }
 console.log('PASS '+width+'px: real placement anchors and codes, house artwork cycling, reduced motion, copy email/FOIA, pagination/filter, no ads on Archive/Profile/Help/W.NE or individual profiles, public opt-in areas');
 assert(!errors.length,'Page errors: '+errors.join('; '));await ctx.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
