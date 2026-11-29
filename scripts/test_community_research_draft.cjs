'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const db=new PGlite();
const author='7d4e05c0-6329-4ee0-b62f-307cae42740f', reader='2a2299cb-a794-4060-a0df-3cb546a3c656';
const moderator='89ed195c-0390-45d6-b955-842e360be0b1';
const q=(sql,args)=>db.query(sql,args);
async function claim(role,id='',anonymous=false){
 await db.exec('reset role');
 await q("select set_config('dd_test.user',$1,false),set_config('dd_test.anon',$2,false)",[id,String(anonymous)]);
 await db.exec('set role '+role);
}
const reportCols='id,title,status';
const read=()=>q('select '+reportCols+' from public.dd_cr2_submissions order by title');
const submit=(title='Test research')=>q("insert into public.dd_cr2_submissions(title,abstract,category,body_text,consent) values($1,'A short abstract','Case analysis','A public text snapshot',true) returning id",[title]);
(async()=>{
 await db.exec("create role anon; create role authenticated; create schema auth; create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('dd_test.user',true),'')::uuid$$; create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('is_anonymous',current_setting('dd_test.anon',true))$$;");
 await db.exec('create table public.dd_forum_owner_admins(user_id uuid primary key)');
 await q('insert into public.dd_forum_owner_admins values ($1),($2)',[moderator,author]);
 await db.exec('create table public.dd_public_names(user_id uuid primary key, display_name text not null, is_public boolean not null); alter table public.dd_public_names enable row level security; revoke all on public.dd_public_names from public,anon,authenticated;');
 await q("insert into public.dd_public_names values ($1,'ExampleAuthor',true),($2,'ExampleReader',true),($3,'ExampleReviewer',false)",[author,reader,moderator]);
 // Simulate the previously deployed, different legacy research pilot. The new
 // namespace must coexist without altering old data or functions.
 await db.exec("create schema dd_cr_private; create table dd_cr_private.pilot_members(user_id uuid primary key); create table public.dd_cr_comments(id uuid primary key,paper_id uuid not null,body text not null); insert into public.dd_cr_comments values('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','Legacy fixture — do not alter'); create function public.dd_cr_pilot_status() returns text language sql as $$select 'legacy'::text$$;");
 await db.exec(fs.readFileSync('docs/community-research/SCHEMA_DRAFT_NOT_APPLIED.sql','utf8'));
 assert.equal((await q("select body from public.dd_cr_comments")).rows[0].body,'Legacy fixture — do not alter');
 assert.equal((await q("select public.dd_cr_pilot_status() as status")).rows[0].status,'legacy');
 console.log('PASS new research namespace coexists with legacy pilot table, schema and function');
 await claim('anon');
 assert.equal((await read()).rows.length,0);
 await assert.rejects(submit(),/permission denied/);
 await claim('authenticated',author,true);
 await assert.rejects(submit(),/Member access required|row-level security/);
 await claim('authenticated',author);
 await assert.rejects(submit(),/publishing is disabled/);
 await db.exec('reset role; update dd_cr2_private.publication_settings set enabled=true');
 await claim('authenticated',author);
 const rich=require('../assets/community-article.js');
 const valid=rich.encode([{tag:'h2',children:['Findings']},{tag:'table',children:[{tag:'tbody',children:[{tag:'tr',children:[{tag:'td',children:['A <script> literal']},{tag:'td',children:['B']}]}]}]}]);
 const insertRich=(body,refs='Example | https://example.org/record')=>q("insert into public.dd_cr2_submissions(title,abstract,category,body_text,references_text,consent) values('Rich fixture','Summary','Case analysis',$1,$2,true) returning id",[body,refs]);
 for(const bad of [
   rich.prefix+'{bad',rich.prefix+'[]',rich.prefix+'[{"tag":"script","children":["bad"]}]',
   rich.prefix+'[{"tag":"img","children":[]}]',
   rich.prefix+'[{"tag":"a","children":["link"],"href":"javascript:alert(1)"}]',
   rich.prefix+'[{"tag":"p","children":[""],"onclick":"alert(1)"}]',
   rich.prefix+'[{"tag":"p","children":[" "]}]',
   rich.prefix+'[{"tag":"br","children":["bad"]}]',
   rich.prefix+JSON.stringify(Array(5001).fill('x')),
   rich.prefix+JSON.stringify([Array.from({length:21}).reduce(n=>({tag:'p',children:[n]}),'deep')])
 ]) await assert.rejects(insertRich(bad),/Invalid|Unsupported|Article|JSON|json/);
 for(const badRefs of ['Bad | javascript:alert(1)','Bad | https://a.internal/x','Bad | https://user@example.org/x','Bad | https://example.org/foo bar']) await assert.rejects(insertRich(valid,badRefs),/Unsupported reference URL/);
 // Exercise scanner inside the actual authenticated INSERT without consuming the
 // existing moderation fixture's author quota or leaving an extra publication.
 await db.exec('begin');
 const richId=(await insertRich(valid)).rows[0].id;
 assert.equal((await q('select status,body_text from public.dd_cr2_submissions where id=$1',[richId])).rows[0].body_text,valid);
 await db.exec('rollback');
 const id=(await submit()).rows[0].id;
 assert.equal((await read()).rows[0].status,'published');
 assert.equal((await q('select author_label from public.dd_cr2_submissions where id=$1',[id])).rows[0].author_label,'ExampleAuthor');
 await assert.rejects(q("insert into public.dd_cr2_submissions(author_label,title,abstract,category,body_text,consent) values('ExampleReader','Impersonation','Abstract','Case analysis','Text',true)"),/permission denied/);
 await assert.rejects(q("update public.dd_cr2_submissions set status='published' where id=$1",[id]),/permission denied/);
 await assert.rejects(q("insert into public.dd_cr2_submissions(author_id,author_label,title,abstract,category,body_text,consent) values($1,'Other','Invalid','Abstract','Case analysis','Text',true)",[reader]),/permission denied/);
 await assert.rejects(q("insert into public.dd_cr2_submissions(title,abstract,category,body_text,consent) values('No consent','Abstract','Case analysis','Text',false)"),/check constraint/);
 await claim('authenticated',reader);
 assert.equal((await read()).rows.length,1);
 const mine=async(account,before=null,beforeId=null)=>(await q('select public.dd_cr2_my_publications($1,$2,$3) result',[account,before,beforeId])).rows[0].result;
 assert.deepEqual(await mine(reader),[],'Other public authors must not leak into own list');
 await assert.rejects(mine(author),/Account confirmation required/);
 await assert.rejects(mine(reader,null,id),/Invalid publication cursor/);
 await assert.rejects(q("select public.dd_cr2_review($1,'restore','Not moderator',1)",[id]),/Moderator access/);
 await assert.rejects(q("select public.dd_cr2_withdraw($1,'Not author')",[id]),/Withdrawal access/);
 await assert.rejects(q('select public.dd_cr2_moderation_queue()'),/Moderator access/);
 await claim('authenticated',author);
 await assert.rejects(q("select public.dd_cr2_flag($1,'Own work')",[id]),/Cannot flag/);
 await assert.rejects(q("select public.dd_cr2_review($1,'restore','Own work',1)",[id]),/Cannot review/);
 await claim('authenticated',moderator,true);
 await assert.rejects(q('select public.dd_cr2_moderation_queue()'),/Member access/);
 await claim('authenticated',moderator);
 await assert.rejects(submit('Private profile'),/valid public username/);
 await assert.rejects(q("insert into public.dd_cr2_comments(report_id,body_text) values($1,'Private comment')",[id]),/valid public username/);
 assert.deepEqual((await q('select public.dd_cr2_moderation_queue() result')).rows[0].result,[]);
 await assert.rejects(q("select public.dd_cr2_review($1,'restore','Not flagged',1)",[id]),/not pending flag review/);
 await claim('anon');
 assert.equal((await read()).rows[0].status,'published');
 await assert.rejects(q('select author_id from public.dd_cr2_submissions'),/permission denied/);
 await assert.rejects(q('insert into public.dd_cr2_reactions(report_id,reaction) values($1,1)',[id]),/permission denied/);
 await claim('authenticated',reader);
 await q('insert into public.dd_cr2_reactions(report_id,reaction) values($1,1)',[id]);
 await assert.rejects(q('insert into public.dd_cr2_reactions(report_id,reaction) values($1,-1)',[id]),/duplicate key/);
 await q('update public.dd_cr2_reactions set reaction=-1 where report_id=$1',[id]);
 assert.deepEqual((await q('select reaction from public.dd_cr2_reactions where report_id=$1',[id])).rows,[{reaction:-1}]);
 await q("insert into public.dd_cr2_comments(report_id,body_text) values($1,'A constructive comment')",[id]);
 assert.equal((await q('select author_label from public.dd_cr2_comments where report_id=$1',[id])).rows[0].author_label,'ExampleReader');
 await assert.rejects(q("insert into public.dd_cr2_comments(report_id,author_label,body_text) values($1,'ExampleAuthor','Impersonation')",[id]),/permission denied/);
 await assert.rejects(q('select * from public.dd_public_names'),/permission denied/);
 await claim('authenticated',author);
 await q('update public.dd_cr2_reactions set reaction=1 where report_id=$1',[id]);
 assert.deepEqual((await q('select reaction from public.dd_cr2_reactions where report_id=$1',[id])).rows,[{reaction:-1}]);
 await claim('anon');
 assert.equal((await q('select body_text from public.dd_cr2_comments')).rows.length,1);
 await assert.rejects(q('select member_id from public.dd_cr2_comments'),/permission denied/);
 await assert.rejects(q("select public.dd_cr2_flag($1,'Guest report')",[id]),/permission denied/);
 await claim('authenticated',reader,true);
 await assert.rejects(q("select public.dd_cr2_flag($1,'Anonymous session')",[id]),/Member access/);
 const reporters=[reader,...Array.from({length:4},(_,i)=>'00000000-0000-4000-8000-00000000000'+(i+1))];
 for(let i=0;i<reporters.length;i++){
  await claim('authenticated',reporters[i]);
  const flag=()=>q("select public.dd_cr2_flag($1,'Review this sample') result",[id]);
  assert.deepEqual((await flag()).rows[0].result,{accepted:true,hidden:i===4});
  if(i===0)assert.deepEqual((await flag()).rows[0].result,{accepted:false,hidden:false});
  await claim('anon');
  assert.equal((await read()).rows.length,i===4?0:1);
 }
 assert.equal((await q('select reaction from public.dd_cr2_reactions')).rows.length,0);
 assert.equal((await q('select body_text from public.dd_cr2_comments')).rows.length,0);
 await claim('authenticated',reader);
 await assert.rejects(q('select * from dd_cr2_private.flags'),/permission denied/);
 await assert.rejects(q("insert into public.dd_cr2_comments(report_id,body_text) values($1,'Hidden')",[id]),/row-level security/);
 await claim('authenticated',moderator);
 const queue=(await q('select public.dd_cr2_moderation_queue() result')).rows[0].result;
 assert.equal(queue[0].id,id);assert.equal(queue[0].review_round,1);assert.equal(queue[0].flag_count,5);assert.equal(queue[0].flag_reasons.length,5);
 await q("select public.dd_cr2_review($1,'restore','Reviewed and restored',1)",[id]);
 await claim('authenticated',reader);
 assert.deepEqual((await q("select public.dd_cr2_flag($1,'New review round') result",[id])).rows[0].result,{accepted:true,hidden:false});
 await claim('anon');
 assert.equal((await read()).rows.length,1,'old flags do not immediately hide restored work');
 await claim('authenticated',reader);
 const revise=()=>q("insert into public.dd_cr2_submissions(title,abstract,category,body_text,consent,revision_of) values('Revised report','Abstract','Case analysis','Revised snapshot',true,$1) returning id,version_no",[id]);
 await assert.rejects(revise(),/own published version/);
 await claim('authenticated',author);
 const rev=(await revise()).rows[0];
 assert.equal(rev.version_no,2);
 const versions=await mine(author);
 assert.equal(versions.length,2);
 assert.ok(versions.some(r=>r.id===id&&r.has_active_successor));
 assert.ok(versions.some(r=>r.id===rev.id&&r.revision_of===id&&!r.has_active_successor));
 assert.ok(!JSON.stringify(versions).includes(author));
 await assert.rejects(revise(),/duplicate key/);
 await claim('anon');
 assert.equal((await read()).rows.length,2,'valid revision auto-published');
 await assert.rejects(q("select public.dd_cr2_withdraw($1,'Guest')",[id]),/permission denied/);
 await claim('anon');
 assert.equal((await read()).rows.length,2,'old published version remains citable');
 await claim('authenticated',author);
 assert.equal((await q("select public.dd_cr2_withdraw($1,'Author requests removal') result",[rev.id])).rows[0].result,2);
 assert.ok((await mine(author)).every(r=>r.status==='withdrawn'));
 await claim('authenticated',author,true);
 await assert.rejects(mine(author),/Member access/);
 await claim('anon');
 await assert.rejects(mine(author),/permission denied/);
 await db.exec('reset role');
 assert.equal((await q("select count(*)::int count from dd_cr2_private.audit")).rows[0].count,3);
 await claim('authenticated',reader);
 await assert.rejects(q('select * from dd_cr2_private.audit'),/permission denied/);
 await claim('anon');
 assert.equal((await read()).rows.length,0);
 assert.equal((await q('select reaction from public.dd_cr2_reactions')).rows.length,0);
 assert.equal((await q('select body_text from public.dd_cr2_comments')).rows.length,0);
 // One request token can create at most one report, including after withdrawal.
 const token='00000000-0000-4000-8000-000000000099';
 const attempt=(account,body='Reviewed copy')=>q("insert into public.dd_cr2_submissions(request_token,expected_account,title,abstract,category,body_text,consent) values($1,$2,'Retry fixture','Summary','Case analysis',$3,true) returning id",[token,account,body]);
 await assert.rejects(attempt(author),/permission denied/);
 await claim('authenticated',reader);
 await assert.rejects(attempt(author),/Invalid submission identity or status/);
 await claim('authenticated',author);
 const first=(await attempt(author)).rows[0].id;
 const reviewed={title:'Retry fixture',abstract:'Summary',category:'Case analysis',body_text:'Reviewed copy',references_text:'',consent:true};
 const lookup=async(account=author,request=token,copy=reviewed)=>(await q('select dd_cr2_private.lookup_receipt($1,$2,$3::jsonb) result',[request,account,JSON.stringify(copy)])).rows[0].result;
 const receipt=status=>({id:first,status,version_no:1});
 assert.deepEqual(await lookup(),receipt('published'));
 assert.deepEqual(await lookup(),receipt('published'),'repeat lookup does not submit again');
 assert.equal(await lookup(author,'00000000-0000-4000-8000-000000000098'),null);
 assert.equal(await lookup(author,null),null);
 assert.equal(await lookup(author,token,{...reviewed,body_text:'Changed copy'}),null);
 assert.equal(await lookup(author,token,{...reviewed,consent:false}),null);
 assert.equal(await lookup(author,token,{...reviewed,privateNote:'Not part of the reviewed copy'}),null);
 assert.equal(await lookup(author,token,null),null);
 await assert.rejects(lookup(null),/Account confirmation required/);
 await assert.rejects(lookup(reader),/Account confirmation required/);
 await assert.rejects(attempt(author),/duplicate key/);
 await assert.rejects(attempt(author,'Changed copy'),/duplicate key/);
 await assert.rejects(q('select request_token from public.dd_cr2_submissions'),/permission denied/);
 await assert.rejects(q('select expected_account from public.dd_cr2_submissions'),/permission denied/);
 await assert.rejects(q('update public.dd_cr2_submissions set request_token=$1 where id=$2',[token,first]),/permission denied/);
 assert.equal((await read()).rows.filter(x=>x.title==='Retry fixture').length,1);
 await claim('authenticated',reader);
 await assert.rejects(lookup(author),/Account confirmation required/);
 assert.equal(await lookup(reader),null,'another member cannot reconcile even with the token and public text');
 await assert.rejects(attempt(reader),/duplicate key/);
 await claim('authenticated',moderator);
 assert.equal(await lookup(moderator),null,'moderator cannot read someone else’s receipt');
 await claim('authenticated',author,true);
 await assert.rejects(lookup(),/Member access required/);
 await claim('authenticated');
 await assert.rejects(lookup(),/Member access required/);
 await claim('anon');
 await assert.rejects(lookup(),/permission denied/);
 for(const reporter of reporters){
  await claim('authenticated',reporter);
  await q("select public.dd_cr2_flag($1,'Receipt status fixture')",[first]);
 }
 await claim('authenticated',author);
 assert.deepEqual(await lookup(),receipt('flagged'));
 await claim('authenticated',moderator);
 await q("select public.dd_cr2_review($1,'restore','Receipt test restoration',1)",[first]);
 // Identical reporting reasons in a later round must not authorise a stale decision.
 for(const reporter of reporters){
  await claim('authenticated',reporter);
  await q("select public.dd_cr2_flag($1,'Receipt status fixture')",[first]);
 }
 await claim('authenticated',moderator);
 const newRound=(await q('select public.dd_cr2_moderation_queue() result')).rows[0].result.find(x=>x.id===first);
 assert.equal(newRound.review_round,2);
 await assert.rejects(q("select public.dd_cr2_review($1,'reject','Stale prior round',1)",[first]),/Review round changed/);
 await assert.rejects(q("select public.dd_cr2_review($1,'restore','Missing round',null)",[first]),/Review round changed/);
 await assert.rejects(q("select public.dd_cr2_review($1,'restore','Old endpoint')",[first]),/does not exist/);
 await q("select public.dd_cr2_review($1,'restore','Correct new round',2)",[first]);
 await claim('authenticated',author);
 assert.deepEqual(await lookup(),receipt('published'));
 await q("select public.dd_cr2_withdraw($1,'Test withdrawal')",[first]);
 assert.deepEqual(await lookup(),receipt('withdrawn'),'receipt status is current, not a claim of public visibility');
 await assert.rejects(attempt(author),/duplicate key/);
 await claim('authenticated',reader);
 assert.equal(await lookup(reader),null);
 await claim('anon');
 assert.equal((await read()).rows.length,0);
 await db.exec('reset role');
 assert.equal((await q('select count(*)::int count from public.dd_cr2_submissions where request_token=$1',[token])).rows[0].count,1);
 assert.equal((await q("select count(*)::int count from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on p.pronamespace=n.oid where n.nspname='public' and p.proname='dd_cr2_lookup_receipt'")).rows[0].count,0);
 // Seed older fictional versions through the actual draft trigger as the
 // disposable database owner; dates are historical so no daily cap is bypassed.
 await claim('authenticated',author);await db.exec('reset role');
 await q("insert into public.dd_cr2_submissions(title,abstract,category,body_text,consent,created_at) select 'Historical fixture '||g,'Summary','Case analysis','Fictional older text',true,now()-interval '10 days'-(g||' days')::interval from generate_series(1,22) g");
 await claim('authenticated',author);
 const firstPage=await mine(author);assert.equal(firstPage.length,21);
 const page2=await mine(author,firstPage[19].created_at,firstPage[19].id);
 assert.equal(page2.length,5);assert.equal(page2[0].id,firstPage[20].id);
 assert.ok(!page2.some(r=>firstPage.slice(0,20).some(p=>p.id===r.id)));
 await claim('authenticated',reader);assert.deepEqual(await mine(reader),[]);
 // Emergency hold: targeted exact version, separate from the five-flag threshold.
 const emergencyId=firstPage.find(x=>x.status==='published').id;
 const target=async(account=moderator,id=emergencyId)=>(await q('select public.dd_cr2_emergency_target($1,$2) result',[id,account])).rows[0].result;
 const hold=async(round=1,reason='Urgent fictional privacy concern',account=moderator,id=emergencyId)=>(await q('select public.dd_cr2_emergency_hide($1,$2,$3,$4) result',[id,account,round,reason])).rows[0].result;
 const emergencyQueue=async()=>(await q('select public.dd_cr2_moderation_queue() result')).rows[0].result;
 await assert.rejects(target(),/Moderator access/);await assert.rejects(hold(),/Moderator access/);
 await q('insert into public.dd_cr2_reactions(report_id,reaction) values($1,1)',[emergencyId]);
 await q("insert into public.dd_cr2_comments(report_id,body_text) values($1,'Emergency fixture comment')",[emergencyId]);
 await claim('anon');await assert.rejects(target(),/permission denied/);await assert.rejects(hold(),/permission denied/);
 await claim('authenticated',moderator,true);await assert.rejects(target(),/Member access/);await assert.rejects(hold(),/Member access/);
 await claim('authenticated',author);assert.equal(await target(author),null);await assert.rejects(hold(1,'Own publication',author),/Cannot hold/);
 await claim('authenticated',moderator);
 const exact=await target();assert.deepEqual(Object.keys(exact).sort(),['id','title','author_label','abstract','category','version_no','review_round','created_at'].sort());
 assert.equal(exact.review_round,1);await assert.rejects(target(reader),/Account confirmation/);
 await assert.rejects(hold(1,'Urgent reason',reader),/Account confirmation/);await assert.rejects(hold(1,'short'),/Emergency reason/);
 await assert.rejects(hold(2),/Review round changed/);await assert.rejects(hold(null),/Review round changed/);
 assert.equal(await hold(),true);assert.equal(await target(),null);await assert.rejects(hold(),/not publicly available/);
 const emergencyCase=(await emergencyQueue())[0];assert.equal(emergencyCase.id,emergencyId);assert.equal(emergencyCase.flag_count,0);
 assert.deepEqual(emergencyCase.flag_reasons,[]);assert.equal(emergencyCase.emergency_reason,'Urgent fictional privacy concern');
 await claim('anon');
 assert.ok(!(await read()).rows.some(x=>x.id===emergencyId));assert.ok((await read()).rows.length>0,'Only target hidden');
 assert.equal((await q('select reaction from public.dd_cr2_reactions where report_id=$1',[emergencyId])).rows.length,0);
 assert.equal((await q('select body_text from public.dd_cr2_comments where report_id=$1',[emergencyId])).rows.length,0);
 await claim('authenticated',reader);
 await assert.rejects(q("insert into public.dd_cr2_comments(report_id,body_text) values($1,'Late comment')",[emergencyId]),/row-level security/);
 await claim('authenticated',moderator);await q("select public.dd_cr2_review($1,'restore','Reviewed hold',1)",[emergencyId]);assert.equal((await target()).review_round,2);
 await assert.rejects(hold(1),/Review round changed/);
 await claim('authenticated',reader);assert.deepEqual((await q("select public.dd_cr2_flag($1,'First member report') result",[emergencyId])).rows[0].result,{accepted:true,hidden:false});
 await claim('authenticated',moderator);assert.equal(await hold(2,'Second urgent concern'),true);
 const nextHold=(await emergencyQueue())[0];assert.equal(nextHold.flag_count,1);assert.equal(nextHold.review_round,2);assert.equal(nextHold.emergency_reason,'Second urgent concern');
 await assert.rejects(q("select public.dd_cr2_review($1,'restore','Old decision',1)",[emergencyId]),/Review round changed/);
 await q("select public.dd_cr2_review($1,'reject','Review complete',2)",[emergencyId]);
 assert.ok(!(await emergencyQueue()).some(x=>x.id===emergencyId));
 await db.exec('reset role');
 assert.deepEqual((await q("select review_round,reason from dd_cr2_private.audit where report_id=$1 and action='emergency_hide' order by review_round",[emergencyId])).rows,[{review_round:1,reason:'Urgent fictional privacy concern'},{review_round:2,reason:'Second urgent concern'}]);
 await q('delete from public.dd_forum_owner_admins where user_id=$1',[moderator]);
 await claim('authenticated',moderator);await assert.rejects(target(),/Moderator access/);await assert.rejects(hold(2),/Moderator access/);
 console.log('PASS emergency hold owner-only permissions, exact account/round, zero flags, public read/engagement denial, private audit, fresh round and owner revocation');
 // Engagement abuse controls: isolate a fresh fictional member and visible version.
 const limited='d63ad9e2-dbc4-4d5a-904b-dc6a92d3ca5c';
 await db.exec('reset role');
 await q("insert into public.dd_public_names values($1,'RateTestMember',true)",[limited]);
 const visibleId=firstPage.find(x=>x.status==='published'&&x.id!==emergencyId).id;
 await claim('authenticated',limited);
 const writeComment=body=>q("insert into public.dd_cr2_comments(report_id,body_text) values($1,$2) returning id",[visibleId,body]);
 const putReaction=()=>q("insert into public.dd_cr2_reactions(report_id,reaction) values ($1,1)",[visibleId]);
 const patchReaction=()=>q("update public.dd_cr2_reactions set reaction=-reaction where report_id=$1",[visibleId]);
 const clearReaction=()=>q("delete from public.dd_cr2_reactions where report_id=$1",[visibleId]);
 await assert.rejects(writeComment('   \n  '),/Invalid comment text/);
 const firstComment=(await writeComment('Fictional  comment')).rows[0].id;
 await assert.rejects(writeComment('  FICTIONAL\ncomment '),/Repeated comment/);
 for(let i=0;i<4;i++)await writeComment('Distinct burst fixture '+i);
 await assert.rejects(writeComment('Sixth burst'),/Comment limit reached/);
 // Backdate only the disposable fixture as database owner, then test the rolling day.
 await db.exec('reset role');await q("update public.dd_cr2_comments set created_at=clock_timestamp()-interval '11 minutes' where member_id=$1",[limited]);
 for(let batch=0;batch<3;batch++){
  await claim('authenticated',limited);
  for(let i=0;i<5;i++)await writeComment('Rolling day fixture '+batch+'-'+i);
  await db.exec('reset role');await q("update public.dd_cr2_comments set created_at=clock_timestamp()-interval '11 minutes' where member_id=$1",[limited]);
 }
 await claim('authenticated',limited);await assert.rejects(writeComment('Twenty first daily'),/Comment limit reached/);
 await db.exec('reset role');await q("update public.dd_cr2_comments set created_at=clock_timestamp()-interval '25 hours' where member_id=$1",[limited]);
 await claim('authenticated',limited);await writeComment('New rolling day allowed');
 await putReaction();
 for(let i=0;i<11;i++)await patchReaction();
 await assert.rejects(patchReaction(),/Reaction limit reached/);
 await clearReaction();await assert.rejects(putReaction(),/Reaction limit reached/);
 // Reset burst only by backdating the private quota fixture, preserve day count.
 for(let batch=0;batch<4;batch++){
  await db.exec('reset role');await q("update dd_cr2_private.reaction_quota set burst_started=clock_timestamp()-interval '2 minutes' where member_id=$1",[limited]);
  await claim('authenticated',limited);
  if(batch===0){await putReaction();for(let i=0;i<11;i++)await patchReaction();}
  else for(let i=0;i<12;i++)await patchReaction();
 }
 await db.exec('reset role');await q("update dd_cr2_private.reaction_quota set burst_started=clock_timestamp()-interval '2 minutes' where member_id=$1",[limited]);
 await claim('authenticated',limited);await assert.rejects(patchReaction(),/Reaction limit reached/);
 await assert.rejects(q('select * from dd_cr2_private.reaction_quota'),/permission denied/);
 await clearReaction();
 await db.exec('reset role');await q("update dd_cr2_private.reaction_quota set window_started=clock_timestamp()-interval '25 hours' where member_id=$1",[limited]);
 await claim('authenticated',limited);await putReaction();
 // Target only a comment; ordinary members (including its author) cannot use the owner RPC.
 const cTarget=async(account=moderator)=>(await q('select public.dd_cr2_comment_target($1,$2) result',[firstComment,account])).rows[0].result;
 const cRemove=async(report=visibleId,account=moderator,reason='Fictional comment removal')=>(await q('select public.dd_cr2_comment_remove($1,$2,$3,$4) result',[firstComment,report,account,reason])).rows[0].result;
 await assert.rejects(cTarget(limited),/Moderator access/);await assert.rejects(cRemove(visibleId,limited),/Moderator access/);
 await claim('anon');await assert.rejects(cTarget(),/permission denied/);await assert.rejects(cRemove(),/permission denied/);
 await db.exec('reset role');await q('insert into public.dd_forum_owner_admins values($1)',[moderator]);
 await claim('authenticated',moderator,true);await assert.rejects(cTarget(),/Member access/);
 await claim('authenticated',moderator);const cp=await cTarget();
 assert.deepEqual(Object.keys(cp).sort(),['id','report_id','title','author_label','body_text','created_at'].sort());assert.equal(cp.report_id,visibleId);
 await assert.rejects(cRemove(emergencyId),/Comment is not available/);await assert.rejects(cRemove(visibleId,reader),/Account confirmation/);
 await assert.rejects(cRemove(visibleId,moderator,'short'),/Comment moderation reason/);
 assert.equal(await cRemove(),true);assert.equal(await cTarget(),null);await assert.rejects(cRemove(),/Comment is not available/);
 await claim('anon');assert.ok((await read()).rows.some(x=>x.id===visibleId));assert.equal((await q("select id from public.dd_cr2_comments where id=$1",[firstComment])).rows.length,0);
 assert.ok((await q("select id from public.dd_cr2_comments where report_id=$1",[visibleId])).rows.length>0);
 await db.exec('reset role');assert.equal((await q("select count(*)::int count from dd_cr2_private.audit where action='comment_remove' and comment_id=$1",[firstComment])).rows[0].count,1);
 console.log('PASS comment duplicate/burst/day limits, reaction burst/day limits, clear even at limit, private counters, owner-only targeted comment removal/audit and unaffected article');
 console.log('PASS private author projection, own statuses, revision links, bounded keyset pagination and denied cross-account/guest access');
 console.log('PASS private read-only exact-copy receipt reconciliation, current visibility, account isolation and no public API wrapper');
 console.log('PASS request-token uniqueness, account binding, private tokens and no replay after withdrawal');
 console.log('PASS server-derived public usernames, impersonation rejection, private-profile protection, automatic publication, five unique flags, duplicate/self/guest protection, hidden comments and reactions, moderator restoration, fresh review round, owned revisions and whole-chain withdrawal');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.close());
