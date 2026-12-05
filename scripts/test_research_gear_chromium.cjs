'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright-core'),base='http://127.0.0.1:4173';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(['/usr/bin/google-chrome','/usr/bin/chromium'].find(x=>fs.existsSync(x))),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [320,393,1280]){
   const ctx=await browser.newContext({viewport:{width,height:width===320?568:width===393?852:900},reducedMotion:'reduce',serviceWorkers:'block'});
   await ctx.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
   await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin===base)return route.continue();
    if(u.hostname==='unpkg.com'&&u.pathname==='/leaflet@1.9.4/dist/leaflet.js'&&fs.existsSync('node_modules/leaflet/dist/leaflet.js'))return route.fulfill({path:'node_modules/leaflet/dist/leaflet.js',contentType:'application/javascript'});
    return route.abort('blockedbyclient');
   });
   const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(base+'/',{waitUntil:'domcontentloaded'});
   const link=p.locator('a[data-home-icon="researchGear"]');
   await link.waitFor({state:'visible'});
   await link.click();await p.waitForURL('**/research-gear');
   await p.locator('h1').waitFor();
   assert.equal(await p.locator('h1').innerText(),'Research Gear');
   assert.equal(await p.locator('.gear-card').count(),12);
   assert.equal(await p.locator('.gear-tier').count(),3);
   assert.equal(await p.locator('.gear-example').count(),12);
   assert.equal(await p.locator('.gear-store-link').count(),24);
   assert.equal(await p.locator('.gear-video-link').count(),12);
   assert.equal(await p.locator('.gear-product-photo').count(),2);
   const storeLayout=await p.locator('.gear-store-link').evaluateAll(nodes=>nodes.map(n=>({height:n.getBoundingClientRect().height,width:n.getBoundingClientRect().width,scroll:n.scrollWidth,target:n.target,rel:n.rel,protocol:new URL(n.href).protocol})));
   assert.ok(storeLayout.every(x=>x.height>=44&&x.scroll<=x.width+2&&x.target==='_blank'&&x.rel.includes('noopener')&&x.protocol==='https:'),'Store link touch targets and safe new-tab attributes');
   const videos=await p.locator('.gear-video-link').evaluateAll(nodes=>nodes.map(n=>({href:n.href,src:n.querySelector('img').src,loading:n.querySelector('img').loading})));
   assert.ok(videos.every(v=>v.href.includes('youtube.com/watch?v=')&&v.src.includes('i.ytimg.com/vi/')&&v.loading==='lazy'));
   const safeMedia=await p.locator('.gear-example img').evaluateAll(nodes=>nodes.every(n=>n.referrerPolicy==='no-referrer'&&n.loading==='lazy'));
   assert.ok(safeMedia);
   assert.equal(await p.locator('.gear-hero .gear-note').innerText().then(s=>s.includes('No affiliate links are active at present')),true);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow on '+width);
   for(const tier of ['low','medium','high']){
    assert.equal(await p.locator('#budget-'+tier+' .gear-card').count(),4);
    await p.locator('.gear-tiers a[href="#budget-'+tier+'"]').click();
    assert.equal(new URL(p.url()).hash,'#budget-'+tier);
   }
   const community=p.locator('.gear-hero a[href*="dd_equipment=1"]');
   assert.ok(await community.isVisible());
   assert.ok((await community.getAttribute('href')).includes('dd_tab=discussionsPage'));
   await community.click();await p.waitForURL(/dd_equipment=1/);
   await p.goto(base+'/',{waitUntil:'domcontentloaded'});
   await p.locator('#ddHomeDock .dd-dock-more').click();
   await p.locator('#ddDockMore [data-tab="researchGear"]').click();
   await p.waitForURL('**/research-gear');
   assert.deepEqual(errors.filter(e=>/ReferenceError|SyntaxError|Cannot access|TypeError/.test(e)),[]);
   console.log('PASS Research Gear',width,'px: home, dock, budget sections, discussion link, no overflow');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
