'use strict';
// Replays read-only policy/schema/grant metadata into an isolated PostgreSQL WASM
// runtime. Never connects to Supabase. The metadata snapshot stays private/local.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {PGlite}=require(process.env.DD_PGLITE_MODULE||'@electric-sql/pglite');
if(!process.env.DD_ISOLATION_METADATA)throw Error('Supply a private, metadata-only snapshot');
const {columns,policies,helpers,rpc}=JSON.parse(fs.readFileSync(process.env.DD_ISOLATION_METADATA,'utf8'));
const db=new PGlite(),q=(x,params)=>db.query(x,params),exec=x=>db.exec(x),quote=x=>'"'+x.replaceAll('"','""')+'"';
const A='00000000-0000-4000-8000-000000000001',B='00000000-0000-4000-8000-000000000002',C='00000000-0000-4000-8000-000000000003',G='00000000-0000-4000-8000-000000000004',D='00000000-0000-4000-8000-000000000010',E='00000000-0000-4000-8000-000000000011';
let passed=0;const pass=s=>{passed++;console.log('PASS SQL isolation '+s)};
async function role(r,id,guest=false){await exec('reset role;');await q("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id||null,is_anonymous:guest,role:r})]);await exec('set role '+r+';');}
async function denied(sql){try{await q(sql);}catch(e){return;}throw Error('Expected denial: '+sql);}
async function notVisible(table,idcol,id){
 try{assert.equal((await q("select * from public."+table+" where "+idcol+"='"+id+"'")).rows.length,0,table);}catch(e){if(e.code!=='42501')throw e;}
}
(async()=>{
 await exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth; grant usage on schema auth to anon, authenticated,service_role;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 grant execute on all functions in schema auth to anon,authenticated,service_role;
 create schema dd_cr_private; grant usage on schema dd_cr_private to authenticated;
 create table dd_cr_private.pilot_members(user_id uuid,active boolean);
 insert into dd_cr_private.pilot_members values ('${A}',true),('${B}',true);
 grant usage on schema public to anon,authenticated,service_role;`);
 for(const tn of [...new Set(columns.map(c=>c.table_name))]){
  const cs=columns.filter(c=>c.table_name===tn);
  await exec('create table public.'+quote(tn)+' ('+cs.map(c=>quote(c.column_name)+' '+c.type+(c.default_expr?' default '+c.default_expr:'')+(c.not_null?' not null':'')).join(',')+'); alter table public.'+quote(tn)+' enable row level security;');
  for(const [prefix,r] of [['member','authenticated'],['anon','anon']]){
   for(const op of ['select','insert','update']){
    const names=cs.filter(c=>c[prefix+'_'+op]).map(c=>quote(c.column_name));
    if(names.length)await exec('grant '+op+' ('+names.join(',')+') on public.'+quote(tn)+' to '+r);
   }
   if(cs[0][prefix+'_delete'])await exec('grant delete on public.'+quote(tn)+' to '+r);
  }
 }
 for(const h of helpers){await exec(h.body);if(h.schema==='dd_cr_private')await exec('grant execute on function dd_cr_private.is_pilot() to authenticated;');else await exec('revoke all on function public.dd_android_tester_apply(text,text,text,boolean,boolean) from public,anon,authenticated; grant execute on function public.dd_android_tester_apply(text,text,text,boolean,boolean) to service_role;');}
 for(const p of policies){
  const rs=p.roles.slice(1,-1).split(',').map(quote).join(',');
  await exec('create policy '+quote(p.policyname)+' on public.'+quote(p.tablename)+' as '+p.permissive+' for '+p.cmd+' to '+rs+(p.qual?' using ('+p.qual+')':'')+(p.with_check?' with check ('+p.with_check+')':''));
 }
 for(const f of rpc){await exec(f.body);await exec('revoke all on function public.'+f.name+'('+f.args+') from public,anon,authenticated; grant execute on function public.'+f.name+'('+f.args+') to authenticated;');}
 await exec(`insert into public.investigation_boards(id,user_id,name) values ('${D}','${A}','Fixture A'),('${E}','${B}','Fixture B');
 insert into public.research_documents(id,user_id,title) values ('${D}','${A}','Fixture A'),('${E}','${B}','Fixture B');
 insert into public.dd_r3_private_notebooks(owner_user_id,encrypted_envelope,generation) values ('${A}','{}','fixture-a'),('${B}','{}','fixture-b');
 insert into public.dd_cr_drafts(id,author_id,title) values ('${D}','${A}','Fixture A'),('${E}','${B}','Fixture B');
 insert into public.dd_chat_pairs(id,inviter_id,invitee_id,initial_preview,status) values ('${D}','${A}','${C}','Synthetic private chat','accepted');
 insert into public.dd_chat_messages(id,pair_id,author_id,body) values ('${E}','${D}','${A}','Synthetic private message');`);
 for(const [table,idcol,id] of [['investigation_boards','id',D],['research_documents','id',D],['dd_r3_private_notebooks','owner_user_id',A],['dd_cr_drafts','id',D]]){
  await role('authenticated',A);assert.equal((await q("select * from "+table+" where "+idcol+"='"+id+"'")).rows.length,1,table+' owner');
  await role('authenticated',B);await notVisible(table,idcol,id);
  await role('authenticated',G,true);await notVisible(table,idcol,id);
  await role('anon',null);await notVisible(table,idcol,id);pass(table+' owner allowed, other member/guest/anonymous denied');
 }
 await role('authenticated',B);
 assert.equal((await q("update investigation_boards set name='cross-account' where id='"+D+"' returning id")).rows.length,0);
 assert.equal((await q("delete from investigation_boards where id='"+D+"' returning id")).rows.length,0);
 await denied("insert into investigation_boards(user_id,name) values ('"+A+"','spoof')");
 await denied("select * from research_save_document('"+D+"',1,'cross-account','{}'::jsonb)");
 assert.equal((await q("delete from dd_cr_drafts where id='"+D+"' returning id")).rows.length,0);
 pass('other member cannot mutate board, draft or private document through tested routes');
 await denied("select * from dd_chat_history('"+D+"',10)");
 await denied("select dd_chat_send_message('"+D+"','unauthorised synthetic')");
 assert.equal((await q("select dd_chat_mark_read('"+D+"','"+E+"') as ok")).rows[0].ok,false);
 await denied('select * from dd_chat_report_queue(10)');
 assert.equal((await q('select dd_discussions_is_owner() as yes')).rows[0].yes,false);
 assert.equal((await q('select dd_is_comment_moderator() as yes')).rows[0].yes,false);
 pass('private chat history/send/read marker and admin/moderator checks deny non-participant');
 for(const [r,id,guest] of [['anon',null,false],['authenticated',B,false],['authenticated',G,true]]){
  await role(r,id,guest);await denied('select * from dd_android_tester_applications');
  await denied("select dd_android_tester_apply('fixture@example.invalid','','',true,true)");
 }
 pass('tester records and privileged intake RPC denied to all ordinary roles');
 await role('authenticated',A);
 assert.equal((await q("select * from dd_chat_history('"+D+"',10)")).rows.length,1);
 assert.equal((await q("update investigation_boards set name='owner update' where id='"+D+"' returning id")).rows.length,1);
 assert.equal((await q("select * from research_save_document('"+D+"',1,'owner update','{}'::jsonb)")).rows.length,1);
 pass('legitimate owner board update, document save and chat read still work');
 console.log('PASS '+passed+' isolated PostgreSQL checks using sampled live definitions/grants; synthetic records only; no production connection');
})().catch(e=>{console.error(e.message,e.code||'');process.exitCode=1}).finally(()=>db.close());
