'use strict';
// Gated text/formatting transport. No file, raw HTML, external fetch or third-party scanner.
(()=>{
 if(document.documentElement.dataset.wneOffline==='true')return;
 const cfg=window.DD_COMMUNITY_TEST_CONFIG, article=window.DDCommunityArticle;
 const features=window.DD_COMMUNITY_FEATURES;
 if(features?.researchPublishing!==true||features?.researchArticlePublishing!==true||!article||!cfg?.url||!cfg?.publishableKey)return;
 const origin=new URL(cfg.url);
 if(origin.protocol!=='https:'&&!(cfg.environment==='test'&&['localhost','127.0.0.1'].includes(origin.hostname)&&origin.protocol==='http:'))return;
 const db=window.supabase?.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
 if(!db)return;
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const categories=['Case analysis','Document analysis','Scientific research','Historical research','FOIA research','Other research'];
 const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 let generation=0,dialog=null,activeAttempt=false;
 db.auth.onAuthStateChange((event)=>{if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED','INITIAL_SESSION'].includes(event)){generation++;if(dialog?.open)dialog.close();}});
 async function identity(){
  const gen=generation,s=(await db.auth.getSession()).data?.session;
  if(!s||!uuid.test(s.user?.id)||typeof s.access_token!=='string')throw Error('Sign in as a member first.');
  const verified=await db.auth.getUser(s.access_token),now=(await db.auth.getSession()).data?.session;
  if(verified.error||verified.data?.user?.id!==s.user.id||verified.data.user.is_anonymous!==false||now?.user?.id!==s.user.id||now?.access_token!==s.access_token||generation!==gen)throw Error('Account could not be verified. Reopen the publisher.');
  return {id:s.user.id,token:s.access_token,gen};
 }
 const dayKey=id=>'dd-community-article-pending-v1:'+id;
 function pending(id){return localStorage.getItem(dayKey(id));}
 function label(parent,text,input){const l=el('label');l.style.cssText='display:grid;gap:5px;margin:10px 0';input.style.cssText='width:100%;box-sizing:border-box;padding:8px';l.append(el('span',text),input);parent.append(l);}
 function action(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b;}
 // Timeline submissions use precisely the existing Community Research publication
 // table, authenticated account verification, consent and unresolved-attempt marker.
 function timelinePayload(data){
  if(!data||!Array.isArray(data.events)||!data.events.length||data.events.length>250)throw Error('Choose between 1 and 250 timeline events.');
  const title='Timeline: '+String(data.title||'Research chronology').trim().slice(0,150);
  const refs=new Map(),nodes=[{tag:'p',children:['Researcher-created chronology. Dates and categories are attributed entries, not independent verification.']}];
  const rows=[];
  for(const e of data.events){
   const event=window.DDResearchSnapshots?.timelineEvent(e);if(!event)throw Error('Invalid timeline event.');
   const label=window.DDResearchSnapshots.dateLabel(event),children=[{tag:'strong',children:[label+' — '+event.title]}];
   if(event.evidenceType&&event.evidenceType!=='Unclassified')children.push({tag:'p',children:['Researcher-assigned evidence category: '+event.evidenceType]});
   for(const src of event.sources){const safe=article.referenceURL(src.url),name=src.title.replace(/[\r\n|]/g,' ').slice(0,200);if(safe&&!refs.has(safe))refs.set(safe,name+' | '+safe);children.push({tag:'p',children:['Source: '+name+' — '+src.url+(safe?'':' (legacy HTTP or non-eligible public link; displayed as text)')]})}
   rows.push({tag:'li',children});
  }
  nodes.push({tag:'ol',children:rows});
  if(refs.size>100)throw Error('The Community Research publication limit is 100 distinct HTTPS references. Publish a smaller timeline.');
  const body_text=article.encode(nodes),references_text=[...refs.values()].join('\n');
  if(references_text.length>20000||new TextEncoder().encode(body_text+references_text).length>180000)throw Error('Timeline exceeds the public article size limit. Choose a smaller chronology.');
  return Object.freeze({title,abstract:data.events.length+' dated research entries with source attribution. Researcher-created timeline; inclusion does not establish verification.',category:'Historical research',body_text,references_text,consent:true});
 }
 async function openTimeline(data){
  if(activeAttempt||dialog?.open)return;
  dialog=el('dialog');dialog.setAttribute('aria-label','Publish community timeline');dialog.style.cssText='width:min(760px,94vw);max-height:88dvh;overflow:auto;padding:18px;border:1px solid #977f55;border-radius:12px;background:#0b131c;color:#eef0f1;overflow-wrap:anywhere';
  const own=dialog;document.body.append(own);own.addEventListener('close',()=>own.remove(),{once:true});own.append(el('h2','Publish community timeline'),el('p','Checking member account…'));own.showModal();
  try{
   const actor=await identity();if(!own.open)return;
   const exact=timelinePayload(data);own.replaceChildren(el('h2',exact.title),el('p','This exact chronology will become public immediately under your public username if server checks pass. Five distinct eligible member reports hide the published version pending moderator review. Urgent safety, privacy or copyright concerns can be escalated immediately.'));
   const preview=el('section');preview.style.cssText='max-height:45vh;overflow:auto;border:1px solid #977f55;padding:12px';article.render(preview,exact.body_text);own.append(preview);
   if(exact.references_text){const refs=el('div');article.renderReferences(refs,exact.references_text);own.append(el('h3','Public references'),refs)}
   const status=el('p');status.setAttribute('role','status');const agree=el('input');agree.type='checkbox';const rules=el('label');rules.append(agree,document.createTextNode(' I reviewed this exact public timeline, have permission to publish it, have excluded confidential and unnecessary personal information, and accept Community Rules and Terms.'));
   const policy=el('p');for(const [name,path] of [['Community Rules','/community-rules'],['Terms','/terms'],['Privacy','/privacy']]){const a=el('a',name);a.href=path;a.target='_blank';a.rel='noopener noreferrer';policy.append(a,document.createTextNode(' · '))}
   const close=action('Close',()=>own.close()),publish=action('Publish timeline publicly',()=>void send());publish.disabled=true;let busy=false;
   agree.onchange=()=>publish.disabled=!agree.checked||busy||!!pending(actor.id);own.append(policy,rules,publish,close,status);
   if(pending(actor.id))status.textContent='A previous publication has an unconfirmed result. Check My Published Research before retrying.';
   async function send(){
    if(busy||activeAttempt||!agree.checked||!own.open||pending(actor.id))return;busy=true;activeAttempt=true;publish.disabled=close.disabled=agree.disabled=true;let sent=false;status.textContent='Checking and publishing timeline…';
    try{
     const current=await identity();if(!own.open||current.id!==actor.id||current.gen!==actor.gen||generation!==current.gen||!agree.checked)throw Error('Account or consent changed. Nothing sent.');
     const request_token=crypto.randomUUID();if(pending(actor.id))throw Error('An unresolved submission already exists.');
     localStorage.setItem(dayKey(actor.id),request_token);if(pending(actor.id)!==request_token)throw Error('Could not protect against duplicate submission.');
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let response;sent=true;
     try{response=await fetch(new URL('/rest/v1/dd_cr2_submissions?select=id,status,version_no',origin),{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+current.token,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({...exact,request_token,expected_account:actor.id})})}finally{clearTimeout(timer)}
     if(response.status>=500||response.status===408||response.status===409)throw Error('Unconfirmed publication.');
     if(!response.ok){localStorage.removeItem(dayKey(actor.id));sent=false;throw Error('Submission rejected. Check account, content and publication limits.')}
     const rows=await response.json();if(!Array.isArray(rows)||rows.length!==1||!uuid.test(rows[0].id)||rows[0].status!=='published')throw Error('Unconfirmed publication.');
     localStorage.removeItem(dayKey(actor.id));if(!own.open||generation!==current.gen)return;
     const href=new URL('https://uapdisclosuredesk.com/');href.searchParams.set('dd_tab','communityResearchPage');href.searchParams.set('dd_publication',rows[0].id);const link=el('a','View public timeline');link.href=href.href;own.replaceChildren(el('h2','Timeline published'),el('p','Publication confirmed by the server. Community reporting and owner moderation apply.'),link,action('Close',()=>own.close()));
    }catch(e){if(own.open&&generation===actor.gen){status.textContent=sent?'Publication outcome unknown. Check My Published Research; do not retry.':e.message;close.disabled=false;}}
    finally{busy=false;activeAttempt=false}
   }
  }catch(e){if(own.open)own.replaceChildren(el('p',e.message),action('Close',()=>own.close()))}
 }
 window.DDCommunityTimelinePublish=Object.freeze({open:openTimeline});
 function init(){
  const menu=document.getElementById('wne-file-menu');if(!menu||document.getElementById('dd-community-article-publish'))return;
  const open=action('Submit to Community Research',()=>void show());open.id='dd-community-article-publish';open.setAttribute('role','menuitem');
  // Decorative community glyph, matching the existing navy/gold File menu.
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'18',height:'18',fill:'none',stroke:'#e4c58b','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))icon.setAttribute(k,v);
  icon.style.cssText='vertical-align:-3px;margin-right:5px';
  for(const d of ['M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2','M22 21v-2a4 4 0 0 0-3-3.87','M16 3.13a4 4 0 0 1 0 7.75']){
   const part=document.createElementNS(icon.namespaceURI,'path');part.setAttribute('d',d);icon.append(part);
  }
  const person=document.createElementNS(icon.namespaceURI,'circle');person.setAttribute('cx','10');person.setAttribute('cy','7');person.setAttribute('r','4');icon.append(person);
  open.prepend(icon);menu.prepend(open);
  dialog=el('dialog');dialog.setAttribute('aria-label','Community Research submission');dialog.style.cssText='width:min(680px,94vw);max-height:86dvh;overflow:auto;padding:18px;border:1px solid #977f55;border-radius:12px;background:var(--paper,#fff);color:var(--ink,#222);overflow-wrap:anywhere';document.body.append(dialog);
  dialog.addEventListener('close',()=>{dialog.replaceChildren();});
  async function show(){
   if(activeAttempt||dialog.open)return;
   menu.hidden=true;document.getElementById('wne-file-button')?.setAttribute('aria-expanded','false');dialog.replaceChildren(el('h2','Submit to Community Research'),el('p','Checking your member account…'));dialog.showModal();
   try{
    const actor=await identity();if(!dialog.open)return;
    const copy=window.wneCaptureDocument();
    if(!Array.isArray(copy.chapters)||!copy.chapters.length)throw Error('Open a research document first.');
    dialog.replaceChildren(el('h2','Publish a research article'),el('p','Choose the sections to make public. Text, headings, lists and tables are supported. Images, attachments, styling and embedded links are excluded; add source URLs separately. Your private document is unchanged. If technical validation passes, the article is published immediately under your public username.'));
    const title=el('input');title.maxLength=160;title.value=String(copy.bookTitle||'').slice(0,160);label(dialog,'Public title',title);
    const abstract=el('textarea');abstract.rows=3;abstract.maxLength=1500;label(dialog,'Abstract / summary',abstract);
    const category=el('select');for(const c of categories){const o=el('option',c);o.value=c;category.append(o);}label(dialog,'Category',category);
    const select=el('fieldset');select.append(el('legend','Select public sections (none selected initially)'));
    const choices=[];for(const chapter of copy.chapters){
     const checked=el('input');checked.type='checkbox';
     const name=String(chapter.title||'Untitled section').slice(0,160),row=el('label');
     row.style.cssText='display:block;margin:8px 0';row.append(checked,document.createTextNode(' '+name));select.append(row);choices.push({checked,name,html:chapter.html});
    }
    dialog.append(select);
    const refs=el('textarea');refs.rows=4;refs.maxLength=20000;refs.placeholder='Source title | https://example.org/report';label(dialog,'Public references (one per line)',refs);
    // Opt-in only: never automatically publish a browser's private source ledger.
    const importPanel=el('details');importPanel.append(el('summary','Choose saved citations for this article'));
    importPanel.append(el('p','Select only links you intend to make public. The rest of your citation collection stays private. Citation numbering is preserved in your document; verify it against your public references.'));
    const candidateRows=window.DDWNECitations?.publicCandidates()||[],selectedSources=[];
    const list=el('div');list.style.cssText='max-height:220px;overflow:auto;padding:4px';
    for(const row of candidateRows){
     const check=el('input');check.type='checkbox';const l=el('label');l.style.cssText='display:block;margin:8px 0;overflow-wrap:anywhere';l.append(check,document.createTextNode((row.number?' ['+row.number+'] ':' (saved source) ')+row.title+' — '+row.url));list.append(l);selectedSources.push({row,check});
    }
    if(!candidateRows.length)list.append(el('p','No eligible HTTPS references in the linked citation collection.'));
    const importStatus=el('p');importStatus.setAttribute('role','status');
    const importSelected=action('Add selected citations',()=>{
     const lines=refs.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean),known=new Set(lines.map(line=>line.slice(line.lastIndexOf(' | ')+3)));
     let added=0;for(const {row,check} of selectedSources)if(check.checked&&!known.has(row.url)){
      lines.push((row.number?'['+row.number+'] ':'')+row.title+' | '+row.url);known.add(row.url);added++;
     }
     const value=lines.join('\n');
     if(lines.length>100||value.length>refs.maxLength){importStatus.textContent='Reference limit reached. Choose fewer sources or remove existing lines.';return;}
     refs.value=value;refs.dispatchEvent(new Event('input',{bubbles:true}));importStatus.textContent=added+' reference(s) added. Review the public reference list.';
    });importSelected.disabled=!candidateRows.length;
    importPanel.append(list,importSelected,importStatus);dialog.append(importPanel);
    const status=el('p');status.setAttribute('role','status');
    const preview=el('section');preview.hidden=true;preview.style.cssText='border:1px solid #977f55;border-radius:8px;margin:12px 0;padding:10px;max-height:42vh;overflow:auto';
    const consent=el('input');consent.type='checkbox';
    const agree=el('label');agree.style.cssText='display:block;margin:12px 0';agree.hidden=true;agree.append(consent,document.createTextNode(' I confirm this exact preview is public, my username will be shown, I own or have permission to publish the content, it contains no confidential or unnecessary personal information, and I accept the Community Rules and Terms of Service.'));
    let reviewed=null,busy=false;
    const close=action('Close',()=>dialog.close());
    const publish=action('Publish to Community',()=>void submit());publish.disabled=true;
    const review=action('Generate public preview',()=>{
     try{
      const nodes=[];let omitted=0;
      for(const c of choices.filter(c=>c.checked.checked)){const projected=article.fromHTML(window.WNEDocumentFormat.exportContent(c.html,true).innerHTML);omitted+=projected.omitted;nodes.push({tag:'h2',children:[c.name]},...projected.nodes);}
      if(!nodes.length)throw Error('Choose at least one section.');
      const name=title.value.trim(),summary=abstract.value.trim();if(!name||!summary||!categories.includes(category.value))throw Error('Enter a title, abstract and category.');
      const referenceLines=refs.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
      if(referenceLines.length>100)throw Error('Maximum 100 references.');
      for(const line of referenceLines){const split=line.lastIndexOf(' | ');if(split<1||!article.referenceURL(line.slice(split+3)))throw Error('References need a title | public HTTPS URL.');}
      const body=article.encode(nodes),references=referenceLines.join('\n');
      if(new TextEncoder().encode(body+references).length>180000)throw Error('Article and references exceed the size limit.');
      reviewed=Object.freeze({title:name,abstract:summary,category:category.value,body_text:body,references_text:references,consent:true});
      const rendered=el('div');article.render(rendered,body);
      const sourceList=el('div');if(references)article.renderReferences(sourceList,references);else sourceList.textContent='None';
      preview.replaceChildren(el('h3',name),el('p',summary),rendered,el('h4','References'),sourceList);
      preview.hidden=false;agree.hidden=false;consent.checked=false;publish.disabled=true;
      status.textContent=omitted?'Preview excludes unsupported elements or attributes. Review it carefully before publishing.':'Review this exact public preview.';
     }catch(e){reviewed=null;preview.hidden=true;agree.hidden=true;publish.disabled=true;status.textContent=e.message;}
    });
    const fields=[title,abstract,category,refs,...choices.map(c=>c.checked)];
    for(const f of fields)f.addEventListener('input',()=>{reviewed=null;preview.hidden=true;agree.hidden=true;consent.checked=false;publish.disabled=true;status.textContent='Generate a fresh preview after editing.';});
    consent.onchange=()=>{publish.disabled=!reviewed||!consent.checked||busy;};
    const policy=el('p');for(const [name,path] of [['Community Rules','/community-rules'],['Terms of Service','/terms'],['Privacy Policy','/privacy']]){const link=el('a',name);link.href=path;link.target='_blank';link.rel='noopener noreferrer';policy.append(link,document.createTextNode(' · '));}
    dialog.append(review,status,preview,policy,agree,publish,close);
    // Only an opaque attempt marker is persisted; no draft or Auth credentials are stored.
    if(pending(actor.id)){status.textContent='A prior submission has an unconfirmed result. Check My Published Research in your profile before submitting again.';publish.disabled=true;review.disabled=true;
      const acknowledge=action('I checked My Published Research; clear pending marker',()=>{if(confirm('Confirm you checked your published research. Clearing this marker does not retract or retry a submission.')){localStorage.removeItem(dayKey(actor.id));acknowledge.remove();review.disabled=false;status.textContent='Generate a fresh preview.';}});
      dialog.append(acknowledge);
    }
    async function submit(){
     if(busy||activeAttempt||!reviewed||!consent.checked||!dialog.open)return;
     const exact=reviewed;busy=true;activeAttempt=true;publish.disabled=true;review.disabled=true;close.disabled=true;fields.forEach(f=>f.disabled=true);consent.disabled=true;status.textContent='Checking safety and publishing…';
     let sent=false;
     try{
      const current=await identity();if(!dialog.open||current.id!==actor.id||current.gen!==actor.gen||generation!==current.gen||exact!==reviewed||!consent.checked)throw Error('Account or preview changed. Nothing sent.');
      const request_token=crypto.randomUUID();
      if(pending(actor.id))throw Error('An unresolved submission already exists.');
      localStorage.setItem(dayKey(actor.id),request_token);
      if(pending(actor.id)!==request_token)throw Error('Unable to protect this submission from accidental retry.');
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
      sent=true;let response;
      try{response=await fetch(new URL('/rest/v1/dd_cr2_submissions?select=id,status,version_no',origin),{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:controller.signal,headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+current.token,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({...exact,request_token,expected_account:actor.id})});}
      finally{clearTimeout(timer);}
      if(response.status>=500||response.status===408||response.status===409)throw Error('Unconfirmed result');
      if(!response.ok){localStorage.removeItem(dayKey(actor.id));sent=false;throw Error('Submission rejected by the server. Check your public username, content or daily limit.');}
      const data=await response.json();
      if(!Array.isArray(data)||data.length!==1||!uuid.test(data[0].id)||data[0].status!=='published')throw Error('Unconfirmed result');
      localStorage.removeItem(dayKey(actor.id));
      if(!dialog.open||generation!==current.gen)return;
      const href=new URL('https://uapdisclosuredesk.com/');href.searchParams.set('dd_tab','communityResearchPage');href.searchParams.set('dd_publication',data[0].id);
      const link=el('a','View published article');link.href=href.href;link.rel='noopener noreferrer';
      dialog.replaceChildren(el('h2','Published'),el('p','Your article passed the technical checks and is now in Community Research.'),link,action('Close',()=>dialog.close()));
     }catch(e){
      if(dialog.open&&generation===actor.gen){status.textContent=sent?'Publication outcome is unknown. Do not submit again; check My Published Research.':e.message;close.disabled=false;}
     }finally{busy=false;activeAttempt=false;}
    }
   }catch(e){if(dialog.open)dialog.replaceChildren(el('p',e.message),action('Close',()=>dialog.close()));}
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
