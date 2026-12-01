/* Disclosure Desk: user-consented 1:1 Chat, staged and disabled until
 * separate Supabase backend and real multi-account security QA are approved.
 * No group messaging, no private Boards access, no public LIVE crossover. */
(()=>{'use strict';
const config=window.DD_COMMUNITY_TEST_CONFIG||{},flags=window.DD_COMMUNITY_FEATURES||{};
const enabled=flags.privateChat===true&&['production','test'].includes(config.environment);
const $=id=>document.getElementById(id),mk=(tag,content,cls='')=>{
 const x=document.createElement(tag);if(cls)x.className=cls;if(content!==undefined)x.textContent=String(content);return x};
let db,host,notice,received,accepted,conversation,currentId=null,lastPaintedPairId=null,lastConversationSignature='',ownerId=null,rows=[],epoch=0,identityRevision=0,myUsername='You',drafts=Object.create(null),inviteSection=null,drawerToggle=null,drawerOpen=false,inboxMode='all',previews=Object.create(null),chatViewState=Object.create(null);
let activeHistory=null,activeReport=null;
const client=()=>window.supabase?(db||(db=window.supabase.createClient(config.url,config.publishableKey,
 {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}}))):null;
function say(message){
 if(!notice)return;
 page()?.classList?.toggle?.('dd-chat-guest',!ownerId);
 notice.textContent=String(message);
 notice.hidden=message==='Private chat requests updated.';const sign=$('ddChatSignIn');if(sign)sign.hidden=!!ownerId;
}
function button(target,label,fn){
 const b=mk('button',label,'outline');b.type='button';
 b.onclick=()=>{void fn(b)};target.append(b);return b;
}
function entry(target,text){const p=mk('p',text,'muted small');target.append(p);return p}
function reportReason(){
 const identity=identityRevision,owner=ownerId,origin=document.activeElement;
 if(activeReport?.open)return Promise.resolve(null);
 return new Promise(resolve=>{
  const dialog=mk('dialog',undefined,'dd-chat-report-dialog');activeReport=dialog;
  dialog.setAttribute('aria-labelledby','ddChatReportTitle');
  const heading=mk('h3','Report to moderation');heading.id='ddChatReportTitle';
  const help=mk('p','Choose the reason. Only the selected message or invitation is reported for owner review.','muted small');
  const label=mk('label','Reason');const select=mk('select');select.setAttribute('aria-label','Report reason');
  for(const [value,title] of [['spam','Spam'],['abuse','Abuse'],['privacy','Privacy'],['harassment','Harassment'],['threats','Threats'],['other','Other']]){const opt=mk('option',title);opt.value=value;select.append(opt)}
  label.append(select);const row=mk('div',undefined,'dd-chat-report-actions');
  let chosen=null;button(row,'Cancel',()=>dialog.close());button(row,'Submit report',()=>{chosen=select.value;dialog.close()});
  dialog.append(heading,help,label,row);document.body.append(dialog);
  dialog.addEventListener('close',()=>{if(activeReport===dialog)activeReport=null;dialog.remove();if(origin?.isConnected)origin.focus?.({preventScroll:true});resolve(owner===ownerId&&identity===identityRevision?chosen:null)},{once:true});
  if(!dialog.showModal){dialog.remove();activeReport=null;resolve(null);say('Report dialog unavailable. Please try a supported browser.');return}
  dialog.showModal();select.focus();
 });
}
async function auth(){
 const c=client();if(!c)throw Error('Account service unavailable');
 const {data,error}=await c.auth.getUser();
 if(error||!data?.user||data.user.is_anonymous||data.user.id!==ownerId)
 throw Error('Please sign in again.');
 return c;
}
async function mutate(control,fn,success,feedback){
 const expectedOwner=ownerId,expectedRevision=identityRevision;
 control.disabled=true;
 if(feedback){feedback.textContent='Sending request…';feedback.dataset.state='pending'}
 try{
  const c=await auth();
  // A pending button press must not execute after logout or an A-to-B switch.
  if(!expectedOwner||ownerId!==expectedOwner||identityRevision!==expectedRevision)
   throw Error('Your sign-in changed. Please try again.');
  await fn(c);
  if(ownerId!==expectedOwner||identityRevision!==expectedRevision)return;
  await refresh(true);
  if(ownerId!==expectedOwner||identityRevision!==expectedRevision)return;
  if(feedback){feedback.textContent=success;feedback.dataset.state='success'}
  say(success);
 }catch(e){
  if(ownerId===expectedOwner&&identityRevision===expectedRevision){
   const raw=String(e?.message||'Unable to complete request');
   const message=feedback&&/username unavailable/i.test(raw)
    ?'Username unavailable. Ask the member to save a public username and allow Chat requests in Profile.'
    :raw.slice(0,180);
   if(feedback){feedback.textContent=message;feedback.dataset.state='error'}
   say(message);
  }
 }finally{control.disabled=false}
}
function page(){return $('chatPage')}
function closeDrawer(){
 drawerOpen=false;
 if(host&&typeof host.className==='string')host.className=host.className.replace(/\s*dd-chat-drawer-open\b/g,'');
 drawerToggle?.setAttribute?.('aria-expanded','false');
}
function toggleDrawer(){
 if(!currentId)return;
 drawerOpen=!drawerOpen;
 if(host&&typeof host.className==='string'){
  host.className=host.className.replace(/\s*dd-chat-drawer-open\b/g,'');
  if(drawerOpen)host.className+=' dd-chat-drawer-open';
 }
 drawerToggle?.setAttribute?.('aria-expanded',String(drawerOpen));
}
function renderInbox(){
 const focusPair=document.activeElement?.dataset?.pairId;drawList(accepted,rows.filter(x=>x.status==='accepted'));
 drawList(received,rows.filter(x=>x.status!=='accepted'));
 const unread=rows.filter(x=>x.status==='accepted'&&!x.contact_unavailable&&Number(x.unread_count)>0).length;
 const modes=host?.querySelectorAll?.('[data-dd-inbox-mode]')||[];
 for(const b of modes){const selected=b.dataset.ddInboxMode===inboxMode;b.setAttribute('aria-pressed',String(selected));b.textContent=b.dataset.ddInboxMode==='unread'?'Unread'+(unread?' ('+unread+')':''):'All chats'}if(focusPair)host?.querySelector?.('[data-pair-id="'+String(focusPair).replace(/[^a-zA-Z0-9_-]/g,'')+'"]')?.focus?.({preventScroll:true})
}
function showInbox(){
 const previous=currentId;currentId=null;lastPaintedPairId=null;lastConversationSignature='';activeHistory=null;conversation?.replaceChildren();
 if(conversation){const empty=mk('div',undefined,'dd-chat-empty');empty.append(mk('strong','Your conversations'),mk('p','Choose a chat from the list, or start a new conversation using a public username.'));conversation.append(empty)}
 if(host&&typeof host.className==='string')host.className=host.className.replace(/\s*dd-chat-conversation-open\b/g,'');
 page()?.classList?.remove?.('dd-chat-is-conversation');
 closeDrawer();
 if(accepted&&received)renderInbox();if(previous){const item=host?.querySelector?.('[data-pair-id="'+String(previous).replace(/[^a-zA-Z0-9_-]/g,'')+'"]');item?.focus?.({preventScroll:true})}
}
function goSignIn(){if(typeof window.ddUserNavigateTo==='function')window.ddUserNavigateTo('profilePage');else document.querySelector?.('[data-tab="profilePage"]')?.click?.()}
function newChat(){
 if(!ownerId){say('Sign in or create an account before requesting a private chat.');$('ddChatSignIn')?.focus?.();return}
 showInbox();
 if(inviteSection){
  inviteSection.hidden=false;
  inviteSection.querySelector?.('input')?.focus?.();
 }
}
function clear(){
 ++epoch;++identityRevision;
 if(activeReport?.open)activeReport.close();activeHistory=null;
 rows=[];currentId=null;ownerId=null;page()?.classList?.add?.('dd-chat-guest');myUsername='You';drafts=Object.create(null);previews=Object.create(null);chatViewState=Object.create(null);inboxMode='all';
 showInbox();
 const search=$('ddChatInboxSearch');if(search)search.value='';
 if(inviteSection){
  inviteSection.hidden=true;inviteSection.querySelector?.('form')?.reset?.();
  const detail=inviteSection.querySelector?.('.dd-chat-invite-details');if(detail)detail.hidden=true;
  const feedback=inviteSection.querySelector?.('.dd-chat-request-feedback');if(feedback){feedback.textContent='';feedback.dataset.state=''}
 }
 received?.replaceChildren();accepted?.replaceChildren();conversation?.replaceChildren()
}
function drawList(target,list){
 target.replaceChildren();
 const query=String($('ddChatInboxSearch')?.value||'').trim().toLowerCase();
 const filtered=target===accepted&&inboxMode==='unread'?list.filter(row=>Number(row.unread_count)>0&&!row.contact_unavailable):list;
 const visible=query?filtered.filter(row=>String(row.other_username||'Researcher').toLowerCase().includes(query)):filtered;
 if(target===received){const label=$('ddChatRequestsLabel');if(label)label.textContent='Message requests'+(list.length?' ('+list.length+')':'')}
 if(!visible.length){
  entry(target,query?'No matching conversations.':
   target===accepted?(inboxMode==='unread'?'You’re all caught up.':'No conversations yet. Tap New chat to find a researcher.'):'No pending requests.');
  return;
 }
 for(const row of visible){
  const unread=Math.max(0,Number(row.unread_count)||0);
  const name=row.other_username||'Researcher';
  const status=row.contact_unavailable?'Unavailable':
    row.status==='accepted'?((row.last_preview!=null?(row.last_mine?'You: ':'')+row.last_preview:previews[row.pair_id])||(unread?unread+' unread '+(unread===1?'message':'messages'):'Private conversation')):
    row.status==='pending'?(row.direction==='received'?'Incoming request · tap to respond':'Request sent · awaiting acceptance'):
    'Request closed';
  const item=button(target,name,()=>{closeDrawer();currentId=row.pair_id;if(inviteSection)inviteSection.hidden=true;renderInbox();return openConversation(row,true)});item.dataset.pairId=row.pair_id;
  item.className+=' dd-chat-person'+(row.pair_id===currentId?' is-current':'');
  item.setAttribute('aria-label',name+' · '+status);item.setAttribute('aria-pressed',String(row.pair_id===currentId));
  item.append(mk('small',status+(row.last_at&&!row.contact_unavailable?' · '+new Date(row.last_at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):''),'dd-chat-person-detail'));
  const avatar=mk('span',String(name).trim().charAt(0).toUpperCase()||'R','dd-chat-avatar');
  avatar.setAttribute('aria-hidden','true');item.append(avatar);
   window.DDMemberAvatars?.decorate?.(avatar,name);
  if(unread&&row.status==='accepted'&&!row.contact_unavailable){
   const badge=mk('span',String(unread),'dd-chat-person-count');
   badge.setAttribute('aria-label',unread+' unread messages');item.append(badge);
  }
 }
}
function autoGrow(field){
 // One line at rest, then max three visible lines; beyond this, scroll within textarea.
 if(!field.style||typeof field.scrollHeight!=='number')return;
 field.style.height='auto';
 const height=Math.min(88,Math.max(42,field.scrollHeight));
 field.style.height=height+'px';
 field.style.overflowY=field.scrollHeight>88?'auto':'hidden';
}
function conversationSignature(row){
 return [row.pair_id,row.status,row.direction,row.contact_unavailable,row.unread_count,row.last_at,row.last_preview].join(':');
}
async function refresh(forceConversation=false){
 if(!enabled||!(host?.closest('details')?.open||window.DDChatTab?.isOpen?.()))return;
 let stamp=++epoch;const c=client();if(!c)return;
 try{
  const {data,error}=await c.auth.getUser();
  if(stamp!==epoch)return;
  if(error||!data?.user||data.user.is_anonymous){clear();say('Sign in to use one-to-one Chat.');return}
  if($('ddChatSignIn'))$('ddChatSignIn').hidden=true;
  if(ownerId!==data.user.id){
   clear();ownerId=data.user.id;page()?.classList?.remove?.('dd-chat-guest');stamp=epoch;
   if(typeof c.from==='function'){
    try{const name=await c.from('dd_public_names').select('display_name').eq('user_id',ownerId).maybeSingle();
     if(ownerId===data.user.id&&stamp===epoch)myUsername=String(name?.data?.display_name||'You').slice(0,24);
    }catch(_){}
   }
  }
  let response=await c.rpc('dd_chat_my_pairs_v2');
  if(missingRpc(response.error))response=await c.rpc('dd_chat_my_pairs');

  if(stamp!==epoch||ownerId!==data.user.id)return;
  if(response.error)throw response.error;
  rows=Array.isArray(response.data)?response.data:[];
  renderInbox();
  const active=rows.find(x=>x.pair_id===currentId);
  // Polling must never rebuild the message editor and keyboard when nothing changed.
  // A send/accept action explicitly requests a forced redraw; unread changes redraw as needed.
  if(active&&(forceConversation||conversationSignature(active)!==lastConversationSignature)){
   if(activeHistory?.pairId===currentId&&activeHistory.compatible(active)){
    const updated=await activeHistory.sync(active,forceConversation);
    if(updated&&stamp===epoch)lastConversationSignature=conversationSignature(active);
   }else await openConversation(active);
  }
  else if(currentId&&!active)showInbox();
  else if(!currentId)showInbox();
  if(stamp!==epoch)return;
  say('Private chat requests updated.');
 }catch(e){say('Chat unavailable. '+String(e?.message||'Please retry').slice(0,135))}
}
function missingRpc(error){return error&&(error.code==='PGRST202'||/could not find the function|schema cache/i.test(error.message||''))}
function messageText(value){
 const p=mk('p');const source=String(value||'');const regex=/https?:\/\/[^\s<>"']+/gi;let offset=0;for(const match of source.matchAll(regex)){
  const raw=match[0],url=raw.replace(/[.,;!?\])]+$/,'');let parsed;try{parsed=new URL(url)}catch{continue}
  if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password)continue;
  p.append(document.createTextNode(source.slice(offset,match.index)));
  const a=mk('a',url);a.href=parsed.href;a.target='_blank';a.rel='noopener noreferrer nofollow ugc';a.className='dd-chat-message-link';p.append(a);offset=match.index+url.length;
 }p.append(document.createTextNode(source.slice(offset)));return p
}
async function openConversation(row,fromUser=false){
 const conversationOwner=ownerId,conversationRevision=identityRevision;
 activeHistory=null;
 lastConversationSignature=conversationSignature(row);
 const sameConversation=lastPaintedPairId===row.pair_id;
 const previous=sameConversation?conversation.querySelector?.('.dd-chat-history'):null;
 const composerFocused=sameConversation&&document.activeElement?.matches?.('.dd-chat-compose textarea');
 const scrollTop=previous?.scrollTop||0,nearBottom=!previous||previous.scrollHeight-previous.scrollTop-previous.clientHeight<80;
 lastPaintedPairId=row.pair_id;
 conversation.replaceChildren();
 if(host&&typeof host.className==='string'&&!host.className.includes('dd-chat-conversation-open'))host.className+=' dd-chat-conversation-open';
 page()?.classList?.add?.('dd-chat-is-conversation');
 const heading=mk('div',undefined,'dd-chat-conversation-head');
 const back=button(heading,'←',()=>showInbox());
 back.className+=' dd-chat-back';back.setAttribute('aria-label','Back to chats');
 back.setAttribute('aria-controls','ddChatListDrawer');
 drawerToggle=back;
 const peerName=row.other_username||'Private chat';
 const avatar=mk('span',String(peerName).trim().charAt(0).toUpperCase()||'R','dd-chat-avatar dd-chat-avatar-peer');
 avatar.setAttribute('aria-hidden','true');
 window.DDMemberAvatars?.decorate?.(avatar,peerName);
 const peer=mk('div',undefined,'dd-chat-peer-title');
 peer.append(mk('h4',peerName),mk('small',row.status==='accepted'?'Private conversation':'Chat request'));
 heading.append(avatar,peer);conversation.append(heading);if(fromUser){peer.setAttribute('tabindex','-1');peer.focus?.({preventScroll:true})}
 if(row.status==='pending'){
  const intro=mk('article',undefined,'dd-chat-bubble');
  intro.append(mk('small',row.direction==='sent'?'Your invitation':'Invitation preview'),mk('p',row.initial_preview||''));
  conversation.append(intro);
 }
 const actions=mk('div',undefined,'dd-profile-actions dd-chat-safety-actions');
 if(row.status==='accepted'){
  const menu=mk('details',undefined,'dd-chat-safety-menu');
  const summary=mk('summary','⋮');summary.setAttribute('aria-label','Conversation safety options');
  menu.append(summary,actions);heading.append(menu);
 }else conversation.append(actions);
 const pairId=row.pair_id;
 if(row.status==='pending'){
  if(row.direction==='received'){
   button(actions,'Accept',b=>mutate(b,async c=>{
    const {data,error}=await c.rpc('dd_chat_respond',{p_pair_id:pairId,p_accept:true});
    if(error)throw error;if(data!==true)throw Error('Request unavailable');
   },'Request accepted. Private messaging is now available.'));
   button(actions,'Decline',b=>{
    if(!confirm('Decline this request? No conversation will begin.'))return;
    return mutate(b,async c=>{
     const {data,error}=await c.rpc('dd_chat_respond',{p_pair_id:pairId,p_accept:false});
     if(error)throw error;if(data!==true)throw Error('Request unavailable');
    },'Request declined.');
   });
  }else entry(conversation,'Awaiting the recipient’s decision. No further messages can be sent.');
 }else if(row.status==='declined')entry(conversation,'This invitation was declined or closed.');
 if(row.status==='accepted'){
  const history=mk('div',undefined,'dd-chat-history');history.setAttribute('role','log');
  history.setAttribute('aria-label','Private conversation');
  const tools=mk('div',undefined,'dd-chat-history-tools');
  const state=chatViewState[pairId]||(chatViewState[pairId]={query:'',messages:[],quote:null,modern:true,limit:50});
  const search=mk('input');search.type='search';search.maxLength=120;search.value=state.query;search.placeholder='Search all messages…';search.setAttribute('aria-label','Search all messages in this conversation');
  const count=mk('small','Search this private conversation.','muted small');count.setAttribute('role','status');
  const more=button(tools,'Load older messages',()=>loadHistory(true));more.hidden=true;
  tools.prepend(search);tools.append(count);conversation.append(tools,history);
  let request=0,timer=null;let updateQuote=()=>{};
  const current=()=>currentId===pairId&&ownerId===conversationOwner&&identityRevision===conversationRevision&&history.isConnected!==false;
  function drawHistory(){
   history.replaceChildren();let previousDay='';
   const display=state.modern?state.messages:state.messages.filter(m=>String(m.body||'').toLowerCase().includes(state.query.toLowerCase()));
   if(!display.length)entry(history,state.query?'No matching messages.':'No messages yet. Say hello.');
   for(const m of display.slice().reverse()){
    const sent=m.sent_at?new Date(m.sent_at):null;
    const day=sent&&!Number.isNaN(sent.getTime())?sent.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
    if(day&&day!==previousDay){history.append(mk('div',day,'dd-chat-day'));previousDay=day}
    const item=mk('article',undefined,'dd-chat-bubble '+(m.mine?'dd-chat-bubble-mine':'dd-chat-bubble-other'));item.dataset.ddChatMessageId=String(m.message_id||'');
    item.append(mk('small',m.mine?(myUsername||'You'):(row.other_username||'Researcher')));
    if(m.quote_body)item.append(mk('blockquote','Replying to: '+m.quote_body,'dd-chat-quote'));
    item.append(messageText(m.body||''));
    if(m.sent_at)item.append(mk('small',new Date(m.sent_at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})+(m.edited_at?' · Edited':''),'dd-chat-message-time'));
    const msgTools=mk('details',undefined,'dd-chat-message-menu'),label=mk('summary','⋯');label.setAttribute('aria-label','Message options');msgTools.append(label);
    if(!m.deleted&&state.modern){
     button(msgTools,'Reply',()=>{state.quote={id:m.message_id,body:String(m.body||'').slice(0,240)};updateQuote();conversation.querySelector('.dd-chat-compose textarea')?.focus()});
     if(m.mine){
      if(Date.now()-new Date(m.sent_at).getTime()<900000)button(msgTools,'Edit message',b=>{const v=prompt('Edit your message',m.body);if(v===null||!v.trim()||v.length>2000)return;return mutate(b,async c=>{const r=await c.rpc('dd_chat_change_message',{p_pair_id:pairId,p_message_id:m.message_id,p_body:v,p_delete:false});if(r.error)throw r.error;if(!r.data)throw Error('Edit window has ended.')},'Message edited.')});
      button(msgTools,'Delete message',b=>{if(!confirm('Delete your message for both participants?'))return;return mutate(b,async c=>{const r=await c.rpc('dd_chat_change_message',{p_pair_id:pairId,p_message_id:m.message_id,p_delete:true});if(r.error)throw r.error;if(!r.data)throw Error('Message already unavailable.')},'Message deleted.')});
     }
    }
    if(!m.deleted)button(msgTools,'Copy message',async()=>{try{await navigator.clipboard.writeText(String(m.body||''));say('Message copied.')}catch{say('Copy unavailable. Select the message text to copy.')}});
    button(msgTools,'Report message',async b=>{const reason=await reportReason();if(!reason)return;await mutate(b,async client=>{const {error}=await client.rpc('dd_chat_report',{p_pair_id:pairId,p_reason:reason,p_message_id:m.message_id});if(error)throw error},'Selected message reported for owner review.');
     if(current()&&(!document.activeElement||document.activeElement===document.body||history.contains(document.activeElement))){
      const updated=[...history.querySelectorAll?.('[data-dd-chat-message-id]')||[]].find(el=>el.dataset.ddChatMessageId===String(m.message_id||''));
      (updated?.querySelector('summary')||search).focus?.({preventScroll:true});
     }
    });
    item.append(msgTools);history.append(item);
   }
   count.textContent=state.query?display.length+' matching messages'+(state.modern?' loaded':' in loaded history'):(state.modern?display.length+' messages loaded':'Search limited to loaded history.');
   search.placeholder=state.modern?'Search all messages…':'Search loaded messages…';
   search.setAttribute('aria-label',state.modern?'Search all messages in this conversation':'Search loaded messages in this conversation');
  }
  async function loadHistory(older=false,background=false){
   const mark=++request,query=state.query,oldHeight=history.scrollHeight,oldTop=history.scrollTop;
   const atBottom=oldHeight-oldTop-history.clientHeight<80;
   more.disabled=true;if(!background)count.textContent='Loading messages…';
   try{
    if(row.contact_unavailable)throw Error('Conversation blocked');
    const c=await auth();if(!current())return;
    const limit=older?50:Math.min(100,Math.max(50,state.limit)),cursor=older?state.messages.at(-1)?.message_id:null;
    let result=await c.rpc('dd_chat_history_v2',{p_pair_id:pairId,p_limit:limit,p_before_id:cursor||null,p_search:query});
    let modern=true;if(missingRpc(result.error)){modern=false;result=await c.rpc('dd_chat_history',{p_pair_id:pairId,p_limit:100})}
    if(!current()||mark!==request)return false;
    if(result.error)throw result.error;
    const batch=Array.isArray(result.data)?result.data:[];state.modern=modern;state.messages=older&&modern?[...state.messages,...batch.filter(m=>!state.messages.some(x=>x.message_id===m.message_id))]:batch;state.limit=state.messages.length;
    more.hidden=!modern||batch.length<limit;drawHistory();
    if(older)history.scrollTop=history.scrollHeight-oldHeight+oldTop;
    else if(!query)history.scrollTop=background?(atBottom?history.scrollHeight:oldTop):(nearBottom?history.scrollHeight:scrollTop);
    if(!older&&!query&&batch[0]){previews[pairId]=(batch[0].mine?'You: ':'')+String(batch[0].body||'').replace(/\s+/g,' ').slice(0,100);renderInbox()}
    if(!older&&!query&&batch[0]?.message_id&&Number(row.unread_count)>0&&current()&&document.visibilityState!=='hidden'&&(!background||atBottom)){
     const seen=await c.rpc('dd_chat_mark_read',{p_pair_id:pairId,p_last_message_id:batch[0].message_id});
     if(!seen.error&&seen.data===true&&current()){row.unread_count=0;lastConversationSignature=conversationSignature(row);renderInbox()}
    }
    return true;
   }catch(e){if(current()&&mark===request){if(!background){history.replaceChildren();entry(history,'History unavailable. '+String(e?.message||'').slice(0,100));more.hidden=true}count.textContent=background?'Could not refresh messages. Retrying automatically.':'Unable to load messages.'}return false}
   finally{if(mark===request)more.disabled=false}
  }
  search.addEventListener('input',()=>{state.query=search.value.trim();++request;clearTimeout(timer);timer=setTimeout(()=>loadHistory(),250)});
  await loadHistory();
  if(!current())return;
  const compatible=next=>current()&&row.status===next.status&&row.other_username===next.other_username&&Boolean(row.contact_unavailable)===Boolean(next.contact_unavailable);
  activeHistory={pairId,compatible,sync:async(next,force)=>{
   if(!compatible(next)||activeReport?.open||(!force&&history.querySelector?.('details[open]')))return false;
   // Keep the textarea, quote, selection and keyboard mounted. Never mark read while searching or scrolled away.
   if(!force&&!state.query&&history.scrollHeight-history.scrollTop-history.clientHeight>=80){count.textContent='Updates available · scroll to the newest message to refresh.';return false}
   row=next;return loadHistory(false,true)
  }};
  history.addEventListener('scroll',()=>{if(current()&&history.scrollHeight-history.scrollTop-history.clientHeight<80&&count.textContent.startsWith('Updates available'))void window.DDPrivateChat.refresh()},{passive:true});
  if(row.contact_unavailable)entry(conversation,'This conversation is blocked. Messages and history are unavailable.');
  else {
   const form=mk('form',undefined,'dd-chat-compose');
   const label=mk('label','Message (max 2000 characters)');
   label.className='dd-chat-visually-hidden';
   const bar=mk('div',undefined,'dd-chat-compose-bar');
   const body=mk('textarea');body.maxLength=2000;body.rows=1;body.required=true;
   body.placeholder='Write a message…';body.setAttribute('aria-label','Write a private message');
   body.addEventListener('keydown',event=>{if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();form.requestSubmit?.()}});
   body.value=drafts[pairId]||'';body.addEventListener('input',()=>{drafts[pairId]=body.value;autoGrow(body)});
   label.append(body);const send=mk('button','Send','dd-chat-send');send.type='submit';
   send.setAttribute('aria-label','Send private message');
   const quoteBox=mk('div',undefined,'dd-chat-quote');
   updateQuote=()=>{quoteBox.replaceChildren();quoteBox.hidden=!state.quote;if(state.quote){quoteBox.append(mk('span','Replying to: '+state.quote.body));button(quoteBox,'Cancel reply',()=>{state.quote=null;updateQuote()})}};updateQuote();
   const delivery=mk('small','','dd-chat-delivery');delivery.setAttribute('role','status');delivery.setAttribute('aria-live','polite');delivery.hidden=true;
   bar.append(label,send);form.append(quoteBox,bar,delivery);conversation.append(form);
   if(composerFocused)body.focus?.({preventScroll:true});

   autoGrow(body);
   form.onsubmit=event=>{event.preventDefault();
    const message=body.value.trim();if(!message||message.length>2000)return;
    const sentDraft=body.value,sentQuote=state.quote;
    delivery.hidden=false;send.textContent='Sending…';
    void mutate(send,async c=>{
     const {data,error}=await c.rpc(sentQuote?'dd_chat_send_message_v2':'dd_chat_send_message',sentQuote?{p_pair_id:pairId,p_body:message,p_reply_to_id:sentQuote.id}:{p_pair_id:pairId,p_body:message});
     if(error)throw error;if(data===false)throw Error('Message not sent. Please retry.');
     if(!current())return;
     if(body.value===sentDraft){delete drafts[pairId];body.value='';autoGrow(body)}
     if(state.quote===sentQuote){state.quote=null;updateQuote()}
    },'Message sent. Server accepted it; no read receipt.',delivery).finally(()=>{send.textContent='Send';if(delivery.dataset.state==='success')delivery.textContent='Sent · accepted by server';else if(delivery.dataset.state==='error')delivery.textContent='Not sent · '+delivery.textContent});

   };
  }
 }
 if(row.status!=='declined'){
  button(actions,'Report invitation',async b=>{
   const reason=await reportReason();if(!reason)return;
   return mutate(b,async c=>{
    const {error}=await c.rpc('dd_chat_report',{p_pair_id:pairId,p_reason:reason,p_message_id:null});
    if(error)throw error;
   },'Invitation reported for owner review.');
  });
  button(actions,'Block',b=>{
   if(!confirm('Block this account from contacting you?'))return;
   return mutate(b,async c=>{
    const {error}=await c.rpc('dd_chat_block',{p_pair_id:pairId});
    if(error)throw error;
   },'Account blocked.');
  });
 }
}
function invite(target){
 const section=mk('section',undefined,'dd-chat-start');
 const headline=mk('h3','Find a researcher');
 const newHead=mk('div',undefined,'dd-chat-new-head');newHead.append(headline);
 const closeNew=button(newHead,'✕',()=>{if(inviteSection)inviteSection.hidden=true;$('ddChatNew')?.focus?.()});
 closeNew.setAttribute('aria-label','Close new chat request');
 const form=mk('form',undefined,'dd-chat-search-form');
 const guidance=mk('p','Enter their public username, then send a short introduction. They’ll accept before the conversation starts.','dd-chat-search-help');
 const search=mk('div',undefined,'dd-chat-search-row');
 const name=mk('input');name.required=true;name.maxLength=24;name.autocomplete='off';
 name.placeholder='Public username';name.setAttribute('aria-label','Search user by exact public username');
 const reveal=mk('button','Request chat','dd-chat-search-action');reveal.type='button';
 search.append(name,reveal);
 const detail=mk('div',undefined,'dd-chat-invite-details');detail.hidden=true;
 const caption=mk('label','Introductory message');
 const intro=mk('textarea');intro.required=true;intro.minLength=5;intro.maxLength=1000;intro.rows=1;
 intro.placeholder='Write a short introduction…';intro.setAttribute('aria-label','Invitation preview message');
 intro.addEventListener('input',()=>autoGrow(intro));caption.append(intro);
 const helper=mk('p','The recipient must accept before further messages. Up to 10 new requests per 24 hours.','muted small');
 const send=mk('button','Send request','dd-chat-send');send.type='submit';
 const feedback=mk('p','','muted small dd-chat-request-feedback');
 feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 detail.append(caption,helper,send);
 reveal.onclick=()=>{
  const username=name.value.trim();
  if(!/^[A-Za-z][A-Za-z0-9_]{2,23}$/.test(username)){
   feedback.textContent='Enter an exact public username to request a chat.';feedback.dataset.state='error';return
  }
  feedback.textContent='';detail.hidden=false;intro.focus?.();
 };
 form.append(guidance,search,detail,feedback);
 form.onsubmit=event=>{
  event.preventDefault();const username=name.value.trim(),preview=intro.value.trim();
  if(detail.hidden){reveal.onclick();return}
  if(!/^[A-Za-z][A-Za-z0-9_]{2,23}$/.test(username)||preview.length<5||preview.length>1000){
   feedback.textContent='Use a valid username and an introduction of 5–1000 characters.';
   feedback.dataset.state='error';return
  }
  void mutate(send,async c=>{
   const {data,error}=await c.rpc('dd_chat_request',{p_username:username,p_preview:preview});
   if(error)throw error;
   if(typeof data!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data))
    throw Error('Request was not confirmed by the server. Please retry.');
   name.value='';intro.value='';detail.hidden=true;
  },'Request sent. The recipient can accept or decline it.',feedback);
 };
 section.append(newHead,form);target.append(section);inviteSection=section;inviteSection.hidden=true;
}
/* M96K: when the Android soft keyboard opens, the composer already moves,
 * but the history's old scrollTop can leave the newest bubbles behind it.
 * Adjust ONLY the message-history scroll position (not the premium nav).
 * Preserve intentional reading of older messages on normal refresh/resizes.
 */
