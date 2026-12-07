/* Contributor leaderboard — public names only by explicit opt-in; off by default. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else {root.DDResearchLeaderboard=api;const start=()=>api.start();if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start()}
})(globalThis,function(root){
 'use strict';
 const username=/^[A-Za-z][A-Za-z0-9_]{2,23}$/;
 const reserved=/(admin|moderator|support|official|verified|staff|disclosuredesk|boyddigitalstudios)/i;
 const count=x=>Number.isSafeInteger(x)&&x>=0;
 const memberUuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
 const refreshMs=60000;
 function normalise(data,limit){
  if(![3,20].includes(limit))throw Error('Invalid leaderboard size');
  if(data?.enabled!==true)return null;
  if(!Array.isArray(data.rows)||data.rows.length>limit)throw Error('Invalid leaderboard response');
  const seen=new Set();
  const rows=data.rows.map((r,i)=>{
   if(!r||typeof r.name!=='string'||!username.test(r.name)||reserved.test(r.name)||seen.has(r.name.toLowerCase())||r.rank!==i+1||!count(r.verifiedSources)||!count(r.completedPioneers)||!count(r.points)||r.points<1||r.points!==3*r.verifiedSources+r.completedPioneers)throw Error('Invalid leaderboard entry');
   seen.add(r.name.toLowerCase());return {rank:r.rank,name:r.name,verifiedSources:r.verifiedSources,completedPioneers:r.completedPioneers,points:r.points};
  });
  for(let i=1;i<rows.length;i++)if(rows[i].points>rows[i-1].points)throw Error('Invalid leaderboard order');
  return {rows,signedIn:data.signedIn===true,canJoin:data.canJoin===true,optedIn:data.optedIn===true};
 }
 function mount(host,db){
  if(!host||!db)return null;
  const doc=host.ownerDocument;
  function el(tag,text,cls){const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
  function cell(tag,text,scope){const n=el(tag,String(text));if(scope)n.setAttribute('scope',scope);return n}
  const trigger=el('button',undefined,'dd-leaderboard-trigger');trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','ddLeaderboardDialog');
  const heading=el('span','Contributor & researcher leaderboard','dd-leaderboard-heading');
  const mini=el('span',undefined,'dd-leaderboard-top');
  const openLabel=el('span','View top 20 ›','dd-leaderboard-open');
  trigger.append(heading,mini,openLabel);
  const dialog=el('dialog',undefined,'dd-leaderboard-dialog');dialog.id='ddLeaderboardDialog';dialog.setAttribute('aria-labelledby','ddLeaderboardTitle');
  const title=el('h3','Top 20 contributors & researchers');title.id='ddLeaderboardTitle';
  const close=el('button','Close','outline dd-leaderboard-close');close.type='button';
  const header=el('div',undefined,'dd-leaderboard-dialog-head');header.append(title,close);
  const explanation=el('p','3 points per published, source-verified community contribution; 1 point per completed first-time case research request. Pending requests, repeat searches and unverified submissions earn no points. Source verification does not establish the reported event is true.','muted small');
  const status=el('p','Loading leaderboard…','muted small');status.setAttribute('role','status');
  const hint=el('p','Scroll sideways to see all ranking columns.','muted small dd-leaderboard-scroll-hint');hint.hidden=true;
  const wrap=el('div',undefined,'dd-leaderboard-table-scroll');wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Ranked researchers');wrap.tabIndex=0;
  const table=el('table',undefined,'dd-leaderboard-table');const thead=el('thead'),headRow=el('tr');
  for(const label of ['Rank','Researcher','Points','Verified sources','Completed first searches'])headRow.append(cell('th',label,'col'));
  thead.append(headRow);const tbody=el('tbody');table.append(thead,tbody);wrap.append(table);
  const prefText=el('p',undefined,'muted small');const preference=el('button','Join leaderboard','outline dd-leaderboard-preference');preference.type='button';preference.hidden=true;
  const privacy=el('div',undefined,'dd-leaderboard-privacy');privacy.append(prefText,preference);
  const announcement=el('p','', 'muted small dd-leaderboard-announcement');announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');announcement.setAttribute('aria-atomic','true');
  const foot=el('p','All-time rankings. Ties favour more verified sources, then first searches, then username. Public usernames only; you can leave at any time.','muted small');
  dialog.append(header,explanation,privacy,announcement,status,hint,wrap,foot);host.append(trigger,dialog);
  let lastRead=0,refreshing=null,details=null,opened=false,generation=0,own=null,ownMember=null,knownMember,changing=null,paused=false,rankVersion=0;
  let visible=false,timer=null,destroyed=false,authSubscription;
  const connected=()=>!destroyed&&host.isConnected!==false;
  const active=()=>visible&&connected()&&doc.visibilityState!=='hidden';
  async function rpc(name,params){const {data,error}=await db.rpc(name,params);if(error)throw Error('Leaderboard service unavailable');return data}
  const sessionMember=session=>session?.user&&!session.user.is_anonymous?session.user.id||null:null;
  async function member(){const {data,error}=await db.auth.getSession();if(error)throw Error('Session unavailable');return sessionMember(data?.session)}
  function miniRender(rows){mini.replaceChildren();if(!rows.length){mini.append(el('span','Be among our first ranked researchers.','muted small'));return}
   for(const row of rows.slice(0,3)){const item=el('span',undefined,'dd-leaderboard-person');const rank=el('span',String(row.rank),'dd-leaderboard-rank rank-'+row.rank);rank.setAttribute('aria-label','Rank '+row.rank);item.append(rank,el('span',row.name,'dd-leaderboard-name'),el('span',row.points+' pts','dd-leaderboard-points'));mini.append(item)}
  }
  function clearDetails(keepPreference=false){
   own=null;ownMember=null;tbody.replaceChildren();wrap.hidden=true;hint.hidden=true;prefText.textContent='';
   preference.disabled=true;preference.hidden=!keepPreference;
  }
  function invalidate(){
   generation++;rankVersion++;lastRead=0;own=null;ownMember=null;changing=null;mini.replaceChildren();clearDetails();
   announcement.textContent='';
  }
  function renderDetails(current){
   tbody.replaceChildren();for(const row of current.rows){const tr=el('tr');tr.append(cell('td',row.rank),cell('th',row.name,'row'),cell('td',row.points),cell('td',row.verifiedSources),cell('td',row.completedPioneers));tbody.append(tr)}
   status.textContent=current.rows.length?'Showing '+current.rows.length+' of up to 20 ranked members.':'No ranked contributors yet. Be one of the first!';wrap.hidden=current.rows.length===0;hint.hidden=wrap.hidden;
   own=current;
   preference.hidden=!current.signedIn||(!current.canJoin&&!current.optedIn);preference.disabled=false;
   preference.textContent=current.optedIn?'Leave leaderboard':'Join leaderboard';
   prefText.textContent=!current.signedIn?'Sign in with a registered account to participate.':current.optedIn?'Your opted-in public username and eligible research totals may appear in the rankings.':current.canJoin?'Choose Join leaderboard to allow your public username and contribution totals to appear.':'Set a public username in your profile to join.';
  }
  function stopTimer(){if(timer!==null){root.clearTimeout(timer);timer=null}}
  function schedule(){
   stopTimer();if(!active())return;
   timer=root.setTimeout(async()=>{timer=null;if(!active())return;
    try{if(!changing){if(opened){if(!details)await loadDetails({background:true})}else await refresh(true)}}finally{schedule()}
   },refreshMs);
  }
  async function refresh(force=false){
   if(!connected())return;
   if(refreshing?.version===rankVersion)return refreshing.promise;
   if(!force&&lastRead&&Date.now()-lastRead<refreshMs)return;
   const v=rankVersion,operation={version:v,promise:null};
   operation.promise=(async()=>{try{
    const data=normalise(await rpc('dd_research_leaderboard',{p_limit:3}),3);
    if(!connected()||v!==rankVersion)return;
    if(!data){paused=true;mini.replaceChildren();if(!opened)host.hidden=true;return}
    paused=false;miniRender(data.rows);host.hidden=false;lastRead=Date.now();
   }catch{if(connected()&&v===rankVersion){mini.replaceChildren();if(!opened)host.hidden=true}}})().finally(()=>{if(refreshing===operation)refreshing=null});
   refreshing=operation;return operation.promise;
  }
  async function loadDetails({background=false,restorePreference=false,notice=''}={}){
   const n=++generation,operation={generation:n};details=operation;
   const preferenceFocused=restorePreference||doc.activeElement===preference;
   // Background refreshes do not disrupt keyboard navigation or blank the table while loading.
   // An auth switch, in contrast, clears private status immediately in invalidate().
   if(!background){clearDetails(restorePreference&&!preference.hidden);status.textContent='Loading leaderboard…'}else preference.disabled=true;
   try{
    const before=await member(),data=normalise(await rpc('dd_research_leaderboard',{p_limit:20}),20),after=await member();
    if(!connected()||n!==generation||!opened)return;
    if(before!==after){
     knownMember=after;invalidate();status.textContent='Account changed. Refreshing leaderboard…';
     close.focus();root.setTimeout(()=>{if(opened&&connected())void loadDetails()},0);return;
    }
    knownMember=after;
    if(!data){clearDetails();mini.replaceChildren();status.textContent='Leaderboard is temporarily paused.';paused=true;if(preferenceFocused)close.focus();return}
    ownMember=after;paused=false;rankVersion++;renderDetails(data);miniRender(data.rows);lastRead=Date.now();
    if(notice)announcement.textContent=notice;
    if(preferenceFocused){if(!preference.hidden)preference.focus();else close.focus()}
   }catch{
    if(n===generation&&opened&&connected()){
     clearDetails();mini.replaceChildren();status.textContent='Leaderboard unavailable. Please close and try again.';
     if(preferenceFocused)close.focus();
    }
   }finally{if(details===operation)details=null}
  }
  trigger.addEventListener('click',()=>{if(opened)return;opened=true;announcement.textContent='';if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');close.focus();void loadDetails()});
  function dismiss(restoreFocus=true){
   if(!opened)return;opened=false;generation++;own=null;ownMember=null;clearDetails();announcement.textContent='';
   if(dialog.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')}
   if(paused)host.hidden=true;else if(restoreFocus)trigger.focus()
  }
  close.addEventListener('click',()=>dismiss());dialog.addEventListener('close',()=>dismiss());dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
  preference.addEventListener('click',async()=>{
   if(changing||details||!own||!opened||preference.disabled||preference.hidden)return;
   const action={generation,owner:ownMember,next:!own.optedIn};changing=action;preference.disabled=true;
   announcement.textContent=action.next?'Joining leaderboard…':'Leaving leaderboard…';
   try{
    const id=await member();if(!id||id!==action.owner||action.generation!==generation||changing!==action)throw Error('Account changed');
    const params={p_visible:action.next};if(memberUuid.test(id))params.p_expected_member=id;
    const result=await rpc('dd_research_leaderboard_visibility',params);
    if(result?.optedIn!==action.next)throw Error('Visibility not saved');
    // Never render a response from a previous account or modal generation.
    if(changing!==action||!connected())return;
    rankVersion++;lastRead=0;mini.replaceChildren();tbody.replaceChildren();wrap.hidden=true;hint.hidden=true;
    if(opened&&action.generation===generation)await loadDetails({restorePreference:true,notice:action.next?'You joined the leaderboard.':'You left the leaderboard.'});
    else if(opened)await loadDetails();else await refresh(true);
   }catch{
    if(changing===action&&opened&&action.generation===generation){
     announcement.textContent='Could not change your leaderboard preference. Please reopen and try again.';preference.disabled=false;preference.focus()
    }
   }finally{if(changing===action)changing=null}
  });
  // Supabase may call this synchronously within its auth lock. Never await another auth
  // operation here. Clear stale personalized state immediately and defer the reload.
  if(typeof db.auth?.onAuthStateChange==='function'){
   const registered=db.auth.onAuthStateChange((_event,session)=>{
    const next=sessionMember(session);if(next===knownMember)return;knownMember=next;invalidate();
    if(opened){status.textContent='Account changed. Refreshing leaderboard…';close.focus()}
    root.setTimeout(()=>{if(!connected())return;if(opened)void loadDetails();else if(active())void refresh(true)},0);
   });
   authSubscription=registered?.data?.subscription;
  }
  function setVisible(value){
   const wasActive=active();visible=Boolean(value);const nowActive=active();
   if(!nowActive){stopTimer();if(!visible){if(opened)dismiss(false);rankVersion++;lastRead=0;mini.replaceChildren()}return}
   if(!wasActive){if(opened){if(!changing)void loadDetails({background:true})}else void refresh(true);schedule()}
  }
  function visibilityChanged(){
   if(!active()){stopTimer();return}
   if(opened){if(!changing)void loadDetails({background:true})}else void refresh(true);
   schedule();
  }
  function destroy(){destroyed=true;stopTimer();invalidate();authSubscription?.unsubscribe?.()}
  return {refresh,dialog,trigger,mini,tbody,preference,status,close,setVisible,visibilityChanged,destroy,announcement};
 }
 let instance;
 function start(){
  if(instance||root.DD_COMMUNITY_FEATURES?.researchLeaderboard!==true||!root.supabase)return;
  const cfg=root.DD_COMMUNITY_TEST_CONFIG;if(!cfg?.url||!cfg.publishableKey||!['test','production'].includes(cfg.environment))return;
  try{const u=new URL(cfg.url);if(u.protocol!=='https:'&&!(cfg.environment==='test'&&u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))return;
   const page=root.document.getElementById('archivePage'),host=root.document.getElementById('ddResearchLeaderboard');if(!page||!host)return;
   const db=root.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});instance=mount(host,db);
   const panel=root.document.getElementById('ddArchiveCasesPanel');
   const visible=()=>instance.setVisible(!page.classList.contains('hidden')&&(!panel||!panel.hidden&&!panel.classList.contains('hidden')));
   const observer=new root.MutationObserver(visible);observer.observe(page,{attributes:true,attributeFilter:['class','hidden']});if(panel)observer.observe(panel,{attributes:true,attributeFilter:['class','hidden']});
   root.document.addEventListener('visibilitychange',()=>instance.visibilityChanged());visible();
  }catch{/* disabled or inaccessible: archive retains its original behaviour */}
 }
 return {start,mount,normalise};
});
