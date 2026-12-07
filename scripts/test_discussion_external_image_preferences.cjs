'use strict';
// Offline real-browser QA: all image responses are synthetic, no third-party requests.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const {buildFixture}=require('./social_design_fixture.cjs');
const base='http://127.0.0.1:4173',host='https://member-images.example';
const html=buildFixture().replace("name==='dd_discussions_global_feed'","name==='dd_discussions_global_feed_v3'").replace("img-src 'self' data:","img-src 'self' data: "+host)
 .replace('<script defer src="/assets/profile-private-chat.js">',`<script>__SocialQA.globalPosts.forEach((post,i)=>{post.image_url=['https://member-images.example/ok.png','https://member-images.example/broken.png','http://member-images.example/unsafe.png'][i]||null})</script><script defer src="/assets/profile-private-chat.js">`);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},serviceWorkers:'block'});
  const requests=[];
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===host){
    requests.push({url:u.pathname,referer:route.request().headers().referer});
    if(u.pathname==='/ok.png')return route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK5sAAAAASUVORK5CYII=','base64')});
    return route.fulfill({status:404,body:'not an image'});
   }
   if(u.origin!==base)return route.abort();
   if(u.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:html});
   if(!/^\/assets\/[a-zA-Z0-9._/-]+$/.test(u.pathname))return route.abort();
   const file=path.resolve('.'+u.pathname);
   if(!file.startsWith(path.resolve('assets')+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
   return route.fulfill({path:file});
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/fixture?view=discussionsPage');
  const frames=page.locator('#ddForumGlobalFeed .dd-forum-image-wrap');
  const valid=page.locator('#ddForumGlobalFeed .dd-forum-post-card').filter({hasText:'What should we check first when reviewing an unfamiliar sighting?'}).locator('.dd-forum-image-wrap');
  await valid.locator('img').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>localStorage.getItem('dd-forum-external-images-v1')),null,'Fresh visitors get auto previews without a preference');
  assert.equal(await valid.locator('img').getAttribute('loading'),'lazy','Auto previews lazy-load');
  assert.equal(await valid.locator('img').getAttribute('referrerpolicy'),'no-referrer','No referrer on auto previews');
  assert.equal(await frames.filter({hasText:'Image link unavailable'}).count(),1,'Unsafe HTTP image rejected');
  const broken=frames.filter({has:page.locator('img[src$="/broken.png"]')});
  if(await broken.count())await broken.scrollIntoViewIfNeeded();
  await frames.filter({hasText:'Image preview unavailable'}).waitFor();
  await page.getByText('External images: automatic',{exact:true}).click();
  await page.getByRole('button',{name:'Turn off automatic external images'}).click();
  assert.equal(await frames.locator('img').count(),0,'Opt-out removes currently displayed images');
  assert.equal(await page.evaluate(()=>localStorage.getItem('dd-forum-external-images-v1')),'deny');
  const before=requests.length;
  await page.reload();
  await valid.getByRole('button',{name:'Load external image',exact:true}).waitFor();
  assert.equal(await frames.locator('img').count(),0,'Opt-out persists after reload');
  assert.equal(requests.length,before,'No further external requests when opted out');
  await valid.getByRole('button',{name:'Load external image',exact:true}).click();
  await valid.locator('img').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('dd-forum-external-images-v1')),'deny','One-time load keeps privacy preference');
  await valid.getByRole('button',{name:'Hide external image'}).click();
  await valid.getByRole('button',{name:'Always show on this device'}).click();
  await page.waitForFunction(()=>localStorage.getItem('dd-forum-external-images-v1')==='allow');
  assert.equal(await valid.locator('img').count(),1,'Re-enabling loads images immediately');
  await page.reload();
  await valid.locator('img').waitFor({state:'attached'});
  assert.equal(await valid.locator('img').getAttribute('loading'),'lazy','Re-enabling persists across reload');
  assert.equal(await frames.filter({hasText:'Image link unavailable'}).count(),1,'Unsafe URL remains rejected after opt-in');
  assert(requests.length>0,'Synthetic images actually requested');
  assert(requests.every(r=>!r.referer),'No referrer in any external image request');
  assert.deepEqual(errors,[]);
  console.log('PASS: automatic by default, persistent opt-out, manual load, re-enable, lazy loading, no referrer, invalid URL, fallback');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
