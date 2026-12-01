/* Public metadata search. Fetches only allowlisted public catalogue files.
 * Search terms are processed locally, never sent to upstream news providers.
 * No account APIs, localStorage, private research data or community data.
 */
(()=>{
'use strict';
const $=id=>document.getElementById(id),form=$('ddUniversalForm');
if(!form)return;
const query=$('ddUniversalQuery'),tabs=$('ddSearchTabs'),format=$('ddSearchFormat'),sort=$('ddSearchSort'),list=$('ddSearchList'),status=$('ddSearchStatus'),coverage=$('ddSearchCoverage'),section=$('ddSearchResultsSection'),pager=$('ddSearchPager'),retry=$('ddSearchRetry');
const types=['All','Cases','People','Documents','Archive','News','Videos','Tools'],pageSize=20;
const categories={All:'All',Cases:'Cases',People:'People',Documents:'Documents',Archive:'Archive',News:'News',Videos:'Videos',Tools:'Tools & guides'};
const formats={official:'Official / archival',science:'Scientific',media:'Media / reporting',editorial:'Editorial',other:'Other / unclassified'};
const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const make=(tag,value,cls)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e};
const safeExternal=s=>{try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}};
const safeLocal=s=>typeof s==='string'&&/^\/(?!\/)[^\s<>"'\\]{1,500}$/.test(s)?s:'';
const dateCmp=(a,b)=>(Number(b.year)||0)-(Number(a.year)||0);
const cmp=(a,b)=>a.title.localeCompare(b.title,'en',{sensitivity:'base',numeric:true});
let index=null,news=null,loading=null,failedIndex=false,newsState='',newsDate='',state,prepared=[],queryCache=null,titleVocabulary=new Map();
function parseState(){
 const p=new URLSearchParams(location.search),n=Number(p.get('page'));
 return {q:(p.get('q')||'').trim().slice(0,160),type:types.includes(p.get('type'))?p.get('type'):'All',format:Object.hasOwn(formats,p.get('source'))?p.get('source'):'',sort:['relevance','newest','az'].includes(p.get('sort'))?p.get('sort'):'relevance',page:Number.isSafeInteger(n)&&n>0?Math.min(n,100000):1};
}
function writeState(push=false){
 const u=new URL('/search',location.origin);
 if(state.q)u.searchParams.set('q',state.q);
 if(state.type!=='All')u.searchParams.set('type',state.type);
 if(state.format)u.searchParams.set('source',state.format);
 if(state.sort!=='relevance')u.searchParams.set('sort',state.sort);
 if(state.page>1)u.searchParams.set('page',String(state.page));
 if(location.pathname+location.search!==u.pathname+u.search)history[push?'pushState':'replaceState'](null,'',u.pathname+u.search);
}
async function json(url,timeout=12000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(timer)}
}
function unpack(data){
 if(data?.version!==1||!Array.isArray(data.dicts)||data.dicts.length!==6||!Array.isArray(data.rows)||data.rows.length>40000)throw Error('Unexpected catalogue');
 return data.rows.map(r=>{
  if(!Array.isArray(r)||r.length!==12)throw Error('Invalid catalogue row');
  const [type,title,href,publisher,year,dateLabel,description,recordStatus,source,format,keywords,featured]=r,d=data.dicts;
  return {type:d[0][type],title,href,publisher:d[1][publisher],year,dateLabel:d[2][dateLabel],description:d[3][description],status:d[4][recordStatus],source,format:d[5][format],keywords,featured:!!featured};
 }).filter(r=>types.includes(r.type)&&r.type!=='All'&&typeof r.title==='string'&&safeLocal(r.href));
}
const DD_NEWS_OFF_TOPIC=/\b(?:gta(?:\s*[-:]?\s*(?:\d+|vi|v))?|grand theft auto|playstation|xbox|nintendo switch|fortnite|roblox|minecraft|red dead redemption|video[ -]?games?|gaming guides?|quest guides?|walkthroughs?|cheat codes?|ufo moviez|market data|stock price|share price|token price|quarterly results|ebitda|wtf)\b/i;
const DD_NEWS_UNSUITABLE_SOURCE=/^(?:x|twitter|facebook|reddit|youtube|instagram|tiktok|threads|discord|google news(?: rss)?|aol(?:\.[a-z.]+)?|yahoo(?: news)?(?: [\w -]+)?|inkl|newsbreak(?::.*)?|newswav|breaking news, latest news and videos|medium|playdayone|softonic|khel now|unboxholics|foro3d|ign|gamespot|kotaku|polygon|game rant|gamerant|pc gamer|eurogamer)$/i;
const DD_NEWS_UNSUITABLE_HOSTS='x.com twitter.com t.co facebook.com fb.com reddit.com redd.it youtube.com youtu.be instagram.com tiktok.com threads.net threads.com discord.com discord.gg aol.com aol.co.uk aol.ca yahoo.com yahoo.co.uk inkl.com newsbreak.com newswav.com softonic.com ign.com gamespot.com kotaku.com polygon.com gamerant.com pcgamer.com eurogamer.net'.split(' ');
const DD_NEWS_ENTERTAINMENT=/\|\s*(?:movies?|film|cinema|television|tv reviews?)\s*$|\b(?:movie|film|cinema|tv) review\b/i;
const DD_NEWS_CRYPTID=/\b(?:bigfoot|sasquatch|cryptids?|yeti|loch ness monster|chupacabra|mothman)\b/i;
const DD_NEWS_UAP_ANGLE=/\b(?:uaps?|ufos?|unidentified (?:anomalous|aerial|flying))\b/i;
function ddNewsEditorialEligible(row){
 if(!row||typeof row.headline!=='string'||!row.headline.trim()||DD_NEWS_OFF_TOPIC.test(row.headline)||DD_NEWS_ENTERTAINMENT.test(row.headline)||(DD_NEWS_CRYPTID.test(row.headline)&&!DD_NEWS_UAP_ANGLE.test(row.headline))||typeof row.source!=='string'||!row.source.trim()||DD_NEWS_UNSUITABLE_SOURCE.test(row.source.trim()))return false;
 if(/^(?:social(?:[ _-]media)?|gaming|forum|aggregator|unattributed)$/i.test(String(row.sourceType||'').trim()))return false;
 for(const field of ['url','publisherUrl']){
  if(!row[field])continue;
  try{const host=new URL(row[field]).hostname.toLowerCase().replace(/\.$/,'');if(DD_NEWS_UNSUITABLE_HOSTS.some(domain=>host===domain||host.endsWith('.'+domain)))return false}catch{return false}
 }
 return true;
}
const newsFeeds=[
 ['https://raw.githubusercontent.com/boydamo84-coder/disclosure-desk-preview/dev/mobile-video-performance-oct31/data/news-alerts.json','active public news feed'],
 ['https://raw.githubusercontent.com/boydamo84-coder/disclosure-desk-preview/main/data/news-alerts.json','public news mirror']
];
function newsRows(value){
 if(!Array.isArray(value))throw Error('Unexpected news list');
 const result=[],ids=new Set();
 const valid=value.flatMap(r=>[r,...(Array.isArray(r?.relatedCoverage)?r.relatedCoverage:[])]).filter(r=>ddNewsEditorialEligible(r)&&safeExternal(r.publisherUrl||r.url)&&Number.isFinite(Date.parse(r.date))&&typeof r.id==='string'&&/^[\w.:-]{1,160}$/.test(r.id));
 for(const r of valid.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))){
  const key=norm(r.headline)+'|'+norm(r.source);
  if(ids.has(r.id)||ids.has(key))continue;ids.add(r.id);ids.add(key);
  const url=safeExternal(r.publisherUrl||r.url);
  // Only categorise from explicit metadata or a clearly identifiable official
  // host. Unknown publisher type remains unclassified; this is not a rating.
  const sourceType=window.DDNewsSourceType?.type(r)||'other';
  result.push({type:'News',title:r.headline.replace(/&#39;/g,"'").slice(0,300),href:'/?dd_tab=discover&dd_news='+encodeURIComponent(r.id),publisher:String(r.source).slice(0,160),year:new Date(r.date).toISOString().slice(0,4),dateLabel:'Published '+new Date(r.date).toISOString().slice(0,10),description:'Source-linked reporting. Open the originating report for context.',status:'Publisher reporting; not independent confirmation',source:url,format:sourceType,keywords:[r.category,r.country].filter(Boolean).join(' ')});
  if(result.length>=5000)break;
 }
 return result;
}
function prep(rows){
 titleVocabulary=new Map();
 return rows.map(r=>{
  const nt=norm(r.title);
  for(const word of new Set(nt.split(' ')))if(/^[\p{L}]{4,32}$/u.test(word))titleVocabulary.set(word,(titleVocabulary.get(word)||0)+1);
  return {...r,nt,nk:norm(r.keywords),nb:norm([r.publisher,r.year,r.dateLabel,r.description,r.status,r.keywords,r.href].join(' '))};
 });
}
async function load(force=false){
 if(loading)return loading;
 if(index&&news&&!force)return;
 const tasks=[];
 const update=()=>{prepared=prep([...(index||[]),...(news||[])]);queryCache=null;render(false)};
 failedIndex=false;
 if(!index||force)tasks.push(json('/data/public-search-index.json?v=launch-acceptance').then(data=>{index=unpack(data);update()}).catch(()=>{failedIndex=!index}));
 if(!news||force)tasks.push((async()=>{
  let candidates=await Promise.allSettled([json('/data/news-alerts.json').then(newsRows),...newsFeeds.map(([url])=>json(url,8000).then(newsRows))]);
  const choices=candidates.map((r,i)=>r.status==='fulfilled'&&r.value.length?{rows:r.value,i}:null).filter(Boolean).sort((a,b)=>(b.rows[0].dateLabel.localeCompare(a.rows[0].dateLabel))||(b.i-a.i));
  if(choices.length){const best=choices[0];news=best.rows;newsDate=best.rows[0].dateLabel.replace('Published ','');newsState=best.i?newsFeeds[best.i-1][1]:'release news snapshot';}
  else if(!news)newsState='unavailable';
  update();
 })());
 loading=Promise.all(tasks).then(()=>{prepared=prep([...(index||[]),...(news||[])]);queryCache=null;loading=null;render(false);});
 render(false);return loading;
}
// Damerau-style bounded distance; only offer an explicit alternative on empty
// results. Never silently search for a different entity or alter source filters.
function distance(a,b){
 const d=Array.from({length:a.length+1},(_,i)=>[i]);
 for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 return d[a.length][b.length];
}
function suggestion(q){
 const words=norm(q).split(' ');
 if(words.length>5||/[0-9]/.test(q))return '';
 let changed=false;
 const replacement=words.map(word=>{
  if(word.length<4||word.length>32||titleVocabulary.has(word))return word;
  const max=word.length>=8?2:1;let best=null;
  for(const [candidate,count] of titleVocabulary){
   if(Math.abs(candidate.length-word.length)>max)continue;
   const edit=distance(word,candidate);if(edit>max)continue;
   if(!best||edit<best.edit||edit===best.edit&&count>best.count||edit===best.edit&&count===best.count&&candidate.localeCompare(best.candidate)<0)best={candidate,count,edit};
  }
  if(best){changed=true;return best.candidate}return word;
 }).join(' ');
 if(!changed)return '';
 // Do not propose a correction that has no matching catalogue title.
 return prepared.some(r=>(state.type==='All'||r.type===state.type)&&(!state.format||r.format===state.format)&&replacement.split(' ').every(w=>r.nt.includes(w)))?replacement:'';
}
const hasWord=(text,w)=>w.length<=3?(' '+text+' ').includes(' '+w+' '):text.includes(w);
function getMatches(){
 const q=norm(state.q);if(queryCache?.q===q&&queryCache?.source===state.format)return queryCache.matches;
 const words=q.split(' ').filter(Boolean);
 const matches=[];
 if(words.length)for(const r of prepared){
  if(state.format&&r.format!==state.format)continue;
  let score=0;
  if(r.nt===q)score=125;else if(r.nt.startsWith(q+' '))score=95;else if((' '+r.nt+' ').includes(' '+q+' '))score=82;else if(q.length>3&&r.nt.includes(q))score=75;
  else if(words.every(w=>hasWord(r.nt,w)))score=60;
  else if(words.every(w=>hasWord(r.nt,w)||hasWord(r.nk,w)))score=43;
  else if(words.every(w=>hasWord(r.nt,w)||hasWord(r.nb,w)))score=20;
  else continue;
  score+=r.featured?9:0;
  if(r.type==='People'&&r.nt===q)score+=20;
  if(r.format==='official'&&(r.type==='Documents'||r.type==='Archive')&&score>=75)score+=6;
  if(r.type==='Cases')score+=5;else if(r.type==='Documents'&&r.format==='official')score+=6;
  matches.push({r,score});
 }
 queryCache={q,source:state.format,matches};return matches;
}
function render(focus){
 format.value=state.format;sort.value=state.sort;
 section.hidden=!state.q;$('ddSearchBrowse').hidden=!!state.q;
 if(!state.q)return;
 const all=getMatches(),counts=Object.fromEntries(types.map(t=>[t,0]));counts.All=all.length;all.forEach(({r})=>counts[r.type]++);
 // Retain tab elements and focus through rerenders.
 for(const type of types){
  let b=tabs.querySelector('[data-search-type="'+type+'"]');
  if(!b){b=make('button');b.type='button';b.dataset.searchType=type;b.addEventListener('click',()=>{state.type=type;state.page=1;writeState(true);render(false)});tabs.append(b)}
  b.setAttribute('aria-pressed',String(type===state.type));b.replaceChildren(document.createTextNode(categories[type]),make('small',String(counts[type])));
 }
 const matches=all.filter(({r})=>state.type==='All'||r.type===state.type);
 matches.sort((a,b)=>state.sort==='newest'?dateCmp(a.r,b.r)||b.score-a.score||cmp(a.r,b.r):state.sort==='az'?cmp(a.r,b.r)||b.score-a.score:b.score-a.score||cmp(a.r,b.r));
 const pages=Math.max(1,Math.ceil(matches.length/pageSize));
 if(!loading){state.page=Math.min(state.page,pages);writeState(false)}
 const shown=matches.slice((Math.min(state.page,pages)-1)*pageSize,Math.min(state.page,pages)*pageSize);
 list.replaceChildren();
 for(const {r} of shown){
  const li=make('li'),label=make('span',r.type==='Archive'?'Archive catalogue entry':r.type,'dd-search-badge'),heading=make('h2'),a=make('a',r.title);
  a.href=safeLocal(r.href);heading.append(a);li.append(label,heading);
  const meta=[r.publisher,r.dateLabel||r.year,formats[r.format]].filter(Boolean).join(' · ');if(meta)li.append(make('p',meta,'dd-search-meta'));
  if(r.description)li.append(make('p',r.description));if(r.status)li.append(make('p',r.status,'dd-search-meta'));
  const url=safeExternal(r.source);if(url){const source=make('a','Original source ↗','dd-search-original');source.href=url;source.target='_blank';source.rel='noopener noreferrer';li.append(source)}
  list.append(li);
 }
 const hint=$('ddSearchSuggestion');hint.replaceChildren();hint.hidden=true;
 if(!loading&&index&&!matches.length){
  const proposed=suggestion(state.q);
  if(proposed){const b=make('button','Search for “'+proposed+'”','dd-search-secondary');b.type='button';b.onclick=()=>{query.value=proposed;state={...state,q:proposed,page:1};writeState(true);render(true)};hint.append(document.createTextNode('Did you mean: '),b);hint.hidden=false}
 }
 const partial=!!loading||failedIndex||!index||!news||newsState==='release news snapshot';
 status.textContent=loading?(matches.length?matches.length.toLocaleString()+' matches so far · loading remaining public catalogues…':'Searching public catalogues…'):matches.length?(matches.length.toLocaleString()+' '+(partial?'available ':'')+'matches · showing '+((state.page-1)*pageSize+1)+'–'+Math.min(state.page*pageSize,matches.length)):(partial?'No matches in the available catalogues. Some sources may be unavailable.':'No matches. Try a different name, case, identifier or clear the filters.');
 coverage.textContent=[index?index.length.toLocaleString()+' public catalogue entries':loading?'Catalogue loading':'Public catalogue unavailable',news?news.length.toLocaleString()+' news entries · '+newsState+' · latest dated '+newsDate:loading?'Checking public news':'News unavailable',partial&&!loading?'Results may be incomplete.':''].filter(Boolean).join(' · ');
 retry.hidden=!!loading||!partial;
 pager.hidden=pages<=1;
 $('ddSearchPageJump').hidden=pager.hidden;
 $('ddSearchPrev').disabled=state.page<=1;$('ddSearchNext').disabled=state.page>=pages;$('ddSearchPageInfo').textContent='Page '+Math.min(state.page,pages)+' of '+pages;
 if(focus){status.tabIndex=-1;status.focus({preventScroll:true});status.scrollIntoView({block:'start',behavior:'instant'})}
}
function changePage(delta){state.page+=delta;writeState(true);render(true)}
form.addEventListener('submit',e=>{e.preventDefault();state={...state,q:query.value.trim().slice(0,160),page:1};writeState(true);if(state.q)void load();render(false)});
format.addEventListener('change',()=>{state.format=format.value;state.page=1;writeState(true);render(false)});
sort.addEventListener('change',()=>{state.sort=sort.value;state.page=1;writeState(true);render(false)});
$('ddSearchClear').onclick=()=>{state={...state,type:'All',format:'',sort:'relevance',page:1};writeState(true);render(false)};
$('ddSearchPrev').onclick=()=>changePage(-1);$('ddSearchNext').onclick=()=>changePage(1);
$('ddSearchPageJump').querySelector('a').onclick=event=>{event.preventDefault();pager.focus();};
retry.onclick=()=>void load(true);
window.addEventListener('popstate',()=>{state=parseState();query.value=state.q;if(state.q)void load();render(false)});
state=parseState();query.value=state.q;if(state.q)void load();render(false);
})();
