/* M34: saved News-article ▲/▼ voting. Different from comment votes.
 * Article identity hashes the SAME stable article key as its comments.
 * Counts never pretend to be saved when the read-only RPC is unavailable.
 */
(()=>{
'use strict';
const cfg=window.DD_COMMUNITY_TEST_CONFIG||{};
const enabled=window.DD_COMMUNITY_FEATURES?.voting===true&&['test','production'].includes(cfg.environment);
let db=null;
const client=()=>db||(db=enabled&&window.supabase?.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}));
const pending=new Map(),mounted=new WeakSet();
let requestTimer=null,statusSequence=0;
const make=(tag,cls,label)=>{const el=document.createElement(tag);el.className=cls;if(label!==undefined)el.textContent=label;return el};
const asNumber=value=>Number.isFinite(Number(value))?Math.max(0,Number(value)):0;
async function hashStory(raw){
 if(typeof raw!=='string'||!raw.startsWith('news:')||raw.length<6||raw.length>180||!globalThis.crypto?.subtle)throw Error('Article identity unavailable');
 const bytes=new TextEncoder().encode(raw);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
function display(item,data){
 if(!item?.isConnected)return;
 const up=item.querySelector('[data-news-vote="1"]');
 const down=item.querySelector('[data-news-vote="-1"]');
 if(!data||!up||!down)return;
 item.dataset.currentVote=String(Number(data.my_vote||0));
 up.textContent='▲ '+asNumber(data.upvotes);
 down.textContent='▼ '+asNumber(data.downvotes);
 up.setAttribute('aria-pressed',String(item.dataset.currentVote==='1'));
 down.setAttribute('aria-pressed',String(item.dataset.currentVote==='-1'));
 item.querySelector('[role=status]').textContent='';
 up.removeAttribute('title');down.removeAttribute('title');
 item.dataset.ready='yes';
 up.disabled=false;down.disabled=false;
}
function fail(item,message){
 if(!item?.isConnected)return;
 item.querySelectorAll('button').forEach(b=>{b.disabled=true;b.title=message;b.textContent=b.dataset.newsVote==='1'?'▲ —':'▼ —';});
 item.querySelector('[role=status]').textContent=message;
 item.dataset.ready='no';
}
function queue(item,key){
 if(!pending.has(key))pending.set(key,new Set());
 pending.get(key).add(item);
 if(requestTimer===null)requestTimer=setTimeout(()=>void refresh(),100);
}
async function refresh(){
 requestTimer=null;
 const c=client();
 const grouped=[...pending.entries()];pending.clear();
 if(!c){for(const [,hosts] of grouped)for(const item of hosts)fail(item,'Voting unavailable');return;}
 // The server explicitly rejects >50 keys per call.
 for(let index=0;index<grouped.length;index+=50){
  const slice=grouped.slice(index,index+50),keys=slice.map(row=>row[0]);
  try{
   // Public summaries are available to guests. A transient connection or
   // upstream failure gets one bounded retry, never an auth/permission bypass.
   let result=await c.rpc('dd_news_article_vote_summary',{p_story_keys:keys});
   if(result.error&&[0,502,503,504].includes(result.status)){
    await new Promise(resolve=>setTimeout(resolve,500));
    result=await c.rpc('dd_news_article_vote_summary',{p_story_keys:keys});
   }
   if(result.error||!Array.isArray(result.data))throw result.error||Error('Invalid summary response');
   const byKey=new Map(result.data.map(row=>[row.story_key,row]));
   for(const [key,hosts] of slice)for(const host of hosts){const row=byKey.get(key);if(row)display(host,row);else fail(host,'Vote totals not confirmed. Reload to retry.');}
  }catch(_){for(const [,hosts] of slice)for(const item of hosts)fail(item,'Vote totals temporarily unavailable. Reload to retry.')}
 }
}
async function mount(node){
 if(mounted.has(node))return;
 mounted.add(node);
 const key=String(node.dataset.newsArticleVotes||'');
 const rail=make('div','dd-news-article-vote-controls');
 const status=make('span','dd-news-vote-status');status.id='dd-news-vote-status-'+(++statusSequence);status.textContent='Checking votes…';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const buttons=[1,-1].map(value=>{
  const btn=make('button','dd-news-article-vote-button',value===1?'▲ …':'▼ …');
  btn.type='button';btn.dataset.newsVote=String(value);
  btn.setAttribute('aria-label',value===1?'Upvote article':'Downvote article');
  btn.setAttribute('aria-pressed','false');btn.setAttribute('aria-describedby',status.id);btn.disabled=true;return btn;
 });
 rail.append(...buttons,status);node.append(rail);
 if(!enabled){fail(node,'Voting not enabled');return;}
 let hash;
 try{hash=await hashStory(key);}catch(_){fail(node,'Article identity unavailable');return;}
 if(!node.isConnected)return;
 node.dataset.voteStoryKey=hash;
 for(const value of [1,-1]){
  buttons[value===1?0:1].onclick=async()=>{
   const c=client();if(!c||node.dataset.ready!=='yes'||buttons.some(btn=>btn.disabled))return;
   const current=Number(node.dataset.currentVote||0),next=current===value?0:value;
   buttons.forEach(btn=>btn.disabled=true);
   try{
    const auth=await c.auth.getUser();
    if(auth.error||!auth.data?.user||auth.data.user.is_anonymous){
     status.textContent='Sign in to vote';return;
    }
    status.textContent='Saving…';
    const {data,error}=await c.rpc('dd_news_article_vote_set',{p_story_key:hash,p_value:next});
    if(error)throw error;
    if(!data||!(Array.isArray(data)?data[0]:data))throw Error('Vote not confirmed');
    display(node,Array.isArray(data)?data[0]:data);
   }catch(_){fail(node,'Vote not confirmed. Reload to check your saved vote before retrying.');}
   finally{if(node.dataset.ready==='yes')buttons.forEach(btn=>btn.disabled=false)}
  };
 }
 queue(node,hash);
}
function scan(){
 document.querySelectorAll('#newsGrid [data-news-article-votes]').forEach(node=>{if(!mounted.has(node))void mount(node)});
}
function init(){
 const grid=document.getElementById('newsGrid');if(!grid)return;
 scan();
 const observer=new MutationObserver(scan);
 observer.observe(grid,{childList:true,subtree:true});
 window.addEventListener('pagehide',event=>{if(event.persisted)return;observer.disconnect();if(requestTimer)clearTimeout(requestTimer)},{once:false});
}
window.DDNewsArticleVotes=Object.freeze({hashStory});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();
})();