function chatComposerIsFocused(){
 const active=document.activeElement;
 return !!(active&&active.closest?.('.dd-chat-compose')&&
  page()?.classList?.contains?.('dd-chat-is-conversation'));
}
function followLatestChatMessage(){
 if(!chatComposerIsFocused()||!currentId)return;
 const history=conversation?.querySelector?.('.dd-chat-history');
 if(!history||!history.isConnected)return;
 if(typeof history.scrollHeight==='number'&&typeof history.scrollTop==='number')
  history.scrollTop=history.scrollHeight;
}
function onChatKeyboardViewportChange(){
 fitChatViewport();
 if(!chatComposerIsFocused())return;
 // Samsung Keyboard animates the visual viewport; scroll only after the
 // flexbox layout settles so the latest bubble clears the focused composer.
 followLatestChatMessage();
 window.requestAnimationFrame?.(()=>{
  fitChatViewport();
  followLatestChatMessage();
  window.requestAnimationFrame?.(followLatestChatMessage);
 });
}
function fitChatViewport(){
 const root=page();if(!root?.style?.setProperty)return;
 const vv=window.visualViewport;
 const height=vv?.height||window.innerHeight;
 if(Number.isFinite(height))root.style.setProperty('--dd-chat-visual-height',height+'px');
 root.style.setProperty('--dd-chat-visual-top',(vv?.offsetTop||0)+'px');
 const keyboard=Number.isFinite(height)&&window.innerHeight-height>140;
 const dock=document.querySelector?.('nav.nav')?.getBoundingClientRect?.().height||70;
 root.style.setProperty('--dd-chat-bottom-space',(keyboard?0:Math.ceil(dock)+4)+'px');
}
function init(){
 const panel=$('ddProfileChatPanel');host=$('ddProfileChatApp');if(!panel||!host)return;
 if(!enabled){entry(host,'Consent-first one-to-one messaging is being prepared. It is not active yet.');return}
 // Clean inbox at rest. Search/request controls appear only when New chat is selected.
 invite(host);
 const externalNew=$('ddChatNew');if(externalNew)externalNew.onclick=()=>newChat();
 const inboxSearch=$('ddChatInboxSearch');
 if(inboxSearch)inboxSearch.addEventListener('input',renderInbox);
 notice=mk('p','Sign in to view your chat requests.','muted small');
 notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 host.append(notice);const sign=button(host,'Sign in or create account',()=>goSignIn());sign.id='ddChatSignIn';sign.hidden=!!ownerId;
 const grid=mk('div',undefined,'dd-chat-layout');
 const list=mk('div',undefined,'dd-chat-side'),view=mk('div',undefined,'dd-chat-view');
 page()?.classList?.add?.('dd-chat-designed');page()?.classList?.add?.('dd-chat-guest');
 const sidebarHead=mk('div',undefined,'dd-chat-sidebar-head');
 sidebarHead.append(mk('h2','Chats'));
 if(externalNew){externalNew.textContent='＋';externalNew.setAttribute('aria-label','Start a new chat');sidebarHead.append(externalNew)}
 else button(sidebarHead,'＋',()=>newChat());
 list.append(sidebarHead);
 const filter=inboxSearch?.closest?.('.dd-chat-inbox-filter');if(filter)list.append(filter);
 const modes=mk('div',undefined,'dd-chat-inbox-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','Filter conversations');
 for(const [id,label] of [['all','All chats'],['unread','Unread']]){const b=button(modes,label,()=>{inboxMode=id;renderInbox()});b.dataset.ddInboxMode=id;b.setAttribute('aria-pressed',String(id===inboxMode))}
 list.append(modes);
 const acceptedHeader=mk('div',undefined,'dd-chat-group-head');
 const allChats=button(acceptedHeader,'← Inbox',()=>showInbox());
 allChats.className+=' dd-chat-show-inbox';allChats.setAttribute('aria-label','Return to all chats');
 acceptedHeader.append(mk('h4','Messages'));
 const refreshButton=button(acceptedHeader,'↻',()=>refresh());refreshButton.className='dd-chat-refresh';refreshButton.setAttribute('aria-label','Refresh conversations');
 accepted=mk('div',undefined,'dd-chat-people');
 list.append(acceptedHeader,accepted);
 list.setAttribute('id','ddChatListDrawer');
 const requests=mk('details',undefined,'dd-chat-requests');
 const requestLabel=mk('summary','Message requests');requestLabel.id='ddChatRequestsLabel';requests.append(requestLabel);
 received=mk('div',undefined,'dd-chat-people');requests.append(received);list.append(requests);
 const privacy=mk('p','Private messages · Requests need acceptance','dd-chat-privacy-note');list.append(privacy);
 conversation=mk('div');view.append(conversation);grid.append(list,view);
 const shade=mk('button',undefined,'dd-chat-drawer-shade');
 shade.type='button';shade.setAttribute('aria-label','Close conversation list');
 shade.onclick=()=>closeDrawer();grid.append(shade);
 host.append(grid);showInbox();fitChatViewport();
 window.addEventListener?.('resize',onChatKeyboardViewportChange);
 window.visualViewport?.addEventListener?.('resize',onChatKeyboardViewportChange);
 window.visualViewport?.addEventListener?.('scroll',onChatKeyboardViewportChange);
 // Follow newest messages only when the actual Chat composer receives focus.
 // Delayed checks cover Samsung Gboard's viewport/IME animation.
 document.addEventListener('focusin',event=>{
  if(!event.target?.closest?.('.dd-chat-compose'))return;
  onChatKeyboardViewportChange();
  window.setTimeout?.(onChatKeyboardViewportChange,110);
  window.setTimeout?.(onChatKeyboardViewportChange,290);
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&drawerOpen){closeDrawer();drawerToggle?.focus?.()}
 });
 panel.addEventListener('toggle',()=>{if(panel.open)void refresh()});
 client()?.auth.onAuthStateChange((event,session)=>{
  // Token refreshes and duplicate same-identity sign-in events must not tear down
  // the Chat UI or dismiss the Android keyboard.
  if(event==='TOKEN_REFRESHED'||(event==='SIGNED_IN'&&session?.user?.id===ownerId))return;
  clear();Promise.resolve().then(()=>{void refresh()});
 });
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void refresh()});
}
window.DDPrivateChat=Object.freeze({refresh});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
