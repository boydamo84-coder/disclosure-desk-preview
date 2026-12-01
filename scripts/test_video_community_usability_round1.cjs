'use strict';
// Browser fixture only; every external request is blocked. Synthetic records never leave Chromium.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),root=path.resolve('.release-staging/public-site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
const fixture=()=>{
 const id=n=>'a1100000-0000-4000-8000-'+String(n).padStart(12,'0'),uid=id(1),sid=id(2),pair=id(3),dt='2026-11-30T13:00:00Z',user=location.search.includes('member=1')?{id:uid,is_anonymous:false}:null;
 const subject={id:sid,title:'Fixture evidence',description:'Local browser fixture',topic:'Research',thread_count:26};
 const rows=Array.from({length:26},(_,i)=>({id:id(10+i),section_id:sid,section_title:subject.title,title:'Fixture post '+i,body:'Synthetic source '+i,created_at:dt,author_name:'Researcher',is_mine:false,post_tone:i%2?'fun':'serious',likes:3,dislikes:0,my_vote:0,reply_count:i===0?1:0,total_count:26}));
 const replies=[{id:id(80),author_name:'Fixture author',body:'First fixture reply',created_at:dt}];
 const messages=[{message_id:id(90),mine:false,body:'Research source https://example.invalid/test. Other text. javascript:alert(1)',sent_at:dt}];
 let unread=1;
 const ok=data=>Promise.resolve({data,error:null}),chain=new Proxy({}, {get:(_,key)=>key==='then'?(a,b)=>ok([]).then(a,b):()=>chain});
 window.supabase={createClient:()=>({auth:{getUser:()=>ok({user}),getSession:()=>ok({session:user?{user}:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:()=>chain,rpc:(name,a={})=>{
 if(name==='dd_discussions_sections')return ok([subject]);
 if(name==='dd_discussions_global_feed')return ok(rows.slice(a.p_offset,a.p_offset+a.p_limit).map(r=>({...r,total_count:rows.length})));
 if(name==='dd_discussions_threads_v2'||name==='dd_discussions_threads')return ok(rows);
 if(name==='dd_discussions_thread_v2')return ok(rows.filter(r=>r.id===a.p_thread_id));
 if(name==='dd_discussions_replies')return ok(replies);
 if(name==='dd_discussions_vote'){const r=rows.find(r=>r.id===a.p_id);r.likes+=Number(a.p_value===1)-Number(r.my_vote===1);r.my_vote=a.p_value;return ok(true)}
 if(name==='dd_discussions_reply'){replies.push({id:id(81),author_name:'Fixture member',body:a.p_body,parent_id:a.p_parent_id,created_at:dt});return ok(true)}
 if(name==='dd_chat_my_pairs')return ok([{pair_id:pair,status:'accepted',other_username:'FixtureResearcher',unread_count:unread}]);
 if(name==='dd_chat_history')return ok(messages);
 if(name==='dd_chat_mark_read'){unread=0;return ok(true)}
 if(name==='dd_chat_send_message'){messages.unshift({message_id:id(91),mine:true,body:a.p_body,sent_at:dt});return ok(true)}
 return ok([]);
 }})};
};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
try{for(const width of [320,393,1280]){const ctx=await b.newContext({viewport:{width,height:852},serviceWorkers:'block'}),p=await ctx.newPage();
 await ctx.addInitScript(fixture);
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='localhost'||r.request().method()!=='GET')return r.abort();const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404});return r.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'application/octet-stream'})});
 const navigate=async q=>{await p.goto('http://localhost/?'+q,{waitUntil:'domcontentloaded'});await p.waitForTimeout(400)};
 await navigate('dd_tab=discussionsPage&member=1');await p.locator('#ddForumGlobalLoadMore').click();await p.waitForFunction(()=>document.querySelectorAll('#ddForumGlobalFeed .dd-forum-post-card').length===20);
 await p.locator('#ddForumLoadedSearch').fill('Fixture post 5');assert.equal(await p.locator('#ddForumGlobalFeed .dd-forum-post-card').count(),1);await p.locator('#ddForumLoadedSearch').fill('');
 await p.locator('#ddForumFeedCreate').click();assert(await p.locator('#ddForumPostSubject').isVisible());await p.keyboard.press('Escape');
 await p.locator('#ddForumGlobalFeed .dd-forum-title').first().click();await p.locator('#ddForumReplyPane').waitFor({state:'visible'});
 await p.locator('#ddForumReplyContent .dd-forum-vote').first().click();await p.waitForFunction(()=>document.querySelector('#ddForumReplyContent .dd-forum-vote').textContent.includes('4'));
 await p.locator('#ddForumReplyCreate textarea').fill('Synthetic new reply');await p.locator('#ddForumReplyCreate button[type=submit]').click();await p.waitForFunction(()=>document.querySelector('#ddForumReplyContent .dd-forum-comments-action').textContent.includes('2'));
 await p.locator('#ddForumBackThreads').click();assert.equal(await p.locator('#ddForumGlobalFeed .dd-forum-post-card').count(),20);
 await navigate('dd_tab=chatPage');await p.locator('#ddChatNew').click();assert(await p.locator('#ddChatSignIn').isVisible());assert(!(await p.locator('.dd-chat-start').isVisible()));
 await navigate('dd_tab=chatPage&member=1');await p.locator('.dd-chat-person').first().click();await p.locator('.dd-chat-history a').waitFor({state:'visible'});assert.equal(await p.locator('.dd-chat-history a').count(),1);assert.equal(await p.locator('.dd-chat-history a').getAttribute('href'),'https://example.invalid/test');
 assert((await p.locator('.dd-chat-history a').getAttribute('rel')).includes('noopener'));
 await p.locator('.dd-chat-history-tools input').fill('no-match');assert.equal(await p.locator('.dd-chat-history .dd-chat-bubble:visible').count(),0);await p.locator('.dd-chat-history-tools input').fill('');
 await p.locator('.dd-chat-compose textarea').fill('Synthetic local message');if(width<500){await p.setViewportSize({width,height:552});await p.waitForTimeout(150);await p.setViewportSize({width,height:852})}
 await p.locator('.dd-chat-compose .dd-chat-send').click();await p.waitForFunction(()=>document.querySelector('.dd-chat-history')?.textContent.includes('Synthetic local message'));
 await p.locator('.dd-chat-back').click();assert(await p.locator('.dd-chat-person').first().isVisible());
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 console.log('PASS discussion and chat '+width+': loaded search, global composer, vote/reply counts, back pagination, guest gate, safe links, message search, send and return');await ctx.close();}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
