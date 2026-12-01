/* Disclosure Desk public witness reports.
 * Private drafts remain on-device and NEVER publish automatically.
 * Public submission requires a registered account + explicit opt-in.
 * Server geocodes the city, enforces rolling 24-hour limits, rounds coordinates.
 * All report reads use the limited approved-public view (no author_id).
 */
(()=>{
'use strict';
const cfg=window.DD_COMMUNITY_TEST_CONFIG||{};
const feature=window.DD_COMMUNITY_FEATURES||{};
const enabled=feature.witnessPublic===true&&['test','production'].includes(cfg.environment);
const make=(tag,cls,content)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(content!==undefined)x.textContent=content;return x;};
const reportKey=/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i;
let db=null,publicRows=[],busy=false,refreshTimer=null,detail=null;
let sampleState=enabled?'loading':'disabled',sampleRead=false,loadingSample=false;
function setSampleState(value){sampleState=value;const count=document.getElementById('ddWitnessPublicCount');if(count&&value!=='ready')count.textContent=value==='loading'?'Checking published witness reports…':value==='stale'?'Last loaded witness sample; refresh unavailable.':value==='disabled'?'Public witness reports are not enabled.':'Public witness reports unavailable — count unknown.';window.ddWitnessRefreshMap?.()}
const pendingWitnessId=(()=>{try{return new URLSearchParams(location.search).get('dd_witness')||''}catch{return ''}})();
let publicDeepLinkOpened=false;
const client=()=>db||(db=window.supabase?.createClient(cfg.url,cfg.publishableKey,{
 auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
}));
function note(text,bad=false){
 const target=document.getElementById('ddWitnessPublicStatus')||document.getElementById('formStatus');
 if(!target)return;
 target.textContent=text;target.dataset.error=bad?'yes':'no';
}
function cases(){
 return publicRows.map(x=>({
  id:'witness:'+x.id,
  witnessId:x.id,
  isWitness:true,
  title:'Witness report · '+x.category,
  category:'Witness Reports',
  city:x.city+', '+x.country,
  lat:Number(x.lat),lon:Number(x.lon),
  desc:String(x.story||'').slice(0,260),
  year:new Date(x.event_date+'T12:00:00Z').getUTCFullYear(),
  eventDate:x.event_date,
  reportedAt:x.created_at?.slice(0,10)||x.event_date,
  locationPrecision:'approximate town or city',
  documents:[],quotes:[]
 }));
}
function clean(raw){
 if(!raw||!reportKey.test(String(raw.id||'')))return null;
 const date=String(raw.event_date||'');
 const lat=Number(raw.lat),lon=Number(raw.lon);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)
  ||!Number.isFinite(lat)||!Number.isFinite(lon)
  ||Math.abs(lat)>90||Math.abs(lon)>180
  ||!Number.isFinite(new Date(date+'T12:00:00Z').getTime()))return null;
 return {id:raw.id,city:String(raw.city||'').slice(0,80),
  country:String(raw.country||'').slice(0,80),
  category:String(raw.category||'').slice(0,80),
  event_date:date,approximate_time:String(raw.approximate_time||''),
  story:String(raw.story||'').slice(0,3500),anonymous:raw.anonymous!==false,
  created_at:String(raw.created_at||''),lat,lon};
}
async function load(){
 if(!enabled){setSampleState('disabled');return}
 if(loadingSample)return;
 loadingSample=true;
 try{
  const active=client();
  if(!active){setSampleState(sampleRead?'stale':'unavailable');return}
  if(!sampleRead)setSampleState('loading');
  const {data,error}=await active.from('dd_public_witness_reports')
   .select('id,category,event_date,approximate_time,city,country,story,anonymous,lat,lon,created_at')
   .order('created_at',{ascending:false}).limit(500);
  if(error||!Array.isArray(data))throw error||Error('Invalid witness response');
  publicRows=data.map(clean).filter(Boolean);
  sampleRead=true;
  if(!publicDeepLinkOpened&&reportKey.test(pendingWitnessId)&&publicRows.some(row=>row.id===pendingWitnessId)){
   publicDeepLinkOpened=true;open(pendingWitnessId);
  }
  const count=document.getElementById('ddWitnessPublicCount');
  if(count)count.textContent=publicRows.length+' published report'+(publicRows.length===1?'':'s')+' in the latest map sample';
  setSampleState('ready');
 }catch(error){
  setSampleState(sampleRead?'stale':'unavailable');
  note('Public witness reports could not be refreshed. Private draft saving still works.',true);
 }finally{loadingSample=false}
}

