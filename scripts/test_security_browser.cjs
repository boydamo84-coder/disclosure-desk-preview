'use strict';
// Chromium, local public staging only. External requests are either exact SDK
// fixture bytes or synthetic API/challenge responses. No live submissions.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),cp=require('node:child_process');
const {chromium}=require('playwright-core');
const root=path.resolve('.release-staging/public-site');
const manifest=new Set(JSON.parse(fs.readFileSync(path.join(root,'release-manifest.json'))).files.map(x=>x.path));
const headers=JSON.parse(cp.execFileSync('python3',['-c','import tomllib,json; print(json.dumps(tomllib.load(open("netlify.toml","rb"))["headers"][-1]["values"]))'],{encoding:'utf8'}));
const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 let f=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
 if(f.endsWith('/'))f+='index.html';
 if(!manifest.has(f)&&manifest.has(f+'.html'))f+='.html';
 if(!manifest.has(f))return res.writeHead(404,headers).end();
 res.writeHead(200,{...headers,'content-type':type[path.extname(f)]||'application/octet-stream'});
 fs.createReadStream(path.join(root,f)).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  let requireChallenge=false,post=null;const context=await browser.newContext({viewport:{width:393,height:852},locale:'en-GB',isMobile:true,hasTouch:true});
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===base)return route.continue();
   const cors={'access-control-allow-origin':base,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type'};
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/@supabase/supabase-js@2.120.0/dist/umd/')){
    const p=path.join(process.env.DD_SDK_FIXTURE_DIR,path.basename(u.pathname));
    return route.fulfill({status:200,path:p,contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});
   }
   if(u.pathname.endsWith('/functions/v1/dd-android-tester-apply')){
    const method=route.request().method();
    if(method==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(method==='GET')return route.fulfill({status:200,headers:cors,json:{ok:true,challenge:requireChallenge?{siteKey:'synthetic-public',action:'android_beta'}:null}});
    post=route.request().postDataJSON();return route.fulfill({status:200,headers:cors,json:{ok:true}});
   }
   if(u.hostname==='challenges.cloudflare.com'&&u.pathname==='/turnstile/v0/api.js'){
    assert.equal(u.searchParams.get('render'),'explicit');assert.equal(u.searchParams.get('onload'),'ddBetaTurnstileLoaded');
    return route.fulfill({status:200,contentType:'application/javascript',body:'window.turnstile={ready:()=>{throw Error("ready called before vendor callback")},render:(el,opt)=>{setTimeout(()=>opt.callback("synthetic-proof"),20);return "test-widget"},reset:()=>{}};setTimeout(()=>window.ddBetaTurnstileLoaded(),100);'});
   }
   return route.abort('blockedbyclient');
  });
  const page=await context.newPage();
  for(const p of ['/','/research/']){
   const response=await page.goto(base+p,{waitUntil:'domcontentloaded'});
   assert.equal(response.headers()['x-content-type-options'],'nosniff');
   assert.equal(response.headers()['x-frame-options'],'SAMEORIGIN');
   assert(response.headers()['content-security-policy'].includes("frame-ancestors 'self'"));
   assert(response.headers()['content-security-policy-report-only']);
   await page.waitForFunction(()=>typeof window.supabase?.createClient==='function');
   console.log('PASS browser security headers and actual pinned SDK accepted by Chromium: '+p);
  }
  for(const required of [false,true]){
   requireChallenge=required;post=null;
   await page.goto(base+'/android-beta',{waitUntil:'domcontentloaded'});
   await page.locator('#email').fill('fixture@example.invalid');
   await page.locator('input[name=commitment]').check();await page.locator('input[name=consent]').check();
   await page.locator('#applyBtn').click({timeout:10000});
   await page.locator('#betaStatus').filter({hasText:'Application received'}).waitFor();
   assert.equal(post.email,'fixture@example.invalid');
   assert.equal(post.challengeToken,required?'synthetic-proof':'');
   console.log('PASS mobile beta form with '+(required?'synthetic challenge':'challenge disabled'));
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err.message);process.exitCode=1;}).finally(()=>server.close());
