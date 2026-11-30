const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const stage=path.resolve(process.argv[2]||path.join(__dirname,'..','.release-staging','public-site'));const check=true;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const [width,height] of [[393,740],[393,640],[320,568],[852,393],[1366,850]]){
   const ctx=await b.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600,serviceWorkers:'block'});
   await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname!=='127.0.0.1'||r.request().method()!=='GET')return r.abort();let f=path.resolve(stage,'.'+u.pathname);if(!f.startsWith(stage+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});await r.fulfill({path:f,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png'})[path.extname(f)]||'application/octet-stream'});});
   const p=await ctx.newPage();await p.goto('http://127.0.0.1:4173/research/guest-preview.html',{waitUntil:'load'});await p.locator('.dd-site-dock').waitFor();await p.locator('.demo-preview img').evaluate(el=>el.decode());await p.waitForTimeout(100);
   const measure=()=>p.evaluate(()=>{const dock=document.querySelector('.dd-site-dock'),track=document.querySelector('.dd-site-dock-track'),img=document.querySelector('.demo-preview img'),panel=document.querySelector('#editor-panel');const dr=dock.getBoundingClientRect(),ir=img.getBoundingClientRect(),pr=panel.getBoundingClientRect();return {viewport:[innerWidth,innerHeight],dockHeight:Math.round(dr.height),dockTop:Math.round(dr.top),trackRows:new Set([...track.children].map(x=>Math.round(x.getBoundingClientRect().top))).size,dockScrollable:track.scrollWidth>track.clientWidth,imageTop:Math.round(ir.top),imageHeight:Math.round(ir.height),imageVisible:Math.max(0,Math.round(Math.min(ir.bottom,dr.top,innerHeight,pr.bottom)-Math.max(0,ir.top,pr.top))),pageScroll:document.documentElement.scrollHeight-innerHeight,panelHeight:Math.round(pr.height),overflow:getComputedStyle(panel).overflowY,horizontalOverflow:document.documentElement.scrollWidth-innerWidth,tabs:track.children.length};});
   const m=await measure();console.log(JSON.stringify(m));
   if(check){
    assert.equal(m.trackRows,1,'dock must be one row');assert(m.dockHeight<110,'dock must remain compact');assert.equal(m.horizontalOverflow,0);assert.equal(m.overflow,'visible','guest preview should scroll as a normal page');assert(m.imageVisible>=Math.min(m.imageHeight,100),'at least 100px of the actual screenshot must be unobscured initially');assert.equal(m.tabs,6,'five primary destinations and More');assert.equal(m.dockScrollable,false,'guest primary dock fits without horizontal scrolling');await p.getByRole('button',{name:'More',exact:true}).click();assert(await p.locator('#ddGuestMore').isVisible());for(const id of ['mapPage','clips','livePage','boards','witness','discussionsPage','watchRead','chatPage','profilePage','hub'])assert(await p.locator('#ddGuestMore [data-dd-tab='+id+']').isVisible(),id+' accessible in More');await p.getByRole('button',{name:'Close',exact:true}).click();
    await p.locator('.dd-site-dock-toggle').click();assert(await p.locator('.dd-site-dock.is-hidden').count());await p.locator('.dd-site-dock-toggle').click();assert.equal((await measure()).trackRows,1);
    await p.locator('[data-layout=library-only]').click();assert(await p.locator('#library').isVisible());assert(!(await p.locator('#editor-panel').isVisible()));await p.locator('[data-layout=both]').click();assert(await p.locator('#library').isVisible());assert(await p.locator('#editor-panel').isVisible());await p.locator('[data-layout=editor-only]').click();
    await p.locator('[data-section="1"]').click();assert.match(await p.locator('#sample').textContent(),/Evidence/);
    await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));const foot=await p.locator('body>footer').boundingBox();const d=await p.locator('.dd-site-dock').boundingBox();assert(foot.y+foot.height<=d.y+2,'footer accessible above dock');
   }
   if(width===393&&height===740){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:check?'/tmp/wne-guest-fixed.png':'/tmp/wne-guest-before.png'});}
   await ctx.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
