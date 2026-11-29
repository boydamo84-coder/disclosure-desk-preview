'use strict';
// Runs only after the genuine local Auth smoke has prepared a disposable local DB.
// Android WebView executes the actual gated publisher/renderer, with a fictional
// W.NE capture and real local Auth/JWT. All browser requests remain loopback-only.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const {spawnSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {_android:android}=require('playwright-core');
const settings=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.ok(['http://127.0.0.1:54321','http://localhost:54321'].includes(settings.API_URL));
assert.ok(['postgresql://postgres:postgres@127.0.0.1:54322/postgres','postgresql://postgres:postgres@localhost:54322/postgres'].includes(settings.DB_URL));
const local='http://127.0.0.1:54321',key=settings.ANON_KEY||settings.PUBLISHABLE_KEY;
assert.ok(typeof key==='string'&&key.length>20);
const authHeaders={apikey:key,...(!key.startsWith('sb_')?{Authorization:'Bearer '+key}:{})};
const androidTitle='Fictional Android WebView article '+randomUUID();
function adb(...args){
 const r=spawnSync('adb',args,{encoding:'utf8',timeout:30000});
 assert.equal(r.status,0,'ADB failed: '+args[0]);return r.stdout.trim();
}
async function api(path,{token,method='GET',body}={}){
 const res=await fetch(local+path,{method,redirect:'error',headers:{...authHeaders,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});
 assert.ok(res.ok,'Disposable API failure '+res.status);return res.json();
}
(async()=>{
 const signup=await api('/auth/v1/signup',{method:'POST',body:{email:'webview-'+randomUUID()+'@example.com',password:'Local-only-'+randomUUID()}});
 const token=signup.access_token,user=await api('/auth/v1/user',{token});
 assert.match(user.id,/^[0-9a-f-]{36}$/);assert.equal(user.is_anonymous,false);
 const member=spawnSync('psql',['-X','-q','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p','54322','-U','postgres','-d','postgres'],{
  input:"insert into public.dd_public_names values ('"+user.id+"','FixtureAndroid',true);",
  encoding:'utf8',env:{PATH:process.env.PATH,HOME:process.env.HOME,PGPASSWORD:'postgres',PGCONNECT_TIMEOUT:'5'}
 });
 assert.equal(member.status,0,'Local fixture username registration failed');
 const staticFiles={'/article.js':'assets/community-article.js','/publisher.js':'research/community-article-publish.js'};
 const html='<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body><h1>Isolated WebView publication QA</h1><div id="wne-file-menu"></div><script>'+
  'const session='+JSON.stringify({user:{id:user.id,is_anonymous:false},access_token:token}).replace(/</g,'\\u003c')+';'+
  'window.DD_COMMUNITY_TEST_CONFIG={environment:"test",url:location.origin,publishableKey:'+JSON.stringify(key)+'};'+
  'window.DD_COMMUNITY_FEATURES={researchPublishing:true,researchArticlePublishing:true};'+
  'window.supabase={createClient:()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session}}),getUser:async(t)=>{const r=await fetch("/auth/v1/user",{headers:{Authorization:"Bearer "+t,apikey:DD_COMMUNITY_TEST_CONFIG.publishableKey}});return r.ok?{data:{user:await r.json()}}:{error:true};}}})};'+
  'window.wneCaptureDocument=()=>({bookTitle:'+JSON.stringify(androidTitle)+',chapters:[{title:"Public findings",html:"<p>Fictional <strong>evidence</strong></p><table><tr><td>Sample</td></tr></table><span hidden>HIDDEN_SENTINEL</span>"},{title:"Private chapter",html:"PRIVATE_SENTINEL"}]});'+
  '</script><script src="/article.js"></script><script src="/publisher.js"></script></body></html>';
 let writes=0,proxyError=null;
 const server=http.createServer(async(req,res)=>{
  const url=req.url;
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET'&&url==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}
  if(req.method==='GET'&&staticFiles[url]){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(staticFiles[url]));}
  if(!((req.method==='GET'&&url==='/auth/v1/user')||(req.method==='POST'&&url==='/rest/v1/dd_cr2_submissions?select=id,status,version_no'))||req.headers.authorization!=='Bearer '+token||req.headers.apikey!==key)return res.writeHead(403).end();
  try{
   let payload;
   if(req.method==='POST'){
    const chunks=[];let length=0;for await(const c of req){length+=c.length;if(length>250000)throw Error('Oversize fixture');chunks.push(c);}
    payload=Buffer.concat(chunks);const data=JSON.parse(payload);
    assert.equal(data.expected_account,user.id);assert.equal(data.title,androidTitle);assert.equal(data.consent,true);assert.ok(!data.body_text.includes('SENTINEL'));
    writes++;
   }
   const upstream=await fetch(local+url,{method:req.method,redirect:'error',headers:{apikey:key,Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json',Prefer:'return=representation'}:{})},...(payload?{body:payload}:{}),signal:AbortSignal.timeout(10000)});
   res.writeHead(upstream.status,{'Content-Type':'application/json'}).end(await upstream.text());
  }catch(e){proxyError=e.message;res.writeHead(500).end();}
 });
 await new Promise(resolve=>server.listen(4174,'127.0.0.1',resolve));
 let device;
 try{
  assert.match(adb('get-serialno'),/^emulator-[0-9]+$/,'Only disposable emulator permitted');
  adb('reverse','tcp:4174','tcp:4174');
  adb('install','-r','docs/community-research/android-local-qa/app/build/outputs/apk/debug/app-debug.apk');
  adb('shell','am','start','-n','org.disclosuredesk.isolatedqa/.MainActivity');
  const devices=await android.devices({omitDriverInstall:true});
  assert.equal(devices.length,1,'Exactly one disposable Android emulator is required');
  device=devices[0];assert.match(device.serial(),/^emulator-[0-9]+$/);
  const webview=await device.webView({pkg:'org.disclosuredesk.isolatedqa'},{timeout:30000});
  const page=await webview.page();
  await page.waitForURL('http://127.0.0.1:4174/',{timeout:15000});
  assert.match(await page.evaluate(()=>navigator.userAgent),/Android.*wv/);
  await page.getByRole('menuitem',{name:'Submit to Community Research'}).click({timeout:15000});
  await page.getByLabel('Abstract / summary').fill('Fictional Android QA summary');
  await page.getByLabel('Public findings').check();
  await page.getByLabel('Public references (one per line)').fill('Example source | https://example.org/report');
  await page.getByRole('button',{name:'Generate public preview'}).click();
  const publish=page.getByRole('button',{name:'Publish to Community'});
  assert.equal(await publish.isDisabled(),true);
  assert.equal(await page.locator('dialog section strong').textContent(),'evidence');
  assert.equal(await page.locator('dialog section table').count(),1);
  assert.equal(writes,0);
  await page.locator('dialog label').filter({hasText:'I confirm this exact preview'}).locator('input').check();
  await publish.click();
  await page.getByRole('heading',{name:'Published',exact:true}).waitFor({timeout:20000});
  assert.equal(proxyError,null);assert.equal(writes,1);
  const link=await page.getByRole('link',{name:'View published article'}).getAttribute('href');
  const rows=await api('/rest/v1/dd_cr2_submissions?select=id,title,status,body_text,references_text,author_label&title=eq.'+encodeURIComponent(androidTitle));
  assert.equal(rows.length,1);assert.equal(rows[0].status,'published');assert.equal(rows[0].author_label,'FixtureAndroid');
  assert.ok(rows[0].body_text.includes('evidence')&&rows[0].body_text.includes('table')&&!rows[0].body_text.includes('SENTINEL'));
  assert.equal(rows[0].references_text,'Example source | https://example.org/report');
  assert.equal(link,'https://uapdisclosuredesk.com/?dd_tab=communityResearchPage&dd_publication='+rows[0].id);
  console.log('PASS Android WebView actual gated publisher, explicit consent, one real isolated Auth/API publication, public snapshot, branded receipt and private section exclusion');
 }finally{
  if(device)await device.close().catch(()=>{});
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  try{assert.match(adb('get-serialno'),/^emulator-[0-9]+$/);adb('shell','am','force-stop','org.disclosuredesk.isolatedqa');adb('reverse','--remove','tcp:4174')}catch{}
 }
})().catch(e=>{console.error(String(e.message).slice(0,1000));process.exitCode=1});
