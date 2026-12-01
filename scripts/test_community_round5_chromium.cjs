'use strict';
// Browser fixture only; every external request is blocked. Synthetic records never leave Chromium.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),root=path.resolve('.release-staging/public-site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
const fixture=()=>{
 const id=n=>'a1100000-0000-4000-8000-'+String(n).padStart(12,'0'),uid=id(1),sid=id(2),pair=id(3),dt='2026-11-30T13:00:00Z',user=location.search.includes('member=1')?{id:uid,is_anonymous:false}:location.search.includes('member=2')?{id:id(4),is_anonymous:false}:null;
 const subject={id:sid,title:'Fixture evidence',description:'Local browser fixture',topic:'Research',thread_count:26};
 const rows=Array.from({length:26},(_,i)=>({id:id(10+i),section_id:sid,section_title:subject.title,title:'Fixture post '+i,body:'Synthetic source '+i,created_at:dt,author_name:'Researcher',is_mine:false,post_tone:i%2?'fun':'serious',likes:3,dislikes:0,my_vote:0,reply_count:i===0?1:0,total_count:26}));
 const replies=[{id:id(80),author_name:'Fixture author',body:'First fixture reply',created_at:dt}];
 const messages=[{message_id:id(90),mine:false,body:'Research source https://example.invalid/test. Other text. javascript:alert(1)',sent_at:dt}];
 let unread=1;const follows=new Set();let lastAt=dt,reports=[],waitSend=null;
 window.__r5={incoming:()=>{messages.unshift({message_id:id(103),mine:false,body:'Incoming fixture while typing',sent_at:'2026-12-01T13:00:00Z'});lastAt='2026-12-01T13:00:00Z';unread++},reports,holdSend:()=>{waitSend={};waitSend.promise=new Promise(resolve=>waitSend.resolve=resolve)},releaseSend:()=>waitSend.resolve()};
 const ok=data=>Promise.resolve({data,error:null}),chain=new Proxy({}, {get:(_,key)=>key==='then'?(a,b)=>ok([]).then(a,b):()=>chain});
 window.supabase={createClient:()=>({auth:{getUser:()=>ok({user}),getSession:()=>ok({session:user?{user}:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:()=>chain,rpc:(name,a={})=>{
 if(name==='dd_forum_my_follows')return ok([...follows].map(v=>({target_kind:v.split(':')[0],target_id:v.split(':')[1]})));
 if(name==='dd_forum_set_follow'){const key=a.p_kind+':'+a.p_id;if(a.p_follow)follows.add(key);else follows.delete(key);return ok(true)}
 if(name==='dd_forum_updates')return ok([]);
 if(name==='dd_discussions_sections')return ok([subject]);
 if(name==='dd_discussions_global_feed_v3'||name==='dd_discussions_global_feed'){const matched=rows.filter(r=>(!a.p_search||[r.title,r.body,r.section_title].join(' ').toLowerCase().includes(a.p_search.toLowerCase()))&&(!a.p_tone||a.p_tone===r.post_tone));return ok(matched.slice(a.p_offset,a.p_offset+a.p_limit).map(r=>({...r,total_count:matched.length})))}
 if(name==='dd_discussions_threads_v2'||name==='dd_discussions_threads')return ok(rows);
 if(name==='dd_discussions_thread_v2')return ok(rows.filter(r=>r.id===a.p_thread_id));
 if(name==='dd_discussions_replies'||name==='dd_discussions_replies_v2')return ok(replies.map(r=>({...r,total_count:replies.length})));
 if(name==='dd_discussions_vote'){const r=rows.find(r=>r.id===a.p_id);r.likes+=Number(a.p_value===1)-Number(r.my_vote===1);r.my_vote=a.p_value;return ok(true)}
 if(name==='dd_discussions_reply'){replies.push({id:id(81),author_name:'Fixture member',body:a.p_body,parent_id:a.p_parent_id,created_at:dt});return ok(true)}
 if(name==='dd_chat_my_pairs_v2'||name==='dd_chat_my_pairs')return ok([{pair_id:pair,status:'accepted',other_username:'FixtureResearcher',unread_count:unread,last_at:lastAt,last_preview:messages[0].body}]);
 if(name==='dd_chat_history_v2'||name==='dd_chat_history')return ok(messages.filter(m=>!a.p_search||m.body.toLowerCase().includes(a.p_search.toLowerCase())));
 if(name==='dd_chat_mark_read'){unread=0;return ok(true)}
 if(name==='dd_chat_report'){reports.push(a);return ok(true)}
 if(name==='dd_discussions_create_thread_v2')return ok(id(400));
 if(name==='dd_chat_send_message'||name==='dd_chat_send_message_v2'){const send=()=>{messages.unshift({message_id:id(91+messages.length),mine:true,body:a.p_body,sent_at:new Date().toISOString(),quote_body:messages.find(m=>m.message_id===a.p_reply_to_id)?.body});return ok(true)};return waitSend?waitSend.promise.then(send):send()}
 if(name==='dd_chat_change_message'){const m=messages.find(x=>x.message_id===a.p_message_id);if(!m?.mine)return ok(false);m.body=a.p_delete?'[Message deleted]':a.p_body;m.deleted=a.p_delete;return ok(true)}
 return ok([]);
 }})};
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
try{const ctx=await b.newContext({viewport:{width:320,height:640},serviceWorkers:'block',isMobile:true,hasTouch:true}),p=await ctx.newPage();await ctx.addInitScript(fixture);
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost'||r.request().method()!=='GET')return r.abort();const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404});return r.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'application/octet-stream'})});
 const navigate=async q=>{await p.goto('http://localhost/?'+q,{waitUntil:'domcontentloaded'});await p.waitForTimeout(500)};
 const composer=async()=>{await p.locator('#ddForumFeedCreate').click();await p.locator('#ddForumPostDialog').waitFor({state:'visible'})};
 const title=p.locator('#ddForumPostCreate [name=title]'),body=p.locator('#ddForumPostCreate [name=body]');
 await navigate('dd_tab=discussionsPage&member=1');
 const position=await p.evaluate(()=>({titleBottom:document.querySelector('#ddForumGlobalFeed .dd-forum-title').getBoundingClientRect().bottom,dockTop:document.querySelector('nav.nav').getBoundingClientRect().top}));assert(position.titleBottom<=position.dockTop,JSON.stringify(position));console.log('PASS compact mobile first title above dock',position);
 await composer();await title.fill('Private unpublished test A');await body.fill('Unpublished evidence draft');await p.locator('[name=source2]').fill('https://example.invalid/case');await p.reload({waitUntil:'domcontentloaded'});await p.waitForTimeout(500);await composer();assert.equal(await title.inputValue(),'Private unpublished test A');assert.equal(await p.locator('[name=source2]').inputValue(),'https://example.invalid/case');
 await navigate('dd_tab=discussionsPage&member=2');await composer();assert.equal(await title.inputValue(),'');await title.fill('Another account draft');await body.fill('Draft B');
 await navigate('dd_tab=discussionsPage&member=1');await composer();assert.equal(await title.inputValue(),'Private unpublished test A');
 p.once('dialog',d=>d.accept());await p.locator('#ddForumDraftDiscard').click();assert.equal(await title.inputValue(),'');await p.reload({waitUntil:'domcontentloaded'});await p.waitForTimeout(500);await composer();assert.equal(await title.inputValue(),'');await title.fill('Publish fixture');await body.fill('Synthetic public post');await p.locator('#ddForumPostCreate button[type=submit]').click();await p.locator('#ddForumPostDialog').waitFor({state:'hidden'});await p.reload({waitUntil:'domcontentloaded'});await p.waitForTimeout(500);await composer();assert.equal(await title.inputValue(),'');console.log('PASS browser-local account-isolated drafts, reload/discard/publish');
 await navigate('dd_tab=chatPage&member=1');await p.locator('.dd-chat-person').first().click();const field=p.locator('.dd-chat-compose textarea');await field.fill('Still typing my investigation');await field.focus();await field.evaluate(e=>{e.selectionStart=6;e.selectionEnd=12;window.__field=e});
 await p.evaluate(()=>window.__r5.incoming());await p.evaluate(()=>window.DDPrivateChat.refresh());await p.waitForFunction(()=>document.querySelector('.dd-chat-history').textContent.includes('Incoming fixture while typing'));
 assert.equal(await field.inputValue(),'Still typing my investigation');assert(await field.evaluate(e=>e===window.__field&&e===document.activeElement&&e.selectionStart===6&&e.selectionEnd===12));console.log('PASS inbound message preserves exact focused textarea and selection');
 await p.evaluate(()=>window.__r5.holdSend());await p.locator('.dd-chat-compose .dd-chat-send').click();await p.waitForFunction(()=>document.querySelector('.dd-chat-delivery').dataset.state==='pending');await field.fill('Newer unsent draft');await p.evaluate(()=>window.__r5.releaseSend());await p.waitForFunction(()=>document.querySelector('.dd-chat-delivery').dataset.state==='success');assert.equal(await field.inputValue(),'Newer unsent draft');assert((await p.locator('.dd-chat-delivery').textContent()).includes('accepted by server'));console.log('PASS server-confirmed send and concurrent draft retained');
 await p.locator('.dd-chat-bubble-other summary').first().click();await p.locator('.dd-chat-bubble-other').first().getByRole('button',{name:'Report message',exact:true}).click();await p.locator('.dd-chat-report-dialog').waitFor({state:'visible'});await p.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await p.evaluate(()=>window.__r5.reports.length),0);await p.locator('.dd-chat-bubble-other').first().getByRole('button',{name:'Report message',exact:true}).click();await p.getByLabel('Report reason').selectOption('privacy');await p.getByRole('button',{name:'Submit report',exact:true}).click();await p.waitForFunction(()=>window.__r5.reports.length===1);assert.equal(await p.evaluate(()=>window.__r5.reports[0].p_reason),'privacy');await p.waitForFunction(()=>document.activeElement?.matches('.dd-chat-message-menu summary'));console.log('PASS intentional selected-message report with cancellation');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
