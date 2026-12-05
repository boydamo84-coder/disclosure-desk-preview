'use strict';
// Only synthetic requests and test doubles. Never contact a hosted function or user record.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const src=fs.readFileSync('supabase/functions/dd-android-tester-apply/index.ts','utf8');
function handler(settings={}){
 let serve,calls=[],verification={success:true,hostname:'uapdisclosuredesk.com',action:'android_beta'},rpc=true;
 const env={SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-local',...settings};
 const fakeFetch=async(url,init)=>{
  calls.push({url,body:JSON.parse(init.body)});
  if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify')return Response.json(verification);
  assert.equal(url,'https://fixture.invalid/rest/v1/rpc/dd_android_tester_apply');
  return Response.json(rpc);
 };
 vm.runInNewContext(src,{Deno:{serve:fn=>serve=fn,env:{get:k=>env[k]}},fetch:fakeFetch,Response,Request,AbortSignal,URL,TextDecoder,Uint8Array,RangeError,JSON});
 return {call:(method='POST',body=null,origin='https://uapdisclosuredesk.com',headers={})=>serve(new Request('https://fixture.invalid',{method,headers:{origin,'content-type':'application/json',...headers},...(body===null?{}:{body:typeof body==='string'?body:JSON.stringify(body)})})),calls,verification:v=>verification=v,rpc:v=>rpc=v};
}
const valid={email:'synthetic@example.invalid',device:'Fixture',android:'16',commitment:true,consent:true,website:''};
(async()=>{
 const plain=handler();
 assert.equal((await plain.call('OPTIONS')).status,204);
 assert.equal((await plain.call('GET')).status,200);
 assert.equal((await (await plain.call('GET')).json()).challenge,null);
 assert.equal((await plain.call('POST',valid,'https://wrong.invalid')).status,403);
 assert.equal((await plain.call('POST',{...valid,consent:false})).status,400);
 assert.equal((await plain.call('POST',{...valid,website:'bot'})).status,200);
 assert.equal(plain.calls.length,0);
 assert.equal((await plain.call('POST','"'+('é'.repeat(2200))+'"')).status,413,'UTF-8 byte cap applies even without Content-Length');
 assert.equal((await plain.call('POST','{')).status,400);
 assert.equal((await plain.call('POST',valid)).status,200);
 assert.equal(plain.calls.length,1);
 plain.rpc(false);assert.equal((await plain.call('POST',valid)).status,429);
 const partial=handler({DD_BETA_TURNSTILE_SITE_KEY:'fixture-key'});
 assert.equal((await partial.call('GET')).status,503);assert.equal((await partial.call('POST',valid)).status,503);
 const challenged=handler({DD_BETA_TURNSTILE_SITE_KEY:'fixture-public',DD_BETA_TURNSTILE_SECRET:'fixture-private'});
 assert.deepEqual((await (await challenged.call('GET')).json()).challenge,{siteKey:'fixture-public',action:'android_beta'});
 assert.equal((await challenged.call('POST',valid)).status,403);assert.equal(challenged.calls.length,0);
 const proof={...valid,challengeToken:'synthetic-token'};
 for(const verification of [{success:false},{success:true,hostname:'wrong.invalid',action:'android_beta'},{success:true,hostname:'uapdisclosuredesk.com',action:'wrong'}]){
  challenged.verification(verification);const before=challenged.calls.length;
  assert.equal((await challenged.call('POST',proof)).status,403);
  assert.equal(challenged.calls.length,before+1,'no storage calls for rejected proof');
 }
 challenged.verification({success:true,hostname:'uapdisclosuredesk.com',action:'android_beta'});
 const before=challenged.calls.length;assert.equal((await challenged.call('POST',proof)).status,200);
 assert.equal(challenged.calls.length,before+2);
 assert(!('challengeToken' in challenged.calls.at(-1).body),'proof must not be stored with application');
 challenged.verification({success:false,'error-codes':['timeout-or-duplicate']});
 assert.equal((await challenged.call('POST',proof)).status,403);
 console.log('PASS beta intake: origin, UTF-8 body cap, validation, honeypot, quota, optional challenge, incomplete config, server verification, hostname/action and replay rejection');
 const config=fs.readFileSync('netlify.toml','utf8');
 for(const s of ['X-Content-Type-Options = "nosniff"','X-Frame-Options = "SAMEORIGIN"','Referrer-Policy = "strict-origin-when-cross-origin"','Permissions-Policy = "camera=(), microphone=(), geolocation=(), payment=()"','Content-Security-Policy = "frame-ancestors \'self\'; base-uri \'self\'"','Content-Security-Policy-Report-Only'])assert(config.includes(s),s);
 assert(!config.includes('report-uri')&&!config.includes('report-to'),'no unintended violation telemetry');
 const pages=['index.html',...fs.readdirSync('research').filter(x=>x.endsWith('.html')).map(x=>'research/'+x)];
 let n=0;
 for(const p of pages){const html=fs.readFileSync(p,'utf8');
  for(const m of html.matchAll(/<script\b[^>]*cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@([^/]+)\/dist\/umd\/(supabase(?:\.min)?\.js)[^>]*>/g)){
   assert(/^2\.\d+\.\d+$/.test(m[1]),p+' floating SDK');assert(/integrity="sha384-[A-Za-z0-9+/=]+"/.test(m[0])&&/crossorigin="anonymous"/.test(m[0]),p+' SRI');n++;
   if(process.env.DD_SDK_FIXTURE_DIR&&m[1]==='2.120.0'){
    const bytes=fs.readFileSync(process.env.DD_SDK_FIXTURE_DIR+'/'+m[2]);
    assert(m[0].includes('sha384-'+crypto.createHash('sha384').update(bytes).digest('base64')),p+' integrity mismatch');
   }
  }
 }
 assert(n>=8,'expected Supabase client tags');console.log('PASS browser controls and exact SDK integrity: '+n+' script tags');
})().catch(e=>{console.error(e);process.exitCode=1;});
