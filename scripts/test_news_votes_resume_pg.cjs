'use strict';
// Genuine isolated PostgreSQL via PGlite, no live writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),{PGlite}=require('@electric-sql/pglite');
(async()=>{
 const db=new PGlite(),A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',key='a'.repeat(64);
 try{
 await db.exec(`create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${A}'),('${B}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;grant usage on schema auth to anon,authenticated;`);
 await db.exec(fs.readFileSync('supabase/migrations/20261109044411_dd_news_article_voting_m34_20261109.sql','utf8'));
 async function login(user,anonymous=false){await db.exec('reset role; set role '+(user?'authenticated':'anon'));await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[user||'',JSON.stringify({is_anonymous:anonymous})]);}
 async function vote(n){return (await db.query('select upvotes,downvotes,my_vote from public.dd_news_article_vote_set($1,$2::smallint)',[key,n])).rows.map(r=>[Number(r.upvotes),Number(r.downvotes),Number(r.my_vote)])[0];}
 async function read(){return (await db.query('select upvotes,downvotes,my_vote from public.dd_news_article_vote_summary(array[$1]::text[])',[key])).rows.map(r=>[Number(r.upvotes),Number(r.downvotes),Number(r.my_vote)])[0];}
 await login(A);assert.deepEqual(await vote(1),[1,0,1]);assert.deepEqual(await vote(1),[1,0,1]);assert.deepEqual(await read(),[1,0,1]);
 await login(B);assert.deepEqual(await vote(-1),[1,1,-1]);await login(A);assert.deepEqual(await read(),[1,1,1]);assert.deepEqual(await vote(-1),[0,2,-1]);assert.deepEqual(await vote(0),[0,1,0]);
 await assert.rejects(db.query('insert into public.dd_news_article_votes(story_key,voter_id,value) values($1,$2,1)',[key,A]),/permission denied/);
 await login(A,true);await assert.rejects(vote(1),/Registered account required/);
 await login(null);assert.deepEqual(await read(),[0,1,0]);await assert.rejects(vote(1),/permission denied/);
 console.log('PASS isolated news votes: persistence, duplicate/repeated requests, switch, remove, independent accounts, anonymous summary, write denial');
 }finally{await db.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
