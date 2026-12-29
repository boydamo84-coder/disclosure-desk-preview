/* Watch & Read — shared catalogue, member additions and five-report moderation. */
(()=>{'use strict';
const starterRows=[
 ['documentaries','The Phenomenon','2020','James Fox'],
 ['documentaries','Moment of Contact','2022','James Fox'],
 ['documentaries','The Age of Disclosure','2025','Dan Farah'],
 ['movies','Close Encounters of the Third Kind','1977','Steven Spielberg'],
 ['movies','Arrival','2016','Denis Villeneuve'],
 ['movies','Contact','1997','Robert Zemeckis'],
 ['books','UFOs: Generals, Pilots, and Government Officials Go on the Record','2010','Leslie Kean'],
 ['books','Passport to Magonia','1969','Jacques Vallée'],
 ['books','In Plain Sight','2021','Ross Coulthart'],
 ['podcasts','Confessions Of A UFO Insider — The David Grusch Revelations','2023','WEAPONIZED · Episode 21','https://www.youtube.com/watch?v=dc6V0O_OPJ0'],
 ['podcasts','Hollywood, The CIA & UFOs: The History Beyond Spielberg','2026','American Alchemy · Jesse Michels','https://www.youtube.com/watch?v=yJUBSuPh1pM'],
 ['podcasts','David Grusch: UFOs, Atomic Secrecy and Anti-Gravity Research','2023','American Alchemy · Jesse Michels','https://www.youtube.com/watch?v=kRO5jOa06Qw'],
 ['podcasts','WEAPONIZED #21 — The David Grusch Whistleblower Story','2023','WEAPONIZED · Corbell & Knapp','https://www.weaponizedpodcast.com/episodes-1/episode-number-21']
];
// Official publisher episode pages; these are unranked catalogue entries, NOT listening statistics.
// Episode #31 covers animal welfare rather than UFO investigations, so it is not included.
const weaponizedEpisodes=[1,2,3,4,5,6,7,8,9,10,11,12]
 .map(n=>['podcasts','WEAPONIZED — Episode #'+n,'2023–2024','Jeremy Corbell & George Knapp · WEAPONIZED',
 'https://www.weaponizedpodcast.com/'+(n<=30?'episodes-1/episode-number-':'episodes-2/episode-')+n]);
const otherPodcastEpisodes=[
 ['podcasts','Diana Pasulka: The Others, UFOs, AI, Death & the Vatican','2026','That UFO Podcast · Andy McGrillen','https://www.thatufopodcast.com/thatufopodcast/diana-pasulka-the-others-ufos-ai-death-amp-the-vatican'],
 ['podcasts','Dr Eric Davis: Recovered Craft, NHI Bodies and Government Contact','2026','That UFO Podcast · Andy McGrillen','https://www.thatufopodcast.com/thatufopodcast/dr-eric-davis-recovered-craft-nhi-bodies-and-government-contact'],
 ['podcasts','Chris Ramsay Returns: UFO Crashes, Disclosure Fatigue & Secret Technology','2026','That UFO Podcast · Andy McGrillen','https://www.thatufopodcast.com/thatufopodcast/chris-ramsay-returns-ufo-crashes-disclosure-fatigue-amp-secret-technology'],
 ['podcasts','If You Still Think UFOs Are Fake, Watch This — Ryan Graves Interview','2026','Daniel Dushy · Ryan Graves','https://www.youtube.com/watch?v=u9hCc2RTIhI']
];
const joeRoganEpisodes=[[1315,"Bob Lazar & Jeremy Corbell",2019],[1361,"Cmdr. David Fravor & Jeremy Corbell",2019],[1510,"George Knapp & Jeremy Corbell",2020],[1574,"Jacques Vallée & James Fox",2020],[1597,"Travis Walton",2021],[1645,"Christopher Mellon",2021],[1853,"Jeremy Corbell",2022],[1883,"Ryan Graves",2022],[1976,"James Fox",2023],[2028,"Jeremy Corbell & George Knapp",2023],[2065,"David Grusch",2023],[2091,"Diana Walsh Pasulka",2024],[2194,"Luis Elizondo",2024],[2244,"Ryan Graves",2024],[2246,"James Fox",2024],[2288,"Jacques Vallée",2025],[2314,"Hal Puthoff",2025],[2331,"Jesse Michels",2025],[2372,"Garry Nolan",2025],[2479,"Bob Lazar & Luigi Vendittelli",2026],[2560,"David Grusch",2026]]
 .map(([number,guest,year])=>['podcasts','Joe Rogan Experience #'+number+' — '+guest,String(year),'Joe Rogan Experience · '+guest,
 'https://jrelibrary.com/'+number+'-'+guest.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'/']);
const seenUrls=new Set();
const starter=[...starterRows,...otherPodcastEpisodes,...joeRoganEpisodes,...weaponizedEpisodes].filter(row=>{
 const url=row[4];if(url&&seenUrls.has(url))return false;
 if(url)seenUrls.add(url);return true;
}).map(([category,title,year,creator,url])=>({category,title,year,creator,url,id:(category+'-'+title).toLowerCase().replace(/[^a-z0-9]+/g,'-')}));
const key='dd_watch_read_saved_v1';
let client=null;
const db=()=>{const cfg=window.DD_COMMUNITY_TEST_CONFIG||{};if(!window.supabase||!cfg.url||!cfg.publishableKey||!['test','production'].includes(cfg.environment))return null;return client||(client=window.supabase.createClient(cfg.url,cfg.publishableKey));};
let scores={},mine={},available=false,busy=false;
let catalogue=[],catalogueState='loading',catalogueRequest=0,catalogueFingerprint='';
async function loadCatalogue(){
 const stamp=++catalogueRequest,c=db();
 if(!c){catalogue=[];catalogueState='unavailable';window.ddRenderWatchRead?.();return}
 try{const result=await c.rpc('dd_media_catalogue');if(stamp!==catalogueRequest)return;if(result.error||!Array.isArray(result.data))throw result.error||Error('Invalid catalogue');
  const next=result.data.filter(x=>x&&typeof x.id==='string'&&x.id.length<=150&&['documentaries','movies','books','podcasts'].includes(x.category)&&typeof x.title==='string').map(x=>({
   id:x.id,category:x.category,title:x.title,year:x.display_year||x.release_year||'',creator:x.creator||'',
   url:x.public_url?window.DDMediaSubmissions?.publicUrl(x.public_url):null,created_at:x.created_at,source_kind:x.source_kind
  }));
  const fingerprint=JSON.stringify(next),different=fingerprint!==catalogueFingerprint||catalogueState!=='ready';catalogueFingerprint=fingerprint;catalogue=next;catalogueState='ready';if(different)window.ddRenderWatchRead?.();
 }catch(e){if(stamp===catalogueRequest){catalogue=[];catalogueState='unavailable';window.ddRenderWatchRead?.()}}
}
async function loadVotes(){
 const c=db();if(!c){available=false;mine={};scores={};return;}
 available=false;mine={};scores={};
 try {
  const {data,error}=await c.rpc('dd_media_ranking');if(error)throw error;
  scores=Object.fromEntries((data||[]).map(v=>[v.title_id,v]));
  const {data:{user}}=await c.auth.getUser();
  mine={};
  if(user){
   const {data:rows,error:err}=await c.from('dd_media_votes').select('title_id,score,recommended').eq('user_id',user.id);
   if(err)throw err;
   mine=Object.fromEntries((rows||[]).map(v=>[v.title_id,v]));
  }
  available=true;
 }catch(ex){available=false;mine={};scores={};console.warn('Watch & Read voting not activated:',ex.message)}
}
async function castVote(item,patch){
 if(busy)return;
 const c=db();if(!c)return alert('Voting is unavailable.');
 const {data:{user}}=await c.auth.getUser();
 if(!user)return alert('Sign in to your Disclosure Desk account to vote.');
 if(!available)return alert('Community voting will open after the database is activated.');
 busy=true;
 try{
  const previous=mine[item.id]||{score:null,recommended:false};
  const next={...previous,...patch};
  const result=next.score===null&&!next.recommended
   ?await c.from('dd_media_votes').delete().eq('title_id',item.id).eq('user_id',user.id)
   :await c.from('dd_media_votes').upsert({title_id:item.id,user_id:user.id,score:next.score,recommended:next.recommended},{onConflict:'title_id,user_id'});
  if(result.error)throw result.error;
  await loadVotes();window.ddRenderWatchRead?.();
 }catch(ex){alert('Unable to save your rating: '+ex.message)}finally{busy=false}
}

let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
function node(tag,value){const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n}
function init(){
 const host=document.getElementById('ddWatchReadMount');if(!host)return;
 const section=node('div');section.className='section';section.id='ddWatchRead';
 section.append(node('p','Explore documentaries, films, books and podcast episodes. Editorial picks and community additions share the catalogue; additions are not independently verified.'));
 window.DDMediaSubmissions?.mount?.(section);
 const toolbar=node('div');toolbar.style.cssText='display:flex;gap:7px;flex-wrap:wrap;margin:12px 0';
 const list=node('div'),msg=node('p','Saved titles stay on this device. Added titles and links are public; optional notes stay private.');msg.className='muted small';
 let category='all',limit=10,sort='picks',query='',savedOnly=false,sourceFilter='all';
 const search=node('input');search.type='search';search.className='field';search.placeholder='Search titles, people or years…';search.setAttribute('aria-label','Search all Watch and Read titles');search.style.width='100%';
 const filters=node('div');filters.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0';
 const savedButton=node('button','My list');savedButton.type='button';savedButton.className='outline';savedButton.setAttribute('aria-pressed','false');
 const source=node('select');source.className='field';source.style.maxWidth='100%';source.setAttribute('aria-label','Filter catalogue by source');
 for(const [v,l] of [['all','All sources'],['editorial','Editorial catalogue'],['member','Community additions']]){const o=node('option',l);o.value=v;source.append(o)}
 const clear=node('button','Clear filters');clear.type='button';clear.className='outline';
 const count=node('p');count.className='muted small';count.setAttribute('role','status');
 function resetPaging(){pendingShare=null;limit=10;render()}
 search.oninput=()=>{query=search.value;resetPaging()};
 savedButton.onclick=()=>{savedOnly=!savedOnly;resetPaging()};
 source.onchange=()=>{sourceFilter=source.value;resetPaging()};
 clear.onclick=()=>{query='';search.value='';savedOnly=false;sourceFilter='all';source.value='all';sort='picks';category='all';resetPaging()};
 filters.append(savedButton,source,clear);
 let pendingShare=new URLSearchParams(location.search).get('dd_media'),sharedFocused=false;
 if(!/^[A-Za-z0-9_-]{1,150}$/.test(pendingShare||''))pendingShare=null;
 function render(){
  const target=pendingShare&&catalogue.find(item=>item.id===pendingShare);
  if(target){category=target.category;query='';search.value='';savedOnly=false;sourceFilter='all';source.value='all';}
  const focused=toolbar.contains(document.activeElement)?document.activeElement.dataset.mediaControl:null;
  toolbar.replaceChildren();
  for(const [cat,label] of [['all','All titles'],['documentaries','Documentaries'],['movies','Movies'],['books','Books'],['podcasts','Podcasts']]){
   const b=node('button',label);b.type='button';b.className=category===cat?'chip active':'chip';b.dataset.mediaControl=cat;b.setAttribute('aria-pressed',String(category===cat));b.onclick=()=>{category=cat;resetPaging()};toolbar.append(b);
  }
  list.replaceChildren();
  if(catalogueState!=='ready'){
   const note=node('p',catalogueState==='loading'?'Loading catalogue…':'Catalogue temporarily unavailable. Please retry to see the current moderated list.');note.setAttribute('role','status');list.append(note);
   if(catalogueState==='unavailable'){const retry=node('button','Retry catalogue');retry.type='button';retry.className='outline';retry.dataset.mediaRetry='true';retry.onclick=async()=>{await loadCatalogue();if(!document.getElementById('watchRead')?.classList.contains('hidden')&&(document.activeElement===document.body||document.activeElement===retry))(list.querySelector('[data-media-retry]')||search).focus({preventScroll:true})};list.append(retry);
    const fallback=node('p','Your saved list needs the current moderated catalogue. While it is unavailable, browse publicly published source listings instead: ');const podcasts=node('a','Podcasts & Interviews');podcasts.href='/?dd_tab=podcasts';const videos=node('a','Disclosure videos');videos.href='/?dd_tab=clips';fallback.append(podcasts,document.createTextNode(' · '),videos);list.append(fallback)}
  }
  savedButton.setAttribute('aria-pressed',String(savedOnly));
  savedButton.textContent=savedOnly?'✓ My list':'My list';
  if(category==='podcasts'){const info=node('p','Browse recommended episodes, or discover source-linked interviews in Podcasts & Interviews.');info.className='muted small';const link=node('a','Open Podcasts & Interviews');link.href='/?dd_tab=podcasts';list.append(info,link);}
  const order=node('select');order.setAttribute('aria-label','Sort Watch and Read titles');
  for(const [v,l] of [['picks','Catalogue'],['newest','Newest additions'],['title','Title A–Z'],['score','Community rating'],['recommended','Most recommended']]){
    const opt=node('option',l);opt.value=v;opt.disabled=!available&&['score','recommended'].includes(v);order.append(opt);
  }
  if(!available&&['score','recommended'].includes(sort))sort='picks';order.dataset.mediaControl='sort';order.value=sort;order.onchange=()=>{sort=order.value;resetPaging()};toolbar.append(order);if(focused)[...toolbar.querySelectorAll('[data-media-control]')].find(el=>el.dataset.mediaControl===focused)?.focus({preventScroll:true});
  const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const candidates=catalogue.filter(v=>(category==='all'||v.category===category)&&(!savedOnly||saved[v.id])&&(sourceFilter==='all'||(sourceFilter==='member'?v.source_kind==='member':v.source_kind!=='member'))&&terms.every(term=>[v.title,v.creator,v.year].join(' ').toLowerCase().includes(term)));
  if(sort==='title')candidates.sort((a,b)=>a.title.localeCompare(b.title));
  if(sort==='newest')candidates.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
  if(available&&['score','recommended'].includes(sort))candidates.sort((a,b)=>{
    const x=scores[a.id]||{},y=scores[b.id]||{};
    const value=t=>sort==='score'?(Number(t.ratings)>=5?Number(t.average_score)||0:0):Number(t.recommendations)||0;
    return value(y)-value(x)||a.title.localeCompare(b.title);
  });
  const visible=candidates.slice(0,limit);
  count.textContent=catalogueState==='ready'?('Showing '+visible.length+' of '+candidates.length+' matching titles · '+catalogue.length+' public titles'+(savedOnly?' · Saved on this device':'')):'';
  if(catalogueState==='ready'&&!candidates.length){const note=node('p',savedOnly?'No saved titles match these filters. Save a title using its + button.':'No titles match. Try another search or clear the filters.');list.append(note);}

  // An older catalogue item may be outside the first 10: show it first.
  if(target){const i=visible.findIndex(item=>item.id===target.id);if(i>=0)visible.splice(i,1);visible.unshift(target);}
  if(pendingShare&&catalogueState==='ready'&&!target){const note=node('p','Shared title is not in the currently available public catalogue.');note.setAttribute('role','status');list.append(note);}
  for(const item of visible){
   const card=node('article');card.className='card dd-media-card';card.dataset.mediaId=item.id;
   const content=node('div');content.className='dd-media-content';card.append(content);
   const rail=node('div');rail.className='dd-media-actions dd-action-rail';rail.setAttribute('role','group');rail.setAttribute('aria-label','Title actions');
   const name=item.url?node('a',item.title):node('strong',item.title);if(item.url){name.href=item.url;name.target='_blank';name.rel=item.source_kind==='member'?'noopener noreferrer nofollow ugc':'noopener noreferrer';name.style.cssText='display:block;font-weight:750;color:#e7c58a;text-decoration:underline;text-underline-offset:3px;margin-bottom:6px'}content.append(name,node('p',[item.year,item.creator].filter(Boolean).join(' · ')),node('p',item.source_kind==='member'?'Community addition · Not independently verified':'Editorial catalogue · Recommendation, not evidence'));
   if(item.id==='books-unidentified-an-investigation-into-the-2026-uap-releases'){
    const note=node('p','Submitted by the author · Examines the nine 2026 PURSUE releases case by case, according to the author. This is a catalogue recommendation, not an independent review.');
    note.className='muted small';const links=node('p');
    for(const [label,url] of [['Kindle & official reading sample','https://www.amazon.com/dp/B0HVPKZQCS'],['Paperback','https://www.amazon.com/dp/B0HX1GW7H7']]){
     if(links.childNodes.length)links.append(document.createTextNode(' · '));
     const a=node('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
    }
    content.append(note,links);
   }
   if(!item.url){const note=node('p','No source link listed for this title.');note.className='muted small';content.append(note);}
   else{const note=node('p','External link · '+new URL(item.url).hostname);note.className='muted small';content.append(note);}
   const save=node('button',saved[item.id]?'✓':'＋');save.type='button';save.className='dd-media-save';
   save.setAttribute('aria-label',(saved[item.id]?'Remove ':'Add ')+item.title+(saved[item.id]?' from my list':' to my list'));save.title=saved[item.id]?'On my list · Remove':'Add to my list';save.setAttribute('aria-pressed',String(!!saved[item.id]));
   save.onclick=()=>{if(saved[item.id])delete saved[item.id];else saved[item.id]=true;try{localStorage.setItem(key,JSON.stringify(saved))}catch{}render();const replacement=[...list.querySelectorAll('.dd-media-card')].find(card=>card.dataset.mediaId===item.id)?.querySelector('.dd-media-save');(replacement||savedButton).focus({preventScroll:true})};
   rail.append(save);
   const share=node('button','Share');share.type='button';share.className='dd-action-share';share.setAttribute('aria-label','Share '+item.title);share.title='Share';
   share.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.4 6.6-3.8 M8.7 13.6l6.6 3.8"/></svg>';
   const discussionLink=new URL('/',location.origin);discussionLink.searchParams.set('dd_tab','watchRead');discussionLink.searchParams.set('dd_discussion','media:'+item.id);
   const board=node('button','☆');board.type='button';board.className='dd-action-board';board.title='Add to Board';board.setAttribute('aria-label','Add '+item.title+' to an Investigation Board');
   board.dataset.bookmarkUrl=discussionLink.href;board.dataset.bookmarkLabel=item.title;board.innerHTML='<span data-star-icon>☆</span>';
   board.onclick=()=>window.DDSavePublicLinkToBoard?.(item.title,discussionLink.href);
   share.onclick=()=>{const url=window.DDPublicRecordLink?.('media',item.id)||discussionLink.href;window.DDSharePublicLink?.(item.title,url)};rail.append(board,share);window.DDMediaSubmissions?.attachReport?.(rail,item);card.append(rail);
   const comments=node('div');comments.className='dd-news-inline-comments';comments.dataset.newsComments='media:'+item.id;comments.dataset.commentsTitle=item.title;comments.dataset.commentsCollapsed='true';card.append(comments);
   const summary=node('p',available
     ?((scores[item.id]?.ratings||0)+' ratings · '+(Number(scores[item.id]?.ratings)>=5&&scores[item.id]?.average_score!=null?Number(scores[item.id].average_score).toFixed(1)+'/10':scores[item.id]?.ratings?'Average shown after 5 ratings':'Not yet rated')+' · '+(scores[item.id]?.recommendations||0)+' recommendations')
     :'Community ratings coming soon · no votes displayed yet');
   summary.className='muted small';content.append(summary);
   const rating=node('select');rating.setAttribute('aria-label','Rate '+item.title);
   for(const [v,l] of [['','Your rating: —'],...Array.from({length:10},(_,i)=>[String(i+1),(i+1)+'/10'])]){
     const option=node('option',l);option.value=v;rating.append(option);
   }
   rating.value=mine[item.id]?.score==null?'':String(mine[item.id].score);
   rating.disabled=!available;rating.onchange=()=>castVote(item,{score:rating.value?Number(rating.value):null});
   const recommend=node('button','👍 '+Math.max(0,Number(scores[item.id]?.recommendations)||0));recommend.type='button';recommend.className='dd-media-recommend';recommend.disabled=!available;recommend.title=mine[item.id]?.recommended?'Remove recommendation':'Recommend';recommend.setAttribute('aria-label',(mine[item.id]?.recommended?'Remove recommendation for ':'Recommend ')+item.title);recommend.setAttribute('aria-pressed',String(!!mine[item.id]?.recommended));
   recommend.onclick=()=>castVote(item,{recommended:!mine[item.id]?.recommended});
   const ratings=node('div');ratings.className='dd-media-ratings';ratings.hidden=true;ratings.id='dd-media-rating-'+item.id.replace(/[^a-z0-9-]/gi,'-');ratings.append(rating);
   const rate=node('button','★ Rate');rate.type='button';rate.className='dd-media-rate';rate.title='Rate this title';rate.setAttribute('aria-label','Rate '+item.title);rate.setAttribute('aria-expanded','false');rate.setAttribute('aria-controls',ratings.id);
   rate.onclick=()=>{ratings.hidden=!ratings.hidden;rate.setAttribute('aria-expanded',String(!ratings.hidden));if(!ratings.hidden)rating.focus({preventScroll:true})};
   rail.prepend(rate,recommend);card.append(ratings);list.append(card);
   if(target&&item.id===target.id){card.style.outline='2px solid #e4c58b';if(!sharedFocused){sharedFocused=true;requestAnimationFrame(()=>card.scrollIntoView({block:'center',behavior:'smooth'}));}}
  }
  if(candidates.length>limit){const more=node('button','Show '+Math.min(20,candidates.length-limit)+' more titles');more.type='button';more.className='outline';more.onclick=()=>{limit+=20;render();list.querySelectorAll('.dd-media-card')[Math.max(0,limit-20)]?.scrollIntoView({block:'start'})};list.append(more)}
 }
 section.append(search,filters,toolbar,count,list,msg);host.append(section);window.ddRenderWatchRead=render;render();loadVotes().then(render);void loadCatalogue();
 window.addEventListener('dd-media-catalogue-changed',event=>{if(event.detail?.category){category=event.detail.category;query='';search.value='';savedOnly=false;sourceFilter='all';source.value='all';limit=10;}if(event.detail?.newest)sort='newest';void loadCatalogue();void loadVotes().then(render)});
 window.setInterval(()=>{const page=document.getElementById('watchRead');if(page&&!page.classList.contains('hidden')&&document.visibilityState==='visible')void loadCatalogue()},15000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void loadCatalogue()});
 const c=db();c?.auth.onAuthStateChange(()=>{mine={};scores={};available=false;render();setTimeout(()=>loadVotes().then(render),0)});
}
/* Read-only podcast discovery: source-linked public-directory entries, never voting or playback telemetry. */
function initEpisodeDirectory(){
 const host=document.getElementById('ddPodcastEpisodes');if(!host)return;
 let rows=[],limit=12,state='loading',requested=false;
 const params=new URLSearchParams(location.search);let wantedShow=(params.get('podcast_show')||'').slice(0,160);
 const search=node('input');search.type='search';search.className='field';search.style.width='100%';search.placeholder='Search guest, title, show or year…';search.setAttribute('aria-label','Search podcast interviews');search.value=(params.get('podcast_q')||'').slice(0,160);
 const show=node('select');show.className='field';show.style.maxWidth='100%';show.setAttribute('aria-label','Filter by podcast show');
 const sort=node('select');sort.className='field';sort.setAttribute('aria-label','Sort podcast interviews');
 for(const [v,l] of [['recent','Newest dated first'],['old','Oldest dated first'],['title','Title A–Z']]){const o=node('option',l);o.value=v;sort.append(o)}
 sort.value=['recent','old','title'].includes(params.get('podcast_sort'))?params.get('podcast_sort'):'recent';
 const clear=node('button','Clear filters');clear.type='button';clear.className='outline';
 const filters=node('div');filters.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0';filters.append(show,sort,clear);
 const status=node('p');status.className='muted small';status.setAttribute('role','status');
 const list=node('div');host.replaceChildren(search,filters,status,list);
 function setShows(){show.replaceChildren();for(const [value,label] of [['','All shows'],...[...new Set(rows.map(r=>r.show))].sort().map(v=>[v,v])]){const o=node('option',label);o.value=value;show.append(o)}if([...show.options].some(o=>o.value===wantedShow))show.value=wantedShow;}
 function render(){
  list.replaceChildren();const terms=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered=rows.filter(r=>(!show.value||r.show===show.value)&&terms.every(t=>[r.title,r.show,r.date,...r.people.map(p=>p.name)].join(' ').toLowerCase().includes(t)));
  filtered.sort((a,b)=>sort.value==='title'?a.title.localeCompare(b.title):!a.date&&b.date?1:a.date&&!b.date?-1:sort.value==='old'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
  status.textContent=state==='loading'?'Loading public episode listings…':state==='unavailable'?'Episode listings unavailable. Curated show links remain below.':('Showing '+Math.min(limit,filtered.length)+' of '+filtered.length+' matching episodes · '+rows.length+' source-linked listings'+(state==='partial'?' · Some listings could not load':''));
  if(state==='unavailable'||state==='partial'){const retry=node('button','Retry episode listings');retry.type='button';retry.className='outline';retry.onclick=()=>void load();list.append(retry);}
  if(!filtered.length&&state!=='loading'&&state!=='unavailable')list.append(node('p','No episodes match these filters. Try another search or clear filters.'));
  for(const r of filtered.slice(0,limit)){
   const card=node('article');card.className='card resource-card';const content=node('div');content.className='card-body';
   const title=node('h3',r.title),meta=node('p',r.show+' · '+(r.date||'Date not listed'));meta.className='muted small';
   const a=node('a',r.date?'Open episode listing ↗':'Open source listing ↗');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
   const people=node('p','Related public profiles: ');r.people.forEach((p,i)=>{if(i)people.append(document.createTextNode(' · '));const link=node('a',p.name);link.href='/who-is-who?person='+encodeURIComponent(p.id);people.append(link)});
   const board=node('button','☆ Add source to Board');board.type='button';board.className='outline';board.onclick=()=>window.DDSavePublicLinkToBoard?.(r.title,r.url);
   const actions=node('div');actions.className='source-links';actions.append(a,board);
   content.append(title,meta,people,actions);card.append(content);list.append(card);
  }
  if(filtered.length>limit){const more=node('button','Show '+Math.min(12,filtered.length-limit)+' more episodes');more.type='button';more.className='outline';more.onclick=()=>{const previous=limit;limit+=12;render();list.querySelectorAll('article')[previous]?.scrollIntoView({block:'start'})};list.append(more)}
 }
 async function load(){
  if(requested)return;requested=true;state='loading';render();
  const files=['/data/public-people-directory.json','/data/public-people-directory-additions-m58.json'];
  const results=await Promise.allSettled(files.map(async path=>{const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error('Unavailable');const data=await r.json();if(!Array.isArray(data.people))throw Error('Invalid catalogue');return data}));
  const byUrl=new Map();
  for(const [i,result] of results.entries()){
   if(result.status!=='fulfilled')continue;
   const d=result.value;if(i===1&&!Array.isArray(d.enabledProfileIds))continue;
   for(const p of d.people){if(i===1&&!d.enabledProfileIds.includes(p.id))continue;if(typeof p.id!=='string'||typeof p.name!=='string')continue;
    for(const ep of Array.isArray(p.podcastEpisodes)?p.podcastEpisodes:[]){
     const url=window.DDMediaSubmissions?.publicUrl(ep.url);if(!url||typeof ep.title!=='string'||typeof ep.show!=='string')continue;
     const u=new URL(url);let key=url;
     if(u.hostname==='podcasts.apple.com'&&u.searchParams.has('i'))key='apple:'+u.searchParams.get('i');
     if(u.hostname==='www.youtube.com'&&u.searchParams.has('v'))key='youtube:'+u.searchParams.get('v');
     if(!byUrl.has(key))byUrl.set(key,{url,title:ep.title,show:/^(?:the )?joe rogan experience$/i.test(ep.show)?'Joe Rogan Experience':ep.show,date:/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(ep.date||'')?ep.date:'',people:[]});
     const entry=byUrl.get(key);if(!entry.people.some(x=>x.id===p.id))entry.people.push({id:p.id,name:p.name});
    }
   }
  }
  rows=[...byUrl.values()];state=results.every(r=>r.status==='fulfilled')?'ready':results.some(r=>r.status==='fulfilled')?'partial':'unavailable';requested=false;setShows();render();
 }
 function filter(){limit=12;wantedShow=show.value;const url=new URL(location.href);
  for(const [key,value] of [['podcast_q',search.value.trim().slice(0,160)],['podcast_show',wantedShow],['podcast_sort',sort.value==='recent'?'':sort.value]]){if(value)url.searchParams.set(key,value);else url.searchParams.delete(key)}
  history.replaceState(history.state,'',url);render()}
 search.oninput=filter;show.onchange=filter;sort.onchange=filter;clear.onclick=()=>{search.value='';show.value='';sort.value='recent';filter();search.focus()};
 setShows();render();
 const podcastSection=document.getElementById('podcasts');
 if(!podcastSection||!podcastSection.classList.contains('hidden'))void load();
 else{const observer=new MutationObserver(()=>{if(!podcastSection.classList.contains('hidden')){observer.disconnect();void load()}});observer.observe(podcastSection,{attributes:true,attributeFilter:['class']});}
}
function start(){init();initEpisodeDirectory()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
