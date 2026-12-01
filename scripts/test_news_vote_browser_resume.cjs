'use strict';
// Packaged vote component with a disposable PostgreSQL RPC harness. No production endpoints.
const assert=require('node:assert/strict'),fs=require('node:fs'),{PGlite}=require('@electric-sql/pglite'),{chromium}=require('playwright-core');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',BASE='http://127.0.0.1:4173',script='/assets/news-article-votes.js';
(async()=>{
 const db=new PGlite();
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 await db.exec(`create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${A}'),('${B}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;grant usage on schema auth to anon,authenticated;`);
 await db.exec(fs.readFileSync('supabase/migrations/20261109044411_dd_news_article_voting_m34_20261109.sql','utf8'));
 let queue=Promise.resolve(),loseReply=false;
 function rpc(user,name,args){
  const job=queue.then(async()=>{
   await db.exec('reset role; set role '+(user?'authenticated':'anon'));
   await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);
   if(name==='dd_news_article_vote_summary')return {data:JSON.parse(JSON.stringify((await db.query('select * from public.dd_news_article_vote_summary($1::text[])',[args.p_story_keys])).rows))};
   if(name==='dd_news_article_vote_set'){
    const data=(await db.query('select * from public.dd_news_article_vote_set($1,$2::smallint)',[args.p_story_key,args.p_value])).rows;
    if(loseReply){loseReply=false;return {error:{message:'response lost'}}}
    return {data:JSON.parse(JSON.stringify(data))};
   }
   throw Error('Unexpected RPC '+name);
  });queue=job.catch(()=>{});return job;
 }
 async function open(user){
  const c=await browser.newContext({viewport:{width:393,height:780},serviceWorkers:'block'});
  await c.exposeFunction('qaRpc',(name,args)=>rpc(user,name,args));
  await c.route('**/*',r=>{
   const u=new URL(r.request().url());if(u.origin!==BASE)return r.abort();
   if(u.pathname===script)return r.fulfill({path:'.release-staging/public-site'+script,contentType:'application/javascript'});
   if(u.pathname!=='/vote-qa')return r.abort();
   return r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset=utf-8><script>window.DD_COMMUNITY_FEATURES={voting:true};window.DD_COMMUNITY_TEST_CONFIG={environment:'test',url:location.origin,publishableKey:'fixture'};window.supabase={createClient:()=>({rpc:window.qaRpc,auth:{getUser:async()=>({data:{user:${JSON.stringify(user?{id:user,is_anonymous:false}:null)}}})}})}</script><div id="newsGrid"><article><div data-news-article-votes="news:synthetic-release-fixture"></div></article></div><script src="${script}"></script>`});
  });
  const p=await c.newPage();await p.goto(BASE+'/vote-qa');
  const host=p.locator('[data-news-article-votes]'),up=host.locator('[data-news-vote="1"]'),down=host.locator('[data-news-vote="-1"]');
  const ready=()=>p.waitForFunction(()=>document.querySelector('[data-news-article-votes]')?.dataset.ready==='yes');await ready();
  return {c,p,host,up,down,ready};
 }
 const a=await open(A);await a.up.click();await a.p.waitForFunction(()=>document.querySelector('[data-news-vote="1"]').getAttribute('aria-pressed')==='true');assert.equal(await a.up.innerText(),'▲ 1');
 await a.p.reload();await a.ready();assert.equal(await a.up.innerText(),'▲ 1');assert.equal(await a.up.getAttribute('aria-pressed'),'true');
 const b=await open(B);assert.equal(await b.up.innerText(),'▲ 1');assert.equal(await b.up.getAttribute('aria-pressed'),'false');await b.down.click();await b.p.waitForFunction(()=>document.querySelector('[data-news-vote="-1"]').getAttribute('aria-pressed')==='true');assert.equal(await b.down.innerText(),'▼ 1');
 await a.p.reload();await a.ready();await a.down.click();await a.p.waitForFunction(()=>document.querySelector('[data-news-vote="-1"]').getAttribute('aria-pressed')==='true');assert.equal(await a.down.innerText(),'▼ 2');assert.equal(await a.up.innerText(),'▲ 0');
 // A committed server write with lost reply must not be presented as failed or safe to repeat.
 loseReply=true;await a.down.click();await a.host.getByText('Vote not confirmed.',{exact:false}).waitFor();assert(await a.down.isDisabled());
 await a.p.reload();await a.ready();assert.equal(await a.down.innerText(),'▼ 1');assert.equal(await a.down.getAttribute('aria-pressed'),'false');
 const guest=await open(null);assert.equal(await guest.down.innerText(),'▼ 1');await guest.up.click();await guest.host.getByText('Sign in to vote').waitFor();
 console.log('PASS browser vote component + actual disposable PostgreSQL: persisted after reload, independent identity, switching, removal, uncertain write recovery and guest sign-in boundary');
 await Promise.all([a.c.close(),b.c.close(),guest.c.close()]);
 }finally{await browser.close();await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
