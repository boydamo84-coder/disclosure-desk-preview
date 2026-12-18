/* House promotions: no advertiser API, tracking, external asset load, cookies or storage. */
(()=>{'use strict';
const MAIL='support@uapdisclosuredesk.com',guide='/?dd_tab=originalResearchPage&dd_sponsor=1';
const catalogue=Object.freeze([
 {id:'bds',brand:'BOYD DIGITAL STUDIOS',title:'We don’t build websites. We build solutions.',description:'Bespoke websites, apps and business tools. Designed around how you work.',cta:'Explore BDS',href:'https://boyddigitalstudios.com/',image:'/assets/house-bds-solutions.webp',external:true},
 {id:'desk',brand:'UAPDisclosureDesk',title:'Follow the evidence. Not the narrative.',description:'Official records. Historical cases. Independent research.',cta:'Start investigating',href:'/first-investigation.html',image:'/assets/house-dd-evidence.webp'},
 {id:'sponsor',brand:'FOUNDING SPONSORSHIP',title:'Your business here',description:'Connect with a curious audience.',cta:'Explore sponsorship',href:guide,image:'/assets/house-sponsor-your-business.webp'},
 {id:'bds-business',brand:'BOYD DIGITAL STUDIOS',title:'Your business. Your way.',description:'Websites, mobile apps and business tools.',cta:'Discover BDS',href:'https://boyddigitalstudios.com/',image:'/assets/house-bds-business.webp',external:true},
 {id:'desk-research',brand:'UAPDisclosureDesk',title:'The investigation starts here.',description:'News. Evidence archive. Research studio.',cta:'Explore UAPDisclosureDesk',href:'/?dd_tab=originalResearchPage',image:'/assets/house-dd-investigation.webp'},
 {id:'euexia',brand:'EUEXIA',title:'Curious about your own body?',description:'Smart ring, scales and bottle. One daily score.',cta:'Join the waitlist',href:'https://euexia.io/',image:'/assets/house-euexia.webp',external:true,sponsor:true},
 {id:'pathfinder-grow',brand:'PathFinder Grow',title:'Get found. Get chosen. Grow.',description:'Websites, apps, SEO, AI search and branding.',cta:'Get your free growth audit',href:'https://pathfindergrow.com/',image:'/assets/house-pathfinder-grow.webp',external:true,sponsor:true}
]);
const ROTATION_MS=4000;
// Preserve the original house placement order, with two opening placements per sponsor.
const firstCreative={'HOME-A':'euexia','NEWS-A':'euexia','RESEARCH-A':'pathfinder-grow','MAP-A':'pathfinder-grow'};
const initialIndex=(key,i)=>firstCreative[key]?catalogue.findIndex(cr=>cr.id===firstCreative[key]):i%5;
const labels={A:'Top',B:'Bottom',C:'Middle'},prices={A:'£99',B:'£25',C:'£49'};
// Explicit public allowlist. No placements in archive, W.NE, profile, Help, private Boards/chat/witness, evidence reader or private documents.
const areas=[{tab:'discover',code:'NEWS',pos:'A',feed:'#newsGrid',after:1},
 {tab:'discover',code:'NEWS',pos:'C',feed:'#newsGrid',after:6},
 {tab:'discover',code:'NEWS',pos:'B',anchor:'#ddLatestNewsPager',mode:'after'},
 {tab:'originalResearchPage',code:'RESEARCH',pos:'A',anchor:'#originalResearchPage .head',mode:'after'},
 {tab:'mapPage',code:'MAP',pos:'A',anchor:'#mapSelectionStatus',mode:'after'},
 {tab:'clips',code:'VIDEO',pos:'A',anchor:'#clipsFeed > .clip-card',fallback:'#clipsFeed',mode:'after',optin:true},
 {tab:'livePage',code:'LIVE',pos:'A',anchor:'#ddLiveMount',mode:'before',optin:true},
 {tab:'watchRead',code:'MEDIA',pos:'A',anchor:'#watchRead .head',mode:'after',optin:true},
 {tab:'discussionsPage',code:'COMMUNITY',pos:'A',anchor:'#ddForumGlobalFeed > .dd-forum-post-card',fallback:'#ddForumGlobalFeed',mode:'after',optin:true},
 {tab:'communityResearchPage',code:'COMMUNITY-RESEARCH',pos:'A',anchor:'#communityResearchPage .dd-cr-motto',mode:'after',optin:true},
 {tab:'directoryPage',code:'PEOPLE',pos:'A',anchor:'#peopleCards > article:nth-of-type(4)',fallback:'#peopleCards',mode:'after',optin:true},
 {tab:'about',code:'ABOUT',pos:'B',anchor:'#about .section',mode:'append'},
 {tab:'homePage',code:'HOME',pos:'A',anchor:'#homePage .dd-discovery-start',mode:'after'},
 {tab:'homePage',code:'HOME',pos:'B',anchor:'#homePage .dd-home-news-preview',mode:'after'}];
const placementLabel=key=>key==='HEADER-P'?'Header sponsorship':key.split('-').slice(0,-1).join(' ').toLowerCase()+' '+(labels[key.split('-').at(-1)]||'')+' sponsorship';
const states=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)'),canHover=matchMedia('(hover: hover)');
let masthead=null;
function syncMasthead(){
 const header=document.querySelector('header.top');
 if(!header)return;
 const home=document.getElementById('homePage');
 const eligible=!!(home&&!home.classList.contains('hidden')&&home.getClientRects().length)||areas.filter(a=>a.tab!=='directoryPage').some(a=>{const n=document.getElementById(a.tab);return n&&!n.hidden&&!n.classList.contains('hidden')&&n.getClientRects().length});
 const reader=document.getElementById('ddOriginalReader');
 const show=eligible&&!document.querySelector('dialog[open]')&&!(reader&&!reader.hidden&&!reader.closest('.hidden')&&reader.getClientRects().length);
 if(!masthead){masthead=make('aside');masthead.id='dd-placement-HEADER-P';masthead.hidden=true;masthead.setAttribute('aria-label','Header house promotion');masthead.tabIndex=-1;
 const brand=make('a','dd-masthead-brand');brand.href='https://boyddigitalstudios.com/';brand.target='_blank';brand.rel='sponsored noopener noreferrer';brand.append(make('span','','Boyd Digital Studios'),make('span','dd-masthead-label','· House promotion'));
 brand.setAttribute('aria-label','Boyd Digital Studios, house promotion');const book=make('a','dd-masthead-book','Sponsor us');book.href=mailFor('HEADER-P');masthead.append(brand,book);header.append(masthead)}
 if(masthead.hidden===show){masthead.hidden=!show;header.classList.toggle('dd-masthead-active',show);requestAnimationFrame(()=>window.ddSyncStickyHeaderHeight?.())}
}
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
function mailFor(code){return 'mailto:'+MAIL+'?subject='+encodeURIComponent('UAPDisclosureDesk sponsorship enquiry – '+placementLabel(code))+'&body='+encodeURIComponent('Hello, I am interested in '+placementLabel(code)+'.\nOrganisation: \nWebsite: \nPreferred dates: \n')}
function copyEmail(button){const address=MAIL;async function run(){try{await navigator.clipboard.writeText(address);button.textContent='Copied';}catch{const field=make('input');field.readOnly=true;field.value=address;field.setAttribute('aria-label','Sponsorship email to copy');button.after(field);field.focus();field.select()}}button.addEventListener('click',run)}
function render(st){const cr=catalogue[st.index];st.art.dataset.creative=cr.id;st.label.textContent=cr.sponsor?'Sponsor promotion':'House promotion';st.node.setAttribute('aria-label',st.label.textContent+' · '+placementLabel(st.key));st.art.href=cr.href;st.art.target=cr.external?'_blank':'_self';st.art.rel=cr.external?'sponsored noopener noreferrer':'';st.art.setAttribute('aria-label',cr.brand+' — '+cr.title+' '+cr.cta);st.kicker.textContent=cr.brand;st.title.textContent=cr.title;st.desc.textContent=cr.description;st.cta.textContent=cr.cta;delete st.art.dataset.imageFailed;st.image.src=cr.image;st.next.setAttribute('aria-label','Next promotion · '+placementLabel(st.key));}
function create(area,i){const key=area.code+'-'+area.pos;const node=make('aside','dd-house-ad');node.dataset.ddHousePlacement=key;node.id='dd-placement-'+key;node.setAttribute('aria-label','House promotion · '+placementLabel(key));node.tabIndex=-1;
 const meta=make('div','dd-house-ad-meta'),enquire=make('a','dd-house-placement-code','Sponsor us');enquire.href=mailFor(key);enquire.setAttribute('aria-label','Enquire about '+placementLabel(key));enquire.title='Enquire about '+placementLabel(key);const label=make('span','','House promotion');meta.append(label,enquire);
 const art=make('a','dd-house-art'),image=make('img','dd-house-banner'),caption=make('span','dd-house-caption'),copy=make('span','dd-house-copy'),kicker=make('span','dd-house-kicker'),title=make('strong','dd-house-title'),desc=make('span','dd-house-description'),cta=make('span','dd-house-cta');image.alt='';image.width=1440;image.height=480;image.loading='lazy';image.decoding='async';image.fetchPriority='low';image.addEventListener('error',()=>{art.dataset.imageFailed='true'});image.addEventListener('load',()=>{delete art.dataset.imageFailed});caption.setAttribute('aria-hidden','true');copy.append(kicker,title,desc);caption.append(copy,cta);art.append(image,caption);
 const visual=make('div','dd-house-visual'),tools=make('div','dd-house-ad-tools'),previous=make('button','dd-house-prev'),next=make('button','dd-house-next');previous.append(make('span','','‹'));next.append(make('span','','›'));previous.type=next.type='button';previous.setAttribute('aria-label','Previous promotion · '+placementLabel(key));previous.title='Previous promotion (manual mode)';next.title='Next promotion (manual mode)';for(const button of [previous,next])button.setAttribute('aria-description','Switches this banner to manual rotation.');tools.append(previous,next);visual.append(art,tools);node.append(meta,visual);
 const st={key,area,node,art,image,kicker,title,desc,cta,next,label,index:initialIndex(key,i),manual:false,visible:false};
 function choose(step){st.manual=true;st.index=(st.index+step+catalogue.length)%catalogue.length;render(st)}
 previous.addEventListener('click',()=>choose(-1));next.addEventListener('click',()=>choose(1));render(st);return st;}
const obs='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries){const st=states.get(e.target.dataset.ddHousePlacement);if(st)st.visible=e.isIntersecting}},{threshold:.35}):null;
function allowedParent(area,anchor){return !!anchor?.closest('#'+area.tab)}
const publicPage=()=>['/','/index.html','/news','/news.html','/news/','/who-is-who','/who-is-who.html'].includes(location.pathname);
function sync(){if(window.top!==window||!publicPage())return;
 if(window.DDAdLayoutM01?.preview)return;
 if(['/','/index.html','/news','/news.html','/news/'].includes(location.pathname))syncMasthead();
 areas.forEach((area,i)=>{const section=document.getElementById(area.tab);if(!section)return;const key=area.code+'-'+area.pos;let st=states.get(key);if(area.tab==='directoryPage'&&new URLSearchParams(location.search).has('person')){st?.node.remove();return}const host=area.feed?document.querySelector(area.feed):(document.querySelector(area.anchor)||document.querySelector(area.fallback||area.anchor));if(!host||!allowedParent(area,host))return;
 const cards=area.feed?[...host.children].filter(el=>el.matches('article[data-news-id]')):null;const anchor=cards?cards[area.after-1]:host;
 if(!anchor){if(st?.node.isConnected)st.node.remove();return}
 if(!st){st=create(area,i);states.set(key,st);obs?.observe(st.node)}
 if(area.mode==='append'){if(st.node.parentNode!==anchor||anchor.lastElementChild!==st.node)anchor.append(st.node)}
 else if(area.mode==='before'){if(anchor.previousElementSibling!==st.node)anchor.before(st.node)}
 else if(anchor.nextElementSibling!==st.node)anchor.after(st.node);
 });
 const target=new URLSearchParams(location.search).get('dd_placement');if(target&&/^[A-Z-]+-[ABCP]$/.test(target)&&!window.__ddPlacementScrolled){const st=states.get(target);const node=target==='HEADER-P'?masthead:st?.node;if(node?.isConnected&&node.getClientRects().length){window.__ddPlacementScrolled=true;requestAnimationFrame(()=>{if(target!=='HEADER-P')node.scrollIntoView({block:'center',behavior:'auto'});node.focus({preventScroll:true})})}}
}
function init(){document.querySelectorAll('[data-dd-copy-sponsor-email]').forEach(copyEmail);if(!publicPage()||window.top!==window)return;sync();let scheduled=false;const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;sync()})});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open']});const interval=setInterval(()=>{if(document.hidden)return;for(const st of states.values()){if(st.manual||reduce.matches||!st.visible||!st.node.getClientRects().length||(canHover.matches&&st.node.matches(':hover'))||st.node.contains(document.activeElement))continue;st.index=(st.index+1)%catalogue.length;render(st)}},ROTATION_MS);window.addEventListener('pagehide',e=>{if(e.persisted)return;clearInterval(interval);observer.disconnect();obs?.disconnect()});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
