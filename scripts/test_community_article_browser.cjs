'use strict';
// Synthetic browser test only: intercept every request; never use a hosted account.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright-core');
const {encode,prefix}=require('../assets/community-article.js');
const id='7d4e05c0-6329-4ee0-b62f-307cae42740f',pub='2a2299cb-a794-4060-a0df-3cb546a3c656';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [393,1280]){
   const page=await browser.newPage({viewport:{width,height:850}});let submitted=0;
   await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin==='http://127.0.0.1:8766'&&url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body><div id="wne-file-menu"></div><div id="reader"></div></body></html>'});
    if(url.origin==='http://127.0.0.1:8766'&&url.pathname==='/rest/v1/dd_cr2_submissions'){
     const body=req.postDataJSON();submitted++;
     assert.equal(body.expected_account,id);assert.equal(body.consent,true);assert.equal(body.title,'Fixture research');assert.ok(body.body_text.startsWith(prefix));assert.ok(!body.body_text.includes('private sentinel'));assert.ok(!body.body_text.includes('onerror'));assert.ok(!body.body_text.includes('BAD_SCRIPT'));assert.ok(!body.body_text.includes('PRIVATE_IMAGE'));assert.ok(body.body_text.includes('table'));assert.ok(body.body_text.includes('strong'));assert.ok(body.body_text.includes('Evidence'));
     assert.ok(req.headers().authorization==='Bearer fixture-only');
     return route.fulfill({status:201,contentType:'application/json',body:JSON.stringify([{id:pub,status:'published',version_no:1}])});
    }
    return route.abort();
   });
   await page.goto('http://127.0.0.1:8766/');
   await page.evaluate(({id})=>{
    window.DD_COMMUNITY_TEST_CONFIG={url:location.origin,publishableKey:'fixture-key',environment:'test'};
    window.DD_COMMUNITY_FEATURES={researchPublishing:true,researchArticlePublishing:true};
    const user={id,is_anonymous:false},session={user,access_token:'fixture-only'};
    window.supabase={createClient:()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session}}),getUser:async()=>({data:{user}})}})};
    window.wneCaptureDocument=()=>({bookTitle:'Fixture research',chapters:[
     {title:'Public findings',html:'<p>Evidence <strong>bold</strong></p><table><tr><td>Sample</td></tr></table><img src="PRIVATE_IMAGE" onerror="alert(1)"><script>BAD_SCRIPT</script><span hidden>private sentinel</span><a href="javascript:alert(1)">source text</a>'},
     {title:'PRIVATE chapter',html:'<p>private sentinel</p>'}]});
   },{id});
   await page.addScriptTag({path:path.resolve('assets/community-article.js')});
   await page.addScriptTag({path:path.resolve('research/community-article-publish.js')});
   await page.getByRole('menuitem',{name:'Submit to Community Research'}).click();
   await page.getByLabel('Abstract / summary').fill('Fictional abstract');
   await page.getByLabel('Public findings').check();
   await page.getByRole('button',{name:'Generate public preview'}).click();
   assert.equal(await page.getByRole('button',{name:'Publish to Community'}).isDisabled(),true);
   assert.equal(await page.locator('dialog section strong').textContent(),'bold');
   assert.equal(await page.locator('dialog section img,dialog section script,dialog section a').count(),0);
   assert.equal(await page.locator('dialog section table').count(),1);
   await page.locator('dialog label').filter({hasText:'I confirm this exact preview'}).locator('input').check();
   await page.getByRole('button',{name:'Publish to Community'}).click();
   await page.getByRole('heading',{name:'Published',exact:true}).waitFor();
   assert.equal(submitted,1);
   assert.equal(await page.getByRole('link',{name:'View published article'}).getAttribute('href'),'https://uapdisclosuredesk.com/?dd_tab=communityResearchPage&dd_publication='+pub);
   const malicious=prefix+JSON.stringify([{tag:'img',children:[]}]);
   const valid=encode([{tag:'h2',children:['Evidence']},{tag:'p',children:['<img src=x onerror=alert(1)>']}]);
   const result=await page.evaluate(({valid,malicious})=>{const r=document.getElementById('reader');DDCommunityArticle.render(r,valid);const before=r.textContent,images=r.querySelectorAll('img').length;let rejected=false;try{DDCommunityArticle.render(r,malicious)}catch{rejected=true;}return {before,images,rejected};},{valid,malicious});
   assert.deepEqual(result,{before:'Evidence<img src=x onerror=alert(1)>',images:0,rejected:true});
   await page.close();
  }
 }finally{await browser.close();}
 console.log('PASS gated W.NE publisher, consent, inert projection, exact request, safe article rendering, one publication receipt at 393/1280 px (synthetic API only)');
})().catch(e=>{console.error(e);process.exitCode=1});
