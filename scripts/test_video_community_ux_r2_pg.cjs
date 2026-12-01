const {PGlite}=require('@electric-sql/pglite'),{readFileSync}=require('node:fs'),assert=require('node:assert/strict');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333';
const P='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',Q='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',S='cccccccc-cccc-4ccc-8ccc-cccccccccccc',T='dddddddd-dddd-4ddd-8ddd-dddddddddddd',H='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
(async()=>{
const db=new PGlite();
try{
await db.exec(`
create role anon nologin;create role authenticated nologin;create schema auth;
create table auth.users(id uuid primary key);insert into auth.users values ('${A}'),('${B}'),('${C}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
grant usage on schema auth to anon,authenticated;
create table dd_public_names(user_id uuid primary key,display_name text,is_public boolean);
insert into dd_public_names values ('${A}','PilotA',true),('${B}','ObserverB',true),('${C}','HiddenC',false);
create table dd_forum_sections(id uuid primary key,title text,status text);
create table dd_forum_threads(id uuid primary key default gen_random_uuid(),section_id uuid,author_id uuid,title text,body text,link_url text,is_pinned boolean default false,created_at timestamptz default now(),post_tone text,image_url text,status text default 'published');
create table dd_forum_replies(id uuid primary key default gen_random_uuid(),thread_id uuid,parent_id uuid,author_id uuid,body text,created_at timestamptz default now(),status text default 'published');
create table dd_forum_votes(target_kind text,target_id uuid,voter_id uuid,value smallint);
create table dd_chat_pairs(id uuid primary key,inviter_id uuid,invitee_id uuid,initial_preview text,status text,created_at timestamptz default now(),answered_at timestamptz,inviter_read_at timestamptz,invitee_read_at timestamptz);
create table dd_chat_messages(id uuid primary key default gen_random_uuid(),pair_id uuid,author_id uuid,body text,created_at timestamptz default now());
create table dd_chat_blocks(blocker_id uuid,blocked_id uuid);
alter table dd_chat_messages enable row level security;alter table dd_chat_pairs enable row level security;
insert into dd_forum_sections values ('${S}','Investigations','published'),('${H}','Hidden','hidden');
insert into dd_forum_threads(id,section_id,author_id,title,body,post_tone,created_at) values ('${T}','${S}','${A}','Old unique search','Old evidence from 1980','serious',now()-interval '90 days');
insert into dd_forum_threads(section_id,author_id,title,body,post_tone) select '${S}','${C}','New post '||i,'Body','fun' from generate_series(1,25)i;
insert into dd_forum_threads(section_id,author_id,title,body,post_tone,status) values ('${H}','${A}','Secret search','hidden evidence','serious','published'),('${S}','${B}','Secret search','hidden evidence','serious','hidden');
insert into dd_forum_replies(thread_id,author_id,body,created_at) select '${T}','${B}','Reply '||i,now()-i*interval '1 minute' from generate_series(1,120)i;
insert into dd_chat_pairs(id,inviter_id,invitee_id,initial_preview,status) values ('${P}','${A}','${B}','hello','accepted'),('${Q}','${B}','${C}','private','accepted');
insert into dd_chat_messages(pair_id,author_id,body,created_at) select '${P}','${B}',case when i=120 then 'Old rare message' else 'Message '||i end,now()-i*interval '1 minute' from generate_series(1,120)i;
insert into dd_chat_messages(pair_id,author_id,body) values ('${Q}','${C}','Other private message');
`);
await db.exec(readFileSync('scripts/fixtures/video-community-round2-current-chat.sql','utf8'));
await db.exec(readFileSync('supabase/VIDEO_COMMUNITY_USABILITY_R2_DRAFT.sql','utf8'));
async function call(actor,sql,args=[],anonymous=false){await db.exec('reset role;set role '+(actor?'authenticated':'anon'));await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[actor||'',JSON.stringify({is_anonymous:anonymous})]);try{return (await db.query(sql,args)).rows}finally{await db.exec('reset role')}}
let feed=await call(null,"select * from dd_discussions_global_feed_v3(10,0,'new','Old unique','','0')");assert.equal(feed.length,1);assert.equal(feed[0].id,T);
assert.equal((await call(null,"select * from dd_discussions_global_feed_v3(10,0,'new','Secret','','0')")).length,0);
assert.equal((await call(null,"select * from dd_discussions_global_feed_v3(10,0,'top','','serious',7)")).length,0);
assert.equal((await call(null,"select * from dd_discussions_global_feed_v3(10,0,'new','','fun',7)"))[0].author_name,'Community member');
let page=await call(A,"select * from dd_discussions_replies_v2($1,50,0,'newest')",[T]);assert.equal(page.length,50);assert.equal(Number(page[0].total_count),120);assert.equal((await call(A,"select * from dd_discussions_replies_v2($1,50,100,'newest')",[T])).length,20);
await assert.rejects(call(null,'select * from dd_chat_history_v2($1)',[P]));await assert.rejects(call(C,'select * from dd_chat_history_v2($1)',[P]));await assert.rejects(call(A,'select * from dd_chat_history_v2($1)',[P],true));
const latest=await call(A,"select * from dd_chat_history_v2($1,50,null,'')",[P]);assert.equal(latest.length,50);
const older=await call(A,"select * from dd_chat_history_v2($1,50,$2,'')",[P,latest.at(-1).message_id]);assert.equal(older.length,50);assert(!latest.some(x=>older.some(y=>x.message_id===y.message_id)));
assert.equal((await call(A,"select * from dd_chat_history_v2($1,50,null,'rare')",[P]))[0].body,'Old rare message');
const foreign=(await call(C,'select * from dd_chat_history_v2($1)',[Q]))[0].message_id;
await assert.rejects(call(A,"select * from dd_chat_history_v2($1,50,$2,'')",[P,foreign]));await assert.rejects(call(A,"select dd_chat_send_message_v2($1,'no',$2)",[P,foreign]));
const id=(await call(A,"select dd_chat_send_message_v2($1,'quoted',$2) id",[P,latest[0].message_id]))[0].id;assert.equal((await call(B,"select * from dd_chat_history_v2($1,1,null,'')",[P]))[0].quote_body,latest[0].body);
assert.equal((await call(B,"select dd_chat_change_message($1,$2,'not mine',false) ok",[P,id]))[0].ok,false);
assert.equal((await call(A,"select dd_chat_change_message($1,$2,'corrected',false) ok",[P,id]))[0].ok,true);
assert.equal((await call(A,"select * from dd_chat_my_pairs_v2()"))[0].last_preview,'corrected');
assert.equal((await call(A,"select dd_chat_change_message($1,$2,null,true) ok",[P,id]))[0].ok,true);
assert.equal((await call(B,"select * from dd_chat_history_v2($1,1,null,'')",[P]))[0].body,'[Message deleted]');
await db.query('insert into dd_chat_blocks values ($1,$2)',[B,A]);await assert.rejects(call(A,'select * from dd_chat_history_v2($1)',[P]));assert.equal((await call(A,'select * from dd_chat_my_pairs_v2()'))[0].last_preview,null);await assert.rejects(call(A,"select dd_chat_send_message_v2($1,'blocked',null)",[P]));
await assert.rejects(call(null,"select dd_forum_set_follow('thread',$1,true)",[T]));assert.equal((await call(A,"select dd_forum_set_follow('thread',$1,true) ok",[T]))[0].ok,true);assert.equal((await call(B,'select * from dd_forum_my_follows()')).length,0);assert((await call(A,'select * from dd_forum_updates()')).length>0);await call(A,'select dd_forum_mark_seen()');assert((await call(A,'select * from dd_forum_updates()')).every(x=>!x.is_unread));await assert.rejects(call(A,'select * from dd_ux_private.forum_follows'));await assert.rejects(call(A,'select * from dd_chat_messages'));
console.log('PASS: full feed search, hidden records, dates and tones, 120 replies, cursor isolation, private history, quotes, author-only edits/deletion, blocking, follow/update isolation and guest denial');
}finally{await db.close()}
})().catch(e=>{console.error(e.message,e.detail||'',e.code||'');process.exitCode=1});