function mountVotes(){
 if(!window.DDCommunityVotes)return;
 document.querySelectorAll('[data-dd-witness-vote]').forEach(host=>{
  window.DDCommunityVotes.mount(host,'witness',host.dataset.ddWitnessVote);
 });
}
function hideDetail(){
 if(detail){detail.remove();detail=null;document.body.style.overflow='';}
}
function open(id,{report=false}={}){
 if(!reportKey.test(String(id||'')))return;
 const item=publicRows.find(x=>x.id===id);
 if(!item)return;
 hideDetail();
 detail=make('section','dd-witness-report-dialog');
 detail.setAttribute('role','dialog');
 detail.setAttribute('aria-modal','true');
 detail.setAttribute('aria-label','Public witness report');
 const card=make('article','card dd-witness-report');
 const inner=make('div','card-body');
 const close=make('button','outline','✕ Close');
 close.type='button';close.addEventListener('click',hideDetail);
 const topbar=make('div','dd-witness-report-topbar');topbar.append(close);
 inner.append(topbar,make('h2','',item.category));
 inner.append(make('p','muted small',item.city+', '+item.country+' · '+item.event_date));
 inner.append(make('p','dd-witness-warning','Unverified personal account; location shown is an approximate town or city.'));
 const body=make('p');body.style.whiteSpace='pre-wrap';body.textContent=item.story;inner.append(body);
 const actionBar=make('div','dd-witness-action-rail dd-action-rail');
 const votes=make('div');votes.dataset.ddWitnessVote=item.id;actionBar.append(votes);
 const link='https://uapdisclosuredesk.com/?dd_tab=mapPage&dd_witness='+encodeURIComponent(item.id);
 const title='Witness report · '+item.category+' · '+item.city+', '+item.country;
 const star=make('button','dd-action-board');star.type='button';star.title='Add public report to Board';
 star.setAttribute('aria-label','Add witness report to Investigation Board');
 star.dataset.bookmarkUrl=link;star.dataset.bookmarkLabel=title;
 const starIcon=make('span','','☆');starIcon.dataset.starIcon='';star.append(starIcon);
 star.onclick=()=>window.DDSavePublicLinkToBoard?.(title,link);
 const share=make('button','dd-action-share');share.type='button';share.title='Share public report';
 share.setAttribute('aria-label','Share public witness report');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 for(const [tag,attrs] of [['circle',{cx:'18',cy:'5',r:'3'}],['circle',{cx:'6',cy:'12',r:'3'}],
  ['circle',{cx:'18',cy:'19',r:'3'}],['path',{d:'m8.7 10.4 6.6-3.8 M8.7 13.6l6.6 3.8'}]]){
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);svg.append(n);
 }
 share.append(svg);share.onclick=()=>void window.DDSharePublicLink?.(title,link);
 actionBar.append(star,share);inner.append(actionBar);
 const flagBox=make('div','dd-witness-report-actions');
 const flag=make('button','outline','⚑ Flag this report');
 flag.type='button';
 const reasons=make('select','field');
 reasons.setAttribute('aria-label','Reason for reporting this witness submission');
 [['','Select report reason'],['spam','Spam / fabrication'],['abuse','Abusive content'],['privacy','Private or identifying details'],['harassment','Harassment'],['other','Other rule violation']].forEach(([v,l])=>{const option=make('option','',l);option.value=v;reasons.append(option)});
 const submit=make('button','outline','Submit flag');
 submit.type='button';
 const status=make('p','muted small');status.setAttribute('role','status');
 const reasonBox=make('div');reasonBox.hidden=!report;
 reasonBox.append(reasons,submit,status);
 flag.onclick=()=>{reasonBox.hidden=false;reasons.focus()};
 submit.onclick=async()=>{
  if(!enabled||!client())return;
  const {data:{user},error}=await client().auth.getUser();
  if(error||!user||user.is_anonymous){
   status.textContent='Please sign in under Boards → My Account before flagging.';return;
  }
  if(!reasons.value){status.textContent='Choose a reason first.';return;}
  submit.disabled=true;status.textContent='Submitting your report…';
  try{
   const {error:flagError}=await client().from('dd_witness_report_flags')
    .insert({report_id:item.id,reporter_id:user.id,reason:reasons.value});
   if(flagError)throw flagError;
   status.textContent='Report flagged. Thank you for helping moderate the community.';
   submit.disabled=true;
   // After the fifth unique flag, server hides the report from map/list.
   await load();
   if(!publicRows.some(x=>x.id===item.id)){
    status.textContent='This report is now hidden pending moderation.';
   }
  }catch(e){
   status.textContent='Flag was not accepted. You may already have flagged this report.';
   submit.disabled=false;
  }
 };
 flagBox.append(flag);topbar.append(flagBox);inner.append(reasonBox);
 const rules=make('a','outline','Community Rules');
 rules.href='/community-rules.html#flagging';inner.append(rules);
 card.append(inner);detail.append(card);document.body.append(detail);
 detail.addEventListener('click',e=>{if(e.target===detail)hideDetail()});
 document.body.style.overflow='hidden';
 mountVotes();window.DDRefreshBoardStars?.();close.focus();
 if(report){flag.onclick()}
}
// Supabase functions.invoke wraps non-2xx responses in an HTTP error. Read the
// safe server-supplied message (409 duplicate, 429 quota, 422 invalid location)
// instead of exposing a generic "non-2xx" error to the researcher.
async function submissionError(error){
 try{
  const response=error?.context;
  if(response&&typeof response.clone==='function'){
   const body=await response.clone().json();
   if(body&&typeof body.error==='string')return body.error;
  }
 }catch(_){}
 return String(error?.message||'Please try again.');
}
let reviewBody=null,reviewOwner=null,reviewGeneration=0;
const byId=id=>document.getElementById(id);
function updateReviewConfirm(){byId('ddWitnessConfirmPublish').disabled=busy||!reviewBody||!reviewOwner||!byId('witnessPublicConsent').checked}
function reviewStatus(text,signIn=false){const status=byId('ddWitnessReviewStatus');status.replaceChildren(document.createTextNode(text));if(signIn){const a=make('a','outline','Sign in or create an account');a.href='/?dd_tab=profilePage';status.append(document.createElement('br'),a)}}
async function openReview(){
 if(!enabled){note('Public witness submissions are not available yet. Your private draft is safe.',true);return}
 if(busy)return;
 const d=ddWitnessFields(),missing=ddWitnessMissing(d);
 const invalid=ddWitnessPrivacyError({...d,context:'',duration:''});
 if(invalid){note(invalid,true);byId('reportStory').focus();return}
 if(missing.length){const message='Your private draft can be saved now. Public review still needs: '+missing.join(', ')+'.';note(message,true);byId('formStatus').textContent=message;const validation=byId('ddWitnessValidation');validation.textContent=message;validation.hidden=false;
  byId(missing[0].startsWith('known')?'ddWitnessDatePrecision':missing[0].startsWith('town')?'reportCity':missing[0].startsWith('country')?'reportCountry':'reportStory').focus();return}
 // Only the exact reviewed public fields are sent. No private draft ID, context,
 // duration, address, coordinates or stored consent can enter this payload.
 reviewBody={category:d.type,event_date:d.date,approximate_time:d.time,city:d.city,country:d.country,story:d.story};
 reviewOwner=null;const generation=++reviewGeneration;
 const dlg=byId('ddWitnessReviewDialog'),preview=byId('ddWitnessReviewPreview');
 preview.replaceChildren(make('p','','Category: '+d.type),make('p','','Date: '+d.date+(d.time?' · Approximate time: '+d.time:'')),make('p','','Approximate location: '+d.city+', '+d.country),make('h3','','Public description'),make('p','',d.story));
 byId('anonymous').checked=true;byId('witnessPublicConsent').checked=false;updateReviewConfirm();reviewStatus('Checking registered-account access…');
 dlg.showModal();byId('ddWitnessReviewCancel').focus();
 const c=client();if(!c){reviewStatus('Publishing service unavailable. Nothing has been sent; keep a private draft.');return}
 try{const {data,error}=await c.auth.getUser();if(generation!==reviewGeneration||!dlg.open)return;if(error||!data?.user||data.user.is_anonymous){reviewStatus('A registered account is required to publish. Your report has not been sent.',true);return}
  reviewOwner=data.user.id;reviewStatus('Review the exact public fields and tick the agreement when you are ready.');updateReviewConfirm()
 }catch{if(generation===reviewGeneration&&dlg.open)reviewStatus('Could not check your account. Nothing has been sent; try again or save privately.',true)}
}
async function publish(){
 const dlg=byId('ddWitnessReviewDialog'),consent=byId('witnessPublicConsent'),button=byId('ddWitnessConfirmPublish'),cancel=byId('ddWitnessReviewCancel');
 if(!enabled||busy||!dlg.open||!reviewBody||!reviewOwner||!consent.checked)return;
 const generation=reviewGeneration,owner=reviewOwner,body={...reviewBody,anonymous:byId('anonymous').checked,publicConsent:true};
 busy=true;button.disabled=true;cancel.disabled=true;consent.disabled=true;byId('anonymous').disabled=true;
 reviewStatus('Verifying account and broad town location…');
 try{
  const c=client();if(!c)throw Error('Publishing service unavailable. Save privately instead.');
  const {data:auth,error:loginError}=await c.auth.getUser();
  if(generation!==reviewGeneration||!dlg.open||loginError||!auth?.user||auth.user.is_anonymous||auth.user.id!==owner){reviewOwner=null;throw Error('Account changed or could not be verified. Close and reopen the review before publishing.')}
  const {data,error}=await c.functions.invoke('dd-witness-submit',{body});
  if(error)throw error;
  if(!data?.ok||!reportKey.test(String(data.id||'')))throw Error(data?.error||'Unable to confirm public submission.');
  note(data.status==='approved'?'Published to the community map. Your approximate location is '+data.city+', '+data.country+'.':'Submission accepted. Check the public map for its current review status.');
  // Keep any existing saved private draft; only clear the editable form.
  ddCancelDraftEdit();dlg.close();await load();
  byId('mapViewMode').value='witness';byId('mapViewMode').dispatchEvent(new Event('change',{bubbles:true}));
 }catch(error){
  const msg=await submissionError(error);
  // No draft deletion or reset on failure. A retry requires a fresh checkbox.
  consent.checked=false;reviewStatus('Not published. Your form has not been cleared. '+String(msg).slice(0,190));
 }finally{busy=false;cancel.disabled=false;consent.disabled=false;byId('anonymous').disabled=false;updateReviewConfirm()}
}
function init(){
 const form=document.getElementById('witnessForm'),btn=document.getElementById('ddWitnessPublish');
 if(!form||!btn)return;
 const count=make('p','muted small');count.id='ddWitnessPublicCount';
 count.textContent='Checking published witness reports…';
 const countHost=document.getElementById('myDrafts')?.parentElement;
 countHost?.insertBefore(count,document.getElementById('ddPrivateDraftsHeading'));
 const status=make('p','muted small');status.id='ddWitnessPublicStatus';
 status.setAttribute('role','status');
 btn.parentElement?.append(status);
 if(!enabled){btn.hidden=true;count.textContent='Public submission is not yet enabled. Private drafts remain on this device.';return}
 const dlg=byId('ddWitnessReviewDialog');
 btn.addEventListener('click',()=>void openReview());
 byId('witnessPublicConsent').addEventListener('change',updateReviewConfirm);
 byId('ddWitnessConfirmPublish').addEventListener('click',()=>void publish());
 byId('ddWitnessReviewCancel').addEventListener('click',()=>{if(!busy)dlg.close()});
 dlg.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
 dlg.addEventListener('close',()=>{reviewGeneration++;reviewBody=null;reviewOwner=null;byId('witnessPublicConsent').checked=false;updateReviewConfirm();if(btn.isConnected)btn.focus({preventScroll:true})});
 document.addEventListener('click',e=>{
  const opener=e.target.closest('[data-dd-witness-open]');
  if(opener){e.preventDefault();open(opener.dataset.ddWitnessOpen);return}
  const flag=e.target.closest('[data-dd-witness-flag]');
  if(flag){e.preventDefault();open(flag.dataset.ddWitnessFlag,{report:true})}
 });
 void load();
 refreshTimer=setInterval(()=>{if(document.visibilityState==='visible')void load()},3*60*1000);
 window.addEventListener('pagehide',()=>{if(refreshTimer)clearInterval(refreshTimer);hideDetail()},{once:true});
}
window.DDWitnessReports=Object.freeze({cases,open,mountVotes,refresh:load,loadState:()=>sampleState});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
