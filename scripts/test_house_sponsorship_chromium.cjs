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
 const headerBounds=await p.locator('header.top').evaluate(h=>({height:h.getBoundingClientRect().height,padding:parseFloat(getComputedStyle(h).paddingTop)}));
 assert(headerBounds.padding<=10,'unnecessary header top gap: '+JSON.stringify(headerBounds));
 if(width<=393)assert(headerBounds.height<=94,'oversized mobile header: '+JSON.stringify(headerBounds));
 assert.equal(await p.locator('#discover .dd-house-ad').count(),3);
 assert.equal(await A.evaluate(n=>n.previousElementSibling.classList.contains('head')),true);
 assert.equal(await B.evaluate(n=>n.previousElementSibling.id),'ddLatestNewsPager');
 assert.equal(await C.evaluate(n=>Array.from(n.parentNode.children).filter(x=>x.matches('article[data-news-id]')&&x.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING).length),6);
 for(const n of [A,B,C]){assert(await n.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}));assert(await n.getByRole('link',{name:/Enquire NEWS-/}).getAttribute('href').then(h=>h.includes('support@uapdisclosuredesk.com')&&h.includes('NEWS-')))}
 assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'bds');
 assert.equal(await A.locator('.dd-house-ad-tools button').count(),2,'only minimal manual arrows');
 const creatives=[
  ['bds','house-bds-solutions.webp','https://boyddigitalstudios.com/','Explore BDS'],
  ['desk','house-dd-evidence.webp','/first-investigation.html','Start investigating'],
  ['sponsor','house-sponsor-your-business.webp','/?dd_tab=originalResearchPage&dd_sponsor=1','Explore sponsorship'],
  ['bds-business','house-bds-business.webp','https://boyddigitalstudios.com/','Discover BDS'],
  ['desk-research','house-dd-investigation.webp','/?dd_tab=originalResearchPage','Explore UAPDisclosureDesk']
 ];
 await A.scrollIntoViewIfNeeded();
 for(const [id,file,href,cta] of creatives){
  assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),id);
  const link=A.locator('.dd-house-art'),img=link.locator('img');
  await p.waitForFunction(({file})=>{const n=document.querySelector('#dd-placement-NEWS-A img');return n?.getAttribute('src')?.endsWith(file)&&n.complete&&n.naturalWidth===1440&&n.naturalHeight===480},{file});
  assert.equal(await link.getAttribute('href'),href);
  assert((await link.getAttribute('aria-label')).includes(cta));
  assert.equal(await link.getAttribute('target'),id.startsWith('bds')?'_blank':'_self');
  assert.equal(await img.getAttribute('src'),'/assets/'+file);
  assert(await img.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&Math.abs(r.width/r.height-3)<.04}));
  assert.equal(await link.locator('.dd-house-caption').isVisible(),width<=520);
  if(width===393)await A.screenshot({path:'/tmp/dd-graphic-'+id+'.png'});
  await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();
 }
 assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'bds');
 // Reverse rotation wraps; tiny arrow glyphs are over the image with usable hit targets.
 await A.getByRole('button',{name:'Previous house promotion for NEWS-A'}).click();
 assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'desk-research');
 await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();
 assert.equal(await A.locator('.dd-house-art').getAttribute('data-creative'),'bds');
 assert(await A.evaluate(n=>{const art=n.querySelector('.dd-house-banner').getBoundingClientRect(),btns=[...n.querySelectorAll('.dd-house-ad-tools button')].map(e=>e.getBoundingClientRect()),glyphs=[...n.querySelectorAll('.dd-house-ad-tools button span')].map(e=>e.getBoundingClientRect());return btns.length===2&&btns.every(r=>r.top>=art.top-1&&r.bottom<=art.bottom+1&&r.width>=44&&r.height>=44)&&glyphs.every(r=>r.width<=20&&r.height<=28)&&btns[0].left<=art.left&&btns[1].right>=art.right&&Math.abs((btns[0].top+btns[0].bottom)/2-(art.top+art.bottom)/2)<2}));
 assert(await A.evaluate(n=>{const r=n.querySelector('.dd-house-banner').getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2,hit=document.elementFromPoint(x,y);return !!hit?.closest('.dd-house-art')}),'artwork center remains a live link');
 // Deliberate failed image: accessible real text, then normal graphic returns.
 await A.locator('img').evaluate(e=>e.dispatchEvent(new Event('error')));
 assert(await A.locator('.dd-house-caption').isVisible());
 assert.equal(await A.locator('img').isVisible(),false);
 await A.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();
 await p.waitForFunction(()=>!document.querySelector('#dd-placement-NEWS-A .dd-house-art').dataset.imageFailed);
 assert(await A.locator('img').isVisible());
 if(width===393)await p.locator('header.top').screenshot({path:'/tmp/dd-graphic-masthead.png'});
 if(await p.locator('#ddNewsFilterToggle').isVisible()&&await p.locator('#ddNewsFilterToggle').getAttribute('aria-expanded')==='false')await p.locator('#ddNewsFilterToggle').click();await p.locator('#ddLatestNewsPagerTop [data-page-next]').click();await p.waitForFunction(()=>new URL(location.href).searchParams.get('page')==='2');await C.waitFor();assert.equal(await p.locator('#discover .dd-house-ad').count(),3,'pagination does not duplicate banners');
 await p.addStyleTag({content:'input[type=search], select {font-family:Arial!important}'});
 if(await p.locator('#ddNewsFilterToggle').isVisible()&&await p.locator('#ddNewsFilterToggle').getAttribute('aria-expanded')==='false')await p.locator('#ddNewsFilterToggle').click();await p.locator('#newsSearch').fill('nonexistent fictional text xyz');await p.waitForFunction(()=>!document.querySelector('#dd-placement-NEWS-C'));assert.equal(await p.locator('#discover .dd-house-ad').count(),2,'no mid-feed banner in empty results');await p.locator('#newsSearch').fill('');
 await p.locator('#ddHeaderSponsor').click();await p.locator('#sponsor-us').waitFor();assert.equal(await p.locator('#sponsor-us .dd-sponsor-price').count(),4);assert.match(await p.locator('#sponsor-us').innerText(),/£99 \/ 30 days.*£25 \/ 30 days.*£49 \/ 30 days/s);
 await p.locator('[data-dd-copy-sponsor-email]').click();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'support@uapdisclosuredesk.com');
 if(width===393)await p.locator('#sponsor-us').screenshot({path:'/tmp/dd-house-guide.png'});
 await p.locator('#sponsor-us a[href*="dd_placement=NEWS-C"]').click();await C.waitFor();await p.waitForFunction(()=>window.__ddPlacementScrolled);assert.equal(new URL(p.url()).searchParams.get('dd_placement'),'NEWS-C');await p.waitForFunction(()=>{const r=document.getElementById('dd-placement-NEWS-C').getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1});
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
 const getCreative=()=>p.locator('#dd-placement-NEWS-A .dd-house-art').getAttribute('data-creative');
 let creative=await getCreative();
 await p.waitForFunction(v=>document.querySelector('#dd-placement-NEWS-A .dd-house-art')?.dataset.creative!==v,creative,{timeout:7000});
 creative=await getCreative();const started=Date.now();
 await p.waitForFunction(v=>document.querySelector('#dd-placement-NEWS-A .dd-house-art')?.dataset.creative!==v,creative,{timeout:6500});
 const elapsed=Date.now()-started;assert(elapsed>=3300&&elapsed<=5500,'4s rotation elapsed '+elapsed);
 const normalA=p.locator('#dd-placement-NEWS-A');
 // Mouse hover pauses until leaving the whole banner; keyboard focus also pauses.
 await normalA.hover();creative=await getCreative();await p.waitForTimeout(4300);assert.equal(await getCreative(),creative,'hover freeze');
 await p.mouse.move(0,0);await p.waitForFunction(v=>document.querySelector('#dd-placement-NEWS-A .dd-house-art')?.dataset.creative!==v,creative,{timeout:6500});
 await normalA.locator('.dd-house-art').focus();creative=await getCreative();await p.waitForTimeout(4300);assert.equal(await getCreative(),creative,'keyboard focus freeze');
 // Manual choice stops auto-rotation; no pause button needed on touch.
 await normalA.getByRole('button',{name:'Next house promotion for NEWS-A'}).click();await p.mouse.move(0,0);await p.evaluate(()=>document.activeElement?.blur());creative=await getCreative();await p.waitForTimeout(4300);assert.equal(await getCreative(),creative,'manual mode freeze');
 console.log('PASS automatic visible house banner rotation (4 seconds; measured '+elapsed+'ms), hover/focus/manual pause and five real creatives');
 const priority=await p.evaluate(()=>{document.getElementById('clipDiscoveryMode').value='recommended';return orderDiscovery([{id:'unverified',evidenceStatus:'unverified',publishedAt:new Date().toISOString()},{id:'traceable',evidenceStatus:'traceable'},{id:'official',evidenceStatus:'official'}]).map(c=>c.id)});
 assert.deepEqual(priority,['official','traceable','unverified']);console.log('PASS evidence-first default video sorting');
 }
 console.log('PASS '+width+'px: compact header '+Math.round(headerBounds.height)+'px (top padding '+headerBounds.padding+'px), real placement anchors and codes, house artwork cycling, reduced motion, copy email/FOIA, pagination/filter, no ads on Archive/Profile/Help/W.NE or individual profiles, public opt-in areas');
 assert(!errors.length,'Page errors: '+errors.join('; '));await ctx.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
