'use strict';
// Full Research Studio shell + real W.NE iframe against fictional, intercepted Auth.
// No hosted requests or publication writes; tests reach the review dialog only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright-core');
const BASE='http://127.0.0.1:4173',DOC='11111111-1111-4111-8111-111111111111',USER='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const doc={version:2,bookTitle:'Synthetic research',active:'qa-1',chapters:[{id:'qa-1',title:'Public section',html:'<p>Fictional evidence</p>'}],font:'Georgia',size:12};
const fakeSupabase=`(()=>{const user={id:${JSON.stringify(USER)},is_anonymous:false},session={user,access_token:'fixture-only'},doc=${JSON.stringify(doc)},row={id:${JSON.stringify(DOC)},title:doc.bookTitle,content:doc,revision:1,updated_at:'2026-11-29T01:00:00Z'};
window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user},error:null}),getSession:async()=>({data:{session},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:()=>({select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[row],error:null}),single:async()=>({data:row,error:null}),maybeSingle:async()=>({data:null,error:null})}),rpc:async()=>({data:[],error:null})})};})();`;
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const viewport of [{width:393,height:852},{width:393,height:640},{width:1280,height:800}]){
   const ctx=await browser.newContext({viewport,isMobile:viewport.width===393,hasTouch:viewport.width===393,serviceWorkers:'block'});let publicationWrites=0;
   await ctx.route('**/*',r=>{
    const req=r.request(),url=new URL(req.url());
    if(url.hostname==='cdn.jsdelivr.net'&&url.pathname.includes('/@supabase/'))return r.fulfill({contentType:'application/javascript',body:fakeSupabase});
    if(req.method()!=='GET'){if(url.pathname.includes('dd_cr2_submissions'))publicationWrites++;return r.abort();}
    if(url.origin!==BASE)return r.abort();
    if(url.pathname==='/assets/community-test-config.js')return r.fulfill({contentType:'application/javascript',body:`window.DD_COMMUNITY_TEST_CONFIG={url:location.origin,publishableKey:'fixture-only',environment:'test'};window.DD_COMMUNITY_FEATURES={researchPublishing:true,researchArticlePublishing:true,profileAvatars:false};`});
    const file=path.resolve('.'+url.pathname);
    if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.fulfill({status:404,body:''});
    return r.fulfill({path:file,contentType:types[path.extname(file)]||'application/octet-stream'});
   });
   const page=await ctx.newPage();
   page.on('dialog',d=>d.dismiss());
   await page.goto(BASE+'/research/research-workspace.html?id='+DOC,{waitUntil:'domcontentloaded'});
   await page.locator('.dd-site-dock:not(.is-hidden)').waitFor();
   const frame=page.frameLocator('#writer'),menu=frame.locator('#wne-file-menu'),file=frame.locator('#dd-word-ribbon-v1 [data-ribbon="file"]'),publish=frame.locator('#dd-community-article-publish');
   await file.waitFor();await publish.waitFor({state:'attached'});
   await file.click();await menu.waitFor({state:'visible'});
   await menu.evaluate(e=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const first=await menu.evaluate(e=>[...e.querySelectorAll('[role="menuitem"]')].find(b=>b.getClientRects().length)?.id);
   assert.equal(first,'dd-community-article-publish','Publishing must be the first visible action');
   assert.equal(await publish.locator('svg[aria-hidden="true"]').isVisible(),true,'The visible publishing icon must be decorative and accessible');
   assert.equal(await frame.getByRole('menuitem',{name:'Submit to Community Research',exact:true}).count(),1);
   const dock=await page.locator('.dd-site-dock').boundingBox(),btn=await publish.boundingBox(),menuBounds=await menu.boundingBox();
   assert(btn&&dock&&btn.y>=0&&btn.y+btn.height<=dock.y+1,JSON.stringify({viewport,dock,btn,menuBounds}));
   assert(btn.y>=menuBounds.y&&btn.y+btn.height<=menuBounds.y+menuBounds.height+1,'Publish must be wholly in the visible menu');
   // User may have scrolled to recovery options before closing the menu.
   await menu.evaluate(e=>{e.scrollTop=e.scrollHeight;});await file.click();await file.click();
   assert.equal(await menu.evaluate(e=>e.scrollTop),0,'Reopening File resets scroll to the first action');
   await publish.click();
   await frame.getByRole('heading',{name:'Publish a research article',exact:true}).waitFor();
   assert.equal(await menu.isHidden(),true);assert.equal(await frame.locator('#wne-file-button').getAttribute('aria-expanded'),'false');
   assert.equal(await frame.getByRole('button',{name:'Publish to Community'}).isDisabled(),true);
   const writerBounds=await page.locator('#writer').boundingBox(),dockBounds=await page.locator('.dd-site-dock').boundingBox();
   assert(writerBounds.y+writerBounds.height<=dockBounds.y+1,'Editor frame must end before the navigation dock');
   await frame.getByRole('button',{name:'Close',exact:true}).click({timeout:5000});
   assert.equal(publicationWrites,0,'Opening and closing the publisher must not attempt publication');
   console.log(`PASS ${viewport.width}x${viewport.height}: actual Research Studio iframe + visible dock, top File action, reopen scroll reset, clickable guarded submission and close`);
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
