/* House promotions: no advertiser API, tracking, external asset load, cookies or storage. */
(()=>{'use strict';
const MAIL='support@uapdisclosuredesk.com',guide='/?dd_tab=originalResearchPage&dd_sponsor=1';
const catalogue=Object.freeze([
 {id:'bds',brand:'BOYD DIGITAL STUDIOS',title:'We don’t build websites. We build solutions.',description:'Bespoke websites, apps and business tools. Designed around how you work.',cta:'Explore BDS',href:'https://boyddigitalstudios.com/'},
 {id:'desk',brand:'DISCLOSURE DESK',title:'Follow the evidence, not the narrative.',description:'Explore official records, investigate historical cases and discover source-linked research.',cta:'Try an investigation',href:'/first-investigation.html'},
 {id:'sponsor',brand:'FOUNDING SPONSORSHIP',title:'Your brand. An evidence-minded audience.',description:'Support independent research with an affordable, clearly labelled placement.',cta:'Sponsor us',href:guide}
]);
const labels={A:'Top',B:'Bottom',C:'Middle'},prices={A:'£99',B:'£25',C:'£49'};
// Explicit public allowlist. No placements in archive, W.NE, profile, Help, private Boards/chat/witness, evidence reader or private documents.
const areas=[{tab:'discover',code:'NEWS',pos:'A',anchor:'#discover .dd-investigator-start',mode:'after'},
 {tab:'discover',code:'NEWS',pos:'C',feed:'#newsGrid',after:6},
 {tab:'discover',code:'NEWS',pos:'B',anchor:'#ddLatestNewsPager',mode:'after'},
 {tab:'originalResearchPage',code:'RESEARCH',pos:'A',anchor:'#originalResearchPage .head',mode:'after'},
 {tab:'mapPage',code:'MAP',pos:'A',anchor:'#mapPage .head',mode:'after'},
 {tab:'clips',code:'VIDEO',pos:'A',anchor:'#clips .clips-header',mode:'after',optin:true},
 {tab:'livePage',code:'LIVE',pos:'A',anchor:'#ddLiveMount',mode:'before',optin:true},
 {tab:'watchRead',code:'MEDIA',pos:'A',anchor:'#watchRead .head',mode:'after',optin:true},
 {tab:'discussionsPage',code:'COMMUNITY',pos:'A',anchor:'#discussionsPage .dd-community-banner',mode:'after',optin:true},
 {tab:'communityResearchPage',code:'COMMUNITY-RESEARCH',pos:'A',anchor:'#communityResearchPage .dd-cr-motto',mode:'after',optin:true},
 {tab:'directoryPage',code:'PEOPLE',pos:'A',anchor:'#directoryPage > p',mode:'after',optin:true},
 {tab:'about',code:'ABOUT',pos:'B',anchor:'#about .section',mode:'append'}];
const states=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let masthead=null;
function syncMasthead(){
 const header=document.querySelector('header.top');
 if(!header)return;
 const eligible=areas.filter(a=>a.tab!=='directoryPage').some(a=>{const n=document.getElementById(a.tab);return n&&!n.hidden&&!n.classList.contains('hidden')&&n.getClientRects().length});
 const reader=document.getElementById('ddOriginalReader');
 const show=eligible&&!document.querySelector('dialog[open]')&&!(reader&&!reader.hidden&&!reader.closest('.hidden')&&reader.getClientRects().length);
 if(!masthead){masthead=make('aside');masthead.id='dd-placement-HEADER-P';masthead.hidden=true;masthead.setAttribute('aria-label','Premium header house promotion, placement HEADER-P');masthead.tabIndex=-1;
 const brand=make('a','dd-masthead-brand');brand.href='https://boyddigitalstudios.com/';brand.target='_blank';brand.rel='noopener noreferrer';brand.append(make('span','','Presented with support from BDS'),make('span','dd-masthead-label','· House example'));
 brand.setAttribute('aria-label','Boyd Digital Studios, house promotion');const book=make('a','dd-masthead-book','HEADER-P · Enquire');book.href=mailFor('HEADER-P');masthead.append(brand,book);header.append(masthead)}
 if(masthead.hidden===show){masthead.hidden=!show;header.classList.toggle('dd-masthead-active',show);requestAnimationFrame(()=>window.ddSyncStickyHeaderHeight?.())}
}
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
function mailFor(code){return 'mailto:'+MAIL+'?subject='+encodeURIComponent('Disclosure Desk sponsorship enquiry – '+code)+'&body='+encodeURIComponent('Hello, I am interested in placement '+code+'.\nOrganisation: \nWebsite: \nPreferred dates: \n')}
function copyEmail(button){const address=MAIL;async function run(){try{await navigator.clipboard.writeText(address);button.textContent='Copied';}catch{const field=make('input');field.readOnly=true;field.value=address;field.setAttribute('aria-label','Sponsorship email to copy');button.after(field);field.focus();field.select()}}button.addEventListener('click',run)}
function render(st){const cr=catalogue[st.index];st.art.dataset.creative=cr.id;st.art.href=cr.href;st.art.target=cr.id==='bds'?'_blank':'_self';st.art.rel=cr.id==='bds'?'noopener noreferrer':'';st.mark.replaceChildren();if(cr.id==='desk'){const img=make('img');img.src='/assets/disclosure-desk-mark.svg';img.alt='';st.mark.append(img)}else if(cr.id==='bds'){st.mark.append(make('span','','BDS'),make('small','','STUDIO'))}else st.mark.append(make('span','','★'));st.kicker.textContent=cr.brand;st.title.textContent=cr.title;st.desc.textContent=cr.description;st.cta.textContent=cr.cta;st.next.setAttribute('aria-label','Next house promotion for '+st.key);}
function create(area,i){const key=area.code+'-'+area.pos;const node=make('aside','dd-house-ad');node.dataset.ddHousePlacement=key;node.id='dd-placement-'+key;node.setAttribute('aria-label','House promotion, placement '+key);node.tabIndex=-1;
 const meta=make('div','dd-house-ad-meta');meta.append(make('span','','House promotion · advertising example'),make('span','',key+' · '+labels[area.pos]+(area.optin?' · opt-in':'')));
 const art=make('a','dd-house-art'),mark=make('span','dd-house-mark'),copy=make('span','dd-house-copy'),kicker=make('span','dd-house-kicker'),title=make('strong','dd-house-title'),desc=make('span','dd-house-description'),cta=make('span','dd-house-cta');mark.setAttribute('aria-hidden','true');copy.append(kicker,title,desc);art.append(mark,copy,cta);
 const tools=make('div','dd-house-ad-tools'),enquire=make('a','','Enquire '+key),rotation=make('span','dd-house-rotation'),pause=make('button','','Pause'),next=make('button','','Next');pause.type=next.type='button';enquire.href=mailFor(key);rotation.append(pause,next);tools.append(enquire,rotation);node.append(meta,art,tools);
 const st={key,area,node,art,mark,kicker,title,desc,cta,pause,next,index:i%catalogue.length,paused:reduce.matches,visible:false};pause.textContent=st.paused?'Play':'Pause';pause.setAttribute('aria-pressed',String(st.paused));pause.addEventListener('click',()=>{st.paused=!st.paused;pause.textContent=st.paused?'Play':'Pause';pause.setAttribute('aria-pressed',String(st.paused))});next.addEventListener('click',()=>{st.index=(st.index+1)%catalogue.length;render(st)});render(st);return st;}
const obs='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries){const st=states.get(e.target.dataset.ddHousePlacement);if(st)st.visible=e.isIntersecting}},{threshold:.35}):null;
function allowedParent(area,anchor){return !!anchor?.closest('#'+area.tab)}
const publicPage=()=>['/','/index.html','/who-is-who','/who-is-who.html'].includes(location.pathname);
function sync(){if(window.top!==window||!publicPage())return;
 if(window.DDAdLayoutM01?.preview)return;
 if(['/','/index.html'].includes(location.pathname))syncMasthead();
 areas.forEach((area,i)=>{const section=document.getElementById(area.tab);if(!section)return;const key=area.code+'-'+area.pos;let st=states.get(key);if(area.tab==='directoryPage'&&new URLSearchParams(location.search).has('person')){st?.node.remove();return}const host=area.feed?document.querySelector(area.feed):document.querySelector(area.anchor);if(!host||!allowedParent(area,host))return;
 const cards=area.feed?[...host.children].filter(el=>el.matches('article[data-news-id]')):null;const anchor=cards?cards[area.after-1]:host;
 if(!anchor){if(st?.node.isConnected)st.node.remove();return}
 if(!st){st=create(area,i);states.set(key,st);obs?.observe(st.node)}
 if(area.mode==='append'){if(st.node.parentNode!==anchor||anchor.lastElementChild!==st.node)anchor.append(st.node)}
 else if(area.mode==='before'){if(anchor.previousElementSibling!==st.node)anchor.before(st.node)}
 else if(anchor.nextElementSibling!==st.node)anchor.after(st.node);
 });
 const target=new URLSearchParams(location.search).get('dd_placement');if(target&&/^[A-Z-]+-[ABCP]$/.test(target)&&!window.__ddPlacementScrolled){const st=states.get(target);const node=target==='HEADER-P'?masthead:st?.node;if(node?.isConnected&&node.getClientRects().length){window.__ddPlacementScrolled=true;requestAnimationFrame(()=>{if(target!=='HEADER-P')node.scrollIntoView({block:'center',behavior:'auto'});node.focus({preventScroll:true})})}}
}
function init(){document.querySelectorAll('[data-dd-copy-sponsor-email]').forEach(copyEmail);if(!publicPage()||window.top!==window)return;sync();let scheduled=false;const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;sync()})});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open']});const interval=setInterval(()=>{if(document.hidden)return;for(const st of states.values()){if(st.paused||!st.visible||!st.node.getClientRects().length||st.node.matches(':hover')||st.node.contains(document.activeElement))continue;st.index=(st.index+1)%catalogue.length;render(st)}},20000);window.addEventListener('pagehide',e=>{if(e.persisted)return;clearInterval(interval);observer.disconnect();obs?.disconnect()});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
