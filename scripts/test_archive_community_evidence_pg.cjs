'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {PGlite} = require('@electric-sql/pglite');

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const FLAGGERS = [B,...['4','5','6','7'].map(n=>n.repeat(8)+'-'+n.repeat(4)+'-4'+n.repeat(3)+'-8'+n.repeat(3)+'-'+n.repeat(12))];
const MOD = '33333333-3333-4333-8333-333333333333';
const CASE = 'featured-jal-1628';
const OTHER = 'featured-nimitz-2004';
const ALIAS = 'pursue-example-duplicate';
const setup = `
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${A}'),('${B}'),('${MOD}'),${FLAGGERS.slice(1).map(id=>"('"+id+"')").join(',')};
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;
create table public.dd_public_names(user_id uuid primary key,display_name text,is_public boolean);
insert into public.dd_public_names values ('${A}','Pilot_A',true),('${B}','Reader_B',true),('${MOD}','Reviewer_C',true);
create function public.dd_discussions_is_owner() returns boolean language sql stable as $$
 select auth.uid()='${MOD}'::uuid
$$;
create table public.dd_forum_sections(id uuid primary key default gen_random_uuid(),title text unique not null,status text default 'published');
create table public.dd_forum_threads(id uuid primary key,section_id uuid references public.dd_forum_sections(id),
 author_id uuid,title text,body text,link_url text,post_tone text,status text default 'published',updated_at timestamptz default now());
create function public.dd_discussions_create_section(title text,description text,topic text) returns uuid
 language sql as $$insert into public.dd_forum_sections(title) values(title) returning id$$;
grant usage on schema auth to anon,authenticated;
`;
const migration = readFileSync('supabase/ARCHIVE_COMMUNITY_EVIDENCE_DRAFT_NOT_APPLIED.sql','utf8');

async function fixture() {
 const db = new PGlite();
 await db.exec(setup);
 await db.exec(migration);
 await db.query('insert into dd_archive_private.case_registry(record_id,case_id,title) values ($1,$1,$3),($2,$2,$4),($5,$1,$3)',
  [CASE,OTHER,'Japan Airlines Flight 1628','USS Nimitz',ALIAS]);
 let queue = Promise.resolve();
 function invoke(member,action,body={},options={}) {
  const job = queue.then(async () => {
   await db.exec('reset role; set role '+(member?'authenticated':'anon'));
   await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",
    [member||'',JSON.stringify(member?{is_anonymous:options.anonymous??false}:{})]);
   try {
    const data = !options.raw && member && body.actor === undefined ? {...body,actor:member} : body;
    const response = await db.query('select public.dd_archive_evidence($1,$2::jsonb) result',[action,JSON.stringify(data)]);
    return response.rows[0].result;
   } finally {
    await db.exec('reset role');
   }
  });
  queue = job.catch(() => {});
  return job;
 }
 return {db,invoke,enable:()=>db.exec('update dd_archive_private.settings set enabled=true')};
}

const submission = (url='https://example.org/archive/record',caseId=CASE) => ({
 case:caseId,title:'A useful test submission',category:'official',source_url:url,
 source_date:'1987-01',attribution:'Example Regional Archives',description:'A written summary of the document in the linked archive.',
 quotation:'No further tracks appeared.',relevance:'This file discusses the independent radar observations in this case.'
});

