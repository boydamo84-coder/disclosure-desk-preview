/* Live shared per-case research queue. Disabled until deployment and review. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.DDEvidenceFinder=api;
})(globalThis,function(root){
 'use strict';
 const labels={unsearched:'No completed shared research is recorded yet.',queued:'Research requested · waiting for the next available scheduled research slot.',running:'Research in progress · this work is shared by everyone.',awaiting_review:'Research has been saved privately · source review is pending.',researched:'Shared research checked · results are available below.',retry_wait:'A source check could not be completed · try again after the retry window.'};
 const limits={'capacity':'The shared queue is full. Please try later.','user-limit':'You have reached today’s research request limit.','daily-limit':'Today’s shared request budget is full.','budget-paused':'New research is paused to protect the archive’s free usage allowance.','shared':'This case is already shared or within its update window.'};
 const states=new Set(Object.keys(labels));
 const idPattern=/^[a-z0-9][a-z0-9-]{1,149}$/;
 const kinds=new Set(['newspaper','video','official','research']);
 // Same fail-closed query/fragment policy as published case-discovery-updates.js.
 const queryKeys=new Map([['www.youtube.com',new Set(['v','t'])],['www.loc.gov',new Set(['sp','st'])],['catalog.archives.gov',new Set(['objectPage'])]]);
 function safeLink(value){
  if(typeof value!=='string'||!value||value.length>1800||/[\x00-\x1f\x7f\s<>\\]/.test(value)||/%(?:0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(value))return null;
  // Require an explicit public DNS hostname; no credentials/port, URL parser
  // canonicalisation of a private or malformed host, or duplicate query keys.
  const parts=/^https:\/\/([A-Za-z0-9.-]+\.[A-Za-z]{2,})(\/[^?#]*)?(\?([^#]*))?(#(.*))?$/.exec(value);
  if(!parts)return null;
  const host=parts[1].toLowerCase();
  if(parts[1]!==host||host.length>253||host.split('.').some(label=>!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))||/\.(local|internal|localhost|test|invalid|localdomain|lan|home|corp|onion)$/i.test(host))return null;
  // Reject path dot segments before URL parsing can hide traversal aliases.
  if((parts[2]||'').split('/').some(segment=>/^(?:\.|%2e){1,2}$/i.test(segment)))return null;
  if(parts[3]!==undefined){
   if(!parts[4])return null;
   const seen=new Set();
   for(const pair of parts[4].split('&')){
    if(!/^[A-Za-z][A-Za-z0-9]*=[A-Za-z0-9_-]{1,60}$/.test(pair))return null;
    const key=pair.split('=')[0];
    if(seen.has(key)||!queryKeys.get(host)?.has(key))return null;
    seen.add(key);
   }
  }
  if(parts[5]!==undefined&&!/^page=[1-9]\d{0,4}$/.test(parts[6]))return null;
  try{
   const u=new URL(value);
   if(u.protocol!=='https:'||u.hostname!==host||u.username||u.password||u.port||u.href.length>1800)return null;
   if(root.DDDiscoveryUpdates?.safeLink&&!root.DDDiscoveryUpdates.safeLink(u.href))return null;
   return u.href;
  }catch{return null}
 }
 const label=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max&&!/[\x00-\x1f\x7f<>]/.test(value);
 const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&new Date(value+'T00:00:00Z').toJSON()?.slice(0,10)===value;

 function normalise(value,includeSources=true){
  if(value?.enabled!==true||value.eligible!==true)return null;
  // The explicitly lightweight RPC omits the sources key. Full responses
  // must still carry a valid array; null/malformed arrays are never accepted.
  const rows=!includeSources&&!Object.hasOwn(value,'sources')?[]:value.sources;
  if(typeof value.caseId!=='string'||!idPattern.test(value.caseId)||!states.has(value.state)||!Array.isArray(rows)||rows.length>60)throw Error('Invalid research status.');
  const sources=[];
  for(const item of rows){
   if(!item||!label(item.title,240)||!label(item.publisher,160)||!kinds.has(item.kind))continue;
   const url=safeLink(item.url);if(!url)continue;
   if(!sources.some(s=>s.url===url))sources.push({title:item.title,publisher:item.publisher,kind:item.kind,url,date:validDay(item.date)?item.date:null});
  }
  return {...value,sources};
 }
 function nextCheckText(value,now=Date.now()){
  if(value.researchPaused||!['queued','running','awaiting_review'].includes(value.state)||!value.nextQueueCheckAt)return '';
  const at=Date.parse(value.nextQueueCheckAt);if(!Number.isFinite(at)||at<=now)return ' Additional research is ongoing; the scheduled status check is due. Check again for an update.';
  const mins=Math.max(1,Math.ceil((at-now)/60000));
  return ' Additional research is ongoing. Next scheduled check in approximately '+mins+' minute'+(mins===1?'':'s')+'. This is a status check, not a completion estimate. New source-reviewed findings will appear here automatically; complex cases may take longer.';
 }
 function buttonLabel(state){return state==='unsearched'?'Find evidence':state==='queued'||state==='running'||state==='awaiting_review'?'Check research status':'Check for updates'}
 function canRequest(value,now=Date.now()){
  if(!value||value.researchPaused||!['unsearched','researched','retry_wait'].includes(value.state))return false;
  return !value.nextRequestAt||Number.isFinite(Date.parse(value.nextRequestAt))&&Date.parse(value.nextRequestAt)<=now;
 }
 let client;
 function getClient(){
  const cfg=root.DD_COMMUNITY_TEST_CONFIG;
  if(root.DD_COMMUNITY_FEATURES?.evidenceFinder!==true||!cfg?.url||!cfg.publishableKey||!['test','production'].includes(cfg.environment)||!root.supabase)return null;
  try{const url=new URL(cfg.url);if(url.protocol!=='https:'&&!(cfg.environment==='test'&&url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))return null;
   return client??=root.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  }catch{return null}
 }
 const mounts=new WeakMap();
 const STALE=Symbol('stale'),UNSET=Symbol('unset');
 const pending=value=>!!value&&!value.researchPaused&&['queued','running','awaiting_review'].includes(value.state);
 const memberId=session=>typeof session?.user?.id==='string'&&!session.user.is_anonymous?session.user.id:null;
 async function mount(body,caseId,options={}){
  const db=getClient();if(!db||typeof caseId!=='string'||!idPattern.test(caseId))return;
  const btn=options.button||body.querySelector('#ddCaseDiscoveryCheck'),status=options.status||body.querySelector('#ddCaseDiscoveryStatus');
  if(!btn||!status||!btn.isConnected)return;
  mounts.get(body)?.(); // replaced/reopened case: stop old observer and invalidate its work
  const originalClick=btn.onclick,publishedClick=options.legacy===false?null:originalClick,document=body.ownerDocument,dialog=btn.closest?.('dialog');
  const live=document.createElement('div'),message=document.createElement('p'),list=document.createElement('ul');
  live.className='dd-evidence-finder-live muted small';message.setAttribute('role','status');live.append(message,list);status.before(live);
  const cta=document.createElement('button');cta.type='button';cta.className='dd-evidence-finder-signin outline';cta.textContent='Sign in / create account';cta.hidden=true;
  const navigate=()=>typeof options.signIn==='function'||typeof root.ddUserNavigateTo==='function'||!!document.querySelector?.('[data-tab="profilePage"]');
  if(navigate()){
   cta.onclick=()=>{
    if(typeof options.signIn==='function'){options.signIn();return}
    // Navigate first so the archive close handler sees the cleared case
    // history state; closing first could incorrectly go back in history.
    if(typeof root.ddUserNavigateTo==='function')root.ddUserNavigateTo('profilePage');
    else {const target=document.querySelector?.('[data-tab="profilePage"]');if(!target)return;target.click()}
    if(dialog?.isConnected&&dialog.open&&typeof dialog.close==='function')dialog.close();
    const signIn=document.getElementById?.('ddProfileSignIn');
    if(signIn?.getClientRects?.().length)signIn.focus({preventScroll:true});
   };
   live.append(cta);
  }
  let current,available=false,ready=false,disposed=false,working=false,polling=false,timer=null,due=null,failures=0,recovering=false,authPending=false;
  let generation=0,operation=0,identity=UNSET,subscription,legacyPending=null,lightPolls=0;
  let listSignature='',items=new Map(),listHeading=null,emptyItem=null;
  const connected=()=>!disposed&&btn.isConnected&&live.isConnected;
  const visible=()=>document.visibilityState!=='hidden'&&(!dialog||dialog.open);
  const say=msg=>{if(message.textContent!==msg)message.textContent=msg};
  const labelButton=value=>{if(btn.textContent!==value)btn.textContent=value};
  const focusIfLost=(element)=>{if(element?.isConnected&&element.focus&&(!document.activeElement||document.activeElement===document.body))element.focus({preventScroll:true})};
  function busy(value){btn.setAttribute('aria-busy',String(value));btn.setAttribute('aria-disabled',String(value))}
  function clearTimer(resetDue=false){if(timer!==null)root.clearTimeout(timer);timer=null;if(resetDue)due=null}
  function dispose(){
   if(disposed)return;disposed=true;generation++;clearTimer(true);
   document.removeEventListener?.('visibilitychange',visibilityChanged);dialog?.removeEventListener?.('close',dispose);
   try{subscription?.unsubscribe?.()}catch{}
   if(mounts.get(body)===dispose)mounts.delete(body);
   if(btn.isConnected){btn.onclick=originalClick;labelButton('Check for updates');busy(false);btn.disabled=false}
   if(live.isConnected)live.remove();
  }
  mounts.set(body,dispose);
  document.addEventListener?.('visibilitychange',visibilityChanged);
  dialog?.addEventListener?.('close',dispose,{once:true});
  async function getMember(){try{const {data,error}=await db.auth.getSession();return error?undefined:memberId(data?.session)}catch{return undefined}}
  function observe(who){
   if(identity===who)return false;
   const changed=identity!==UNSET;identity=who;
   if(changed){
    generation++;
    if(current)current={...current,isPioneer:false,reason:undefined,accepted:undefined};
    if(available&&current)draw(current,who);
    cta.hidden=!(who===null&&available&&canRequest(current)&&navigate());
   }
   return changed;
  }
  // Do not perform or await auth operations inside Supabase's auth callback.
  function authChanged(_event,session){
   if(!connected()){dispose();return}
   if(observe(memberId(session))){authPending=true;if(ready&&!working&&!polling)planNext()}
  }
  try{subscription=db.auth.onAuthStateChange?.(authChanged)?.data?.subscription}catch{}
  async function context(){
   const id=++operation,g=generation,who=await getMember();
   if(!connected()||id!==operation||g!==generation)return STALE;
   observe(who);
   return {id,generation,who};
  }
  const valid=ctx=>connected()&&ctx!==STALE&&ctx.id===operation&&ctx.generation===generation;
  async function rpc(name,ctx,includeSources=true){
   if(!valid(ctx))return STALE;
   const p={p_case:caseId};
   if(name==='dd_evidence_finder_status'&&!includeSources)p.p_include_sources=false;
   if(name==='dd_evidence_finder_request'){if(typeof ctx.who!=='string')return STALE;p.p_expected_member=ctx.who}
   let response;
   try{
    let request=db.rpc(name,p);
    if(typeof request?.abortSignal==='function'&&typeof root.AbortSignal?.timeout==='function')request=request.abortSignal(root.AbortSignal.timeout(12000));
    response=await request;
   }catch(error){if(!valid(ctx))return STALE;throw error}
   if(!valid(ctx))return STALE;
   const {data,error}=response;
   const after=await getMember();
   if(!valid(ctx))return STALE;
   if(after!==ctx.who){observe(after);authPending=true;return STALE}
   if(error)throw Error('Research service unavailable.');
   const value=normalise(data,includeSources);
   // A personally scoped label is only valid for the same registered session.
   return value?{...value,isPioneer:typeof ctx.who==='string'&&value.isPioneer===true}:null;
  }
  function legacyRead(){
   if(typeof publishedClick!=='function')return Promise.resolve();
   if(legacyPending)return legacyPending;
   const hadFocus=document.activeElement===btn;
   // Legacy published handler disables the same button before awaiting data.
   // The Finder already serialises clicks; keep focusable native control with
   // aria-disabled/aria-busy instead, and don't start duplicate quick reads.
   legacyPending=Promise.resolve().then(()=>{
    if(!connected())return;
    try{return publishedClick.call(btn)}finally{btn.disabled=false;if(hadFocus)focusIfLost(btn)}
   }).catch(()=>{}).finally(()=>{legacyPending=null;if(connected()){btn.disabled=false;if(hadFocus)focusIfLost(btn)}});
   return legacyPending;
  }
  function drawList(value){
   const signature=JSON.stringify([value.sources,value.state==='researched',!!value.baselineReviewed,!!value.lastResearchedAt]);
   if(signature===listSignature)return;
   listSignature=signature;
   const oldFocus=document.activeElement,focusedInside=!!list.contains?.(oldFocus),desired=[],nextItems=new Map();
   if(value.sources.length){
    listHeading??=document.createElement('li');listHeading.textContent='Source-reviewed links (not proof of the reported event):';desired.push(listHeading);
   }else if(value.state==='researched'){
    emptyItem??=document.createElement('li');emptyItem.textContent=value.baselineReviewed&&!value.lastResearchedAt?'Existing case data remains available. No additional live-cache links are listed yet.':'No source-reviewed links were added in the recorded search; this does not establish that none exist.';desired.push(emptyItem);
   }
   for(const row of value.sources){
    let entry=items.get(row.url);
    if(!entry){
     const item=document.createElement('li'),link=document.createElement('a'),detail=document.createTextNode('');
     link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';item.append(link,detail);entry={item,link,detail};
    }
    if(entry.link.textContent!==row.title)entry.link.textContent=row.title;
    const detail=' — '+[row.publisher,row.date,row.kind].filter(Boolean).join(' · ');
    if(entry.detail.textContent!==detail)entry.detail.textContent=detail;
    desired.push(entry.item);nextItems.set(row.url,entry);
   }
   // Do not detach unchanged links: doing so interrupts keyboard and assistive
   // technology focus during automatic updates. Use a plain DOM-fixture fallback.
   if(typeof list.insertBefore==='function'){
    for(let i=0;i<desired.length;i++)if(list.children[i]!==desired[i])list.insertBefore(desired[i],list.children[i]||null);
    while(list.children.length>desired.length)list.lastElementChild.remove();
   }else list.replaceChildren(...desired);
   items=nextItems;
   if(focusedInside)focusIfLost(oldFocus?.isConnected?oldFocus:btn);
  }
  function draw(value,who){
   if(!connected()||!value)return;
   labelButton(buttonLabel(value.state));
   let msg=value.state==='researched'&&value.baselineReviewed&&!value.lastResearchedAt?'Existing reviewed archive information · check for new press and video sources.':labels[value.state];
   if(value.communityInitiated)msg+=' Community-requested research.';
   if(value.isPioneer&&typeof who==='string')msg+=' You are this case’s Archive Pioneer!';
   if(value.lastResearchedAt&&Number.isFinite(Date.parse(value.lastResearchedAt)))msg+=' Last successful check: '+new Date(value.lastResearchedAt).toLocaleDateString('en-GB',{timeZone:'UTC'})+'.';
   if(value.nextRequestAt&&Date.parse(value.nextRequestAt)>Date.now())msg+=' Next eligible search: '+new Date(value.nextRequestAt).toLocaleDateString('en-GB',{timeZone:'UTC'})+'.';
   if(value.researchPaused)msg+=' New research is paused to protect the archive’s free usage allowance. Existing results remain available.';
   msg+=nextCheckText(value);
   if(limits[value.reason])msg+=' '+limits[value.reason];
   if(who===null&&canRequest(value))msg+=' Sign in with a registered account to request a search.';
   say(msg);drawList(value);
   const wasCTA=document.activeElement===cta;
   cta.hidden=!(who===null&&canRequest(value)&&navigate());
   if(cta.hidden&&wasCTA)focusIfLost(btn);
  }
  function render(value,who){
   current=value;available=true;recovering=false;failures=0;authPending=false;draw(value,who);
  }
  function unavailable(paused){
   available=false;recovering=true;failures=Math.min(6,failures+1);authPending=false;
   // Keep already reviewed public links, but never leave a stale personal badge.
   if(current?.isPioneer)current={...current,isPioneer:false};
   const wasCTA=document.activeElement===cta;cta.hidden=true;if(wasCTA)focusIfLost(btn);labelButton('Check for updates');
   say(paused?'Live research requests are paused. Existing published links remain available. Check for updates to retry.':'Shared research is temporarily unavailable. Existing published links remain available. Check for updates to retry.');
  }
  function arm(wait){
   clearTimer();due=Date.now()+wait;
   if(!ready||!connected()||!root.document||!visible())return;
   timer=root.setTimeout(()=>{timer=null;void refresh()},wait);
  }
  function planNext(){
   clearTimer(true);
   if(!ready||!connected()||working||polling||!root.document)return;
   if(authPending){arm(0);return}
   if(recovering){if(failures<3)arm(Math.min(900000,60000*Math.pow(2,Math.max(0,failures-1))));return}
   if(!pending(current))return;
   const at=Date.parse(current.nextQueueCheckAt);
   arm(Number.isFinite(at)?Math.max(120000,Math.min(300000,at-Date.now())):300000);
  }
  function visibilityChanged(){
   if(!connected()){dispose();return}
   if(!visible()){clearTimer();return}
   if(due!==null&&!working&&!polling){arm(Math.max(0,due-Date.now()));return}
   planNext();
  }
  async function refresh(){
   if(!connected()){dispose();return}
   if(!visible()||working||polling){planNext();return}
   polling=true;
   try{
    const ctx=await context();if(!valid(ctx))return
    // Lightweight status polls avoid re-reading public source rows when the
    // case hasn't progressed. Full reads reconcile publication/state changes,
    // auth/recovery and every fourth successful poll (including removals).
    const cached=current,light=available&&pending(cached)&&!recovering&&!authPending&&lightPolls<3;
    let next=await rpc('dd_evidence_finder_status',ctx,!light);
    if(next===STALE)return
    if(next&&light){
     if(next.caseId!==cached.caseId||next.state!==cached.state||next.lastResearchedAt!==cached.lastResearchedAt){
      next=await rpc('dd_evidence_finder_status',ctx);lightPolls=0;
      if(next===STALE)return
     }else {next={...next,sources:next.sources.length?next.sources:cached.sources};lightPolls++}
    }else lightPolls=0;
    if(next)render(next,ctx.who);else unavailable(true);
   }catch{if(connected())unavailable(false)}
   finally{polling=false;planNext()}
  }
  // A backend initially disabled is the original published-only view.
  try{
   let ctx=await context(),result=valid(ctx)?await rpc('dd_evidence_finder_status',ctx):STALE;
   if(result===STALE&&connected()){ctx=await context();result=valid(ctx)?await rpc('dd_evidence_finder_status',ctx):STALE}
   if(!connected()||!result||result===STALE){dispose();return}
   render(result,ctx.who);ready=true;planNext();
  }catch{dispose();return}
  // Read published cached discovery as a quick path; never queue deep research merely by viewing.
  void legacyRead();
  btn.onclick=async()=>{
   if(working||!connected())return;
   working=true;clearTimer();lightPolls=0;const hadFocus=document.activeElement===btn;busy(true);
   const quick=legacyRead();
   try{
    const ctx=await context();if(!valid(ctx))return
    const latest=await rpc('dd_evidence_finder_status',ctx);
    if(latest===STALE)return
    if(!latest){unavailable(true);return}
    render(latest,ctx.who);
    if(canRequest(latest)){
     if(ctx.who===undefined)say('Your account status could not be checked. Sign in or try again. Existing research remains available.');
     else if(typeof ctx.who==='string'){
      const before=await getMember();
      if(!valid(ctx)||before!==ctx.who){if(valid(ctx))observe(before);authPending=true;return}
      const requested=await rpc('dd_evidence_finder_request',ctx);
      if(requested===STALE)return
      if(requested)render(requested,ctx.who);else unavailable(true);
     }
    }
   }catch{if(connected())unavailable(false)}
   finally{await quick;working=false;if(connected()){btn.disabled=false;busy(false);if(hadFocus)focusIfLost(btn);planNext()}}
  };
  return true;
 }
 return {mount,unmount:body=>mounts.get(body)?.(),normalise,safeLink,buttonLabel,canRequest,nextCheckText};
});