async function run() {
 const f = await fixture();
 const {db,invoke} = f;
 try {
  assert.deepEqual(await invoke(null,'list',{case:CASE}),{enabled:false},'Backend disabled by default');
  await assert.rejects(invoke(B,'provision_discussion'),/Moderator access/);
  const section = (await invoke(MOD,'provision_discussion')).section_id;
  assert.equal((await invoke(MOD,'provision_discussion')).section_id,section);
  await f.enable();
  assert.equal((await invoke(null,'list',{case:'us-jal-1628'})).eligible,false,'Collection record is ineligible');
  await assert.rejects(invoke(null,'submit',submission()),/Registered account required/);
  await assert.rejects(invoke(A,'submit',submission(),{anonymous:true}),/Registered account required/);
  await assert.rejects(invoke(A,'submit',{...submission(),actor:B}),/Registered account required/);
  await assert.rejects(invoke(A,'submit',submission('https://127.0.0.1/')),/Public HTTPS/);
  await assert.rejects(invoke(A,'submit',submission('https://user@example.org/')),/Public HTTPS/);
  await assert.rejects(invoke(A,'submit',{...submission(),description:'<img src=x> Unsafe HTML'}),/valid plain text/);
  await assert.rejects(invoke(A,'submit',{...submission(),source_date:'1987-02-30'}),/date/i);
  await assert.rejects(invoke(A,'submit',submission(undefined,'injected-archive-id')),/Individual Archive case/);
  const {id} = await invoke(A,'submit',{...submission(),share_discussion:true});
  const archiveOnly = await invoke(A,'submit',submission('https://example.org/archive-only',OTHER));
  assert.equal((await invoke(null,'list',{case:OTHER})).items[0].discussion_id,null);
  await invoke(A,'withdraw',{id:archiveOnly.id});
  assert.equal((await db.query('select count(*) n from public.dd_forum_threads')).rows[0].n,1);
  assert.match((await db.query('select body from public.dd_forum_threads')).rows[0].body,/Review status: awaiting review/);
  for(const viewer of [null,A,B]) {
   const item=(await invoke(viewer,'list',{case:CASE})).items[0];
   assert.equal(item.status,'awaiting_review');
   assert.equal(item.published,true);
   assert.deepEqual((await invoke(viewer,'thread',{id})).items,[]);
  }
  await assert.rejects(invoke(B,'withdraw',{id}),/Only the contributor/);
  await assert.rejects(invoke(A,'report',{id,reason:'Own report should be rejected.'}),/unavailable/);
  await assert.rejects(invoke(B,'review',{id,revision:0,status:'source_verified',published:true,note:'A fake review'}),/Moderator access/);
  await assert.rejects(invoke(B,'queue'),/Moderator access/);
  await assert.rejects(invoke(B,'audit',{id}),/Moderator access/);
  await assert.rejects(invoke(B,'submit',submission('https://www.EXAMPLE.org/archive/record/?utm_source=test#p10',ALIAS)),/duplicate key/);
  await db.exec('set role authenticated');
  await assert.rejects(db.exec('select * from dd_archive_private.evidence'),/permission denied/);
  await assert.rejects(db.exec("update dd_archive_private.evidence set published=true"),/permission denied/);
  await db.exec('reset role');
  const reviewed = (status,published,revision=0) => ({id,status,published,revision,note:'Reviewed publisher and original evidence context.'});
  assert.equal((await invoke(MOD,'queue')).items[0].id,id);
  await assert.rejects(invoke(MOD,'review',reviewed('rejected',true)),/check constraint/);
  await invoke(MOD,'review',reviewed('source_verified',true));
  await assert.rejects(invoke(MOD,'review',reviewed('disputed',true)),/Review changed/);
  let publicCard = (await invoke(null,'list',{case:ALIAS})).items[0];
  const crossPost = (await db.query('select * from public.dd_forum_threads')).rows;
  assert.equal(crossPost.length,1);
  assert.equal(crossPost[0].section_id,section);
  assert.match(crossPost[0].body,/Japan Airlines Flight 1628/);
  assert.match(crossPost[0].body,/Example Regional Archives/);
  assert.match(crossPost[0].link_url,new RegExp('dd_evidence='+id));
  assert.equal(crossPost[0].author_id,null);
  assert.equal(publicCard.discussion_id,id);
  assert.equal((await invoke(null,'list',{case:CASE,focus:id})).items[0].id,id);
  assert.equal(publicCard.status,'source_verified');
  assert.equal(publicCard.contributor,'Pilot_A');
  assert.equal(publicCard.badge,'First published contribution');
  assert.equal(publicCard.review_note,null);
  assert.equal(publicCard.revision,null);
  assert.equal(publicCard.member_id,undefined);
  assert.equal((await invoke(null,'history',{contributor:publicCard.contributor_id})).items.length,1);
  await assert.rejects(invoke(A,'vote',{id,helpful:true}),/another contributor/);
  await invoke(B,'vote',{id,helpful:true});
  await invoke(B,'vote',{id,helpful:true});
  assert.equal((await invoke(null,'list',{case:CASE})).items[0].helpful,1);
  assert.equal((await invoke(B,'list',{case:CASE})).items[0].voted,true);
  await invoke(B,'vote',{id,helpful:false});
  assert.equal((await invoke(null,'list',{case:CASE})).items[0].helpful,0);
  await invoke(B,'comment',{id,body:'Could this be a range change?'});
  const root = (await invoke(null,'thread',{id})).items[0].id;
  await invoke(A,'comment',{id,parent:root,body:'This is a reply with original context.'});
  assert.equal((await invoke(null,'thread',{id})).items[1].parent_id,root);
  await invoke(A,'report',{id,comment:root,reason:'Please check this test passage.'});
  await assert.rejects(invoke(A,'report',{id,comment:root,reason:'Duplicate report should fail.'}),/duplicate key/);
  const report = (await invoke(MOD,'queue')).reports[0];
  assert.equal(report.target,root);
  await invoke(MOD,'hide_comment',{id,comment:root,note:'Reviewed and removed test thread.'});
  assert.deepEqual((await invoke(null,'thread',{id})).items,[]);
  await invoke(MOD,'resolve_report',{id,report:report.id,note:'Discussion moderation completed.'});
  assert.deepEqual((await invoke(MOD,'queue')).reports,[]);
  assert((await invoke(MOD,'audit',{id})).items.some(row=>row.action==='hide_comment'));
  await db.exec("update public.dd_public_names set is_public=false where display_name='Pilot_A'");
  assert.deepEqual((await invoke(null,'history',{contributor:publicCard.contributor_id})).items,[]);
  publicCard = (await invoke(null,'list',{case:CASE})).items[0];
  assert.equal(publicCard.contributor,'Community contributor');
  assert.equal(publicCard.contributor_id,null);
  await invoke(MOD,'review',reviewed('disputed',true,1));
  assert.equal((await db.query('select count(*) n from public.dd_forum_threads')).rows[0].n,1);
  assert.match((await db.query('select body from public.dd_forum_threads')).rows[0].body,/Review status: disputed/);
  for(const member of FLAGGERS.slice(0,4)) {
   await invoke(member,'report',{id,reason:'Review the source context.'});
   assert.equal((await invoke(null,'list',{case:CASE})).items[0].id,id,'Four distinct flags leave evidence visible');
  }
  await assert.rejects(invoke(FLAGGERS[0],'report',{id,reason:'Duplicate should not count.'}),/duplicate key/);
  await invoke(FLAGGERS[4],'report',{id,reason:'The fifth unique report.'});
  assert.equal((await db.query('select status from public.dd_forum_threads')).rows[0].status,'removed');
  assert.deepEqual((await invoke(null,'list',{case:CASE})).items,[]);
  assert.deepEqual((await invoke(B,'list',{case:CASE})).items,[]);
  assert.equal((await invoke(A,'mine')).items.find(item=>item.id===id).community_hold,true);
  assert.equal((await invoke(MOD,'queue')).items[0].id,id);
  assert((await invoke(MOD,'audit',{id})).items.some(e=>e.action==='five_flag_hold'&&e.details.flags===5));
  await assert.rejects(invoke(B,'vote',{id,helpful:true}),/unavailable/);
  await assert.rejects(invoke(MOD,'review',reviewed('awaiting_review',true,2)),/Review changed/);
  await invoke(MOD,'review',reviewed('awaiting_review',true,3));
  assert.equal((await invoke(null,'list',{case:CASE})).items[0].status,'awaiting_review');
  assert.equal((await db.query('select status from public.dd_forum_threads')).rows[0].status,'published');
  assert.equal((await db.query('select count(*) n from public.dd_forum_threads')).rows[0].n,1);
  await invoke(B,'report',{id,reason:'New report round after restoration.'});
  assert.equal((await invoke(null,'list',{case:CASE})).items[0].id,id);
  await invoke(A,'withdraw',{id});
  assert.equal((await db.query('select status from public.dd_forum_threads')).rows[0].status,'removed');
  assert.equal((await invoke(A,'mine')).items.find(item=>item.id===id).status,'rejected');
  for(let n=1;n<=5;n++) await invoke(B,'submit',submission('https://example.org/item/'+n,OTHER));
  await assert.rejects(invoke(B,'submit',submission('https://example.org/item/6',OTHER)),/Rate limit/);
  await db.query('delete from auth.users where id=$1',[B]);
  assert.equal((await invoke(B,'list',{case:OTHER})).member,false);
  assert.deepEqual((await invoke(null,'list',{case:OTHER})).items,[]);
  console.log('PASS isolated Community Evidence PostgreSQL: automatic publishing, distinct five-flag hold, restoration, case registry, privacy, quotas, roles, votes, discussion opt-in, audit and deletion');
 } finally {
  await db.close();
 }
}
module.exports = {fixture,submission,A,B,MOD,CASE,OTHER,ALIAS,FLAGGERS};
if (require.main===module) run().catch(error => {console.error(error);process.exitCode=1});
