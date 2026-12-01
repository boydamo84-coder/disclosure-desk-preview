(() => {
 'use strict';
 if (window.DD_COMMUNITY_FEATURES?.archiveCommunityEvidence !== true) return;
 const cfg = window.DD_COMMUNITY_TEST_CONFIG;
 if (!cfg || !['production','test'].includes(cfg.environment) || !cfg.url || !cfg.publishableKey) return;
 const service = new URL(cfg.url);
 if (service.protocol !== 'https:' &&
     !(cfg.environment === 'test' && service.protocol === 'http:' &&
       ['localhost','127.0.0.1'].includes(service.hostname))) return;

 const categories = {
  witness:'Witness testimony', press:'Newspaper article', broadcast:'Television or radio report',
  recording:'Video or audio recording', social:'Public social media post', official:'Official document or FOIA reference',
  research:'Independent research', alternative:'Contradictory evidence or alternative explanation'
 };
 const statuses = {
  awaiting_review:'Awaiting review', source_verified:'Source verified', disputed:'Disputed',
  insufficient_evidence:'Insufficient evidence', rejected:'Rejected'
 };
 const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const reviewStatuses = statuses;
 const fields = [
  {key:'title', label:'Evidence title', type:'text', min:6, max:160},
  {key:'category', label:'Evidence category', options:categories},
  {key:'source_url', label:'Original source URL', type:'url', max:1600},
  {key:'source_date', label:'Publication or event date (optional)', type:'text', max:10, optional:true,
   hint:'Use YYYY, YYYY-MM or YYYY-MM-DD.'},
  {key:'attribution', label:'Publisher or witness attribution', type:'text', min:2, max:140},
  {key:'description', label:'Description', type:'textarea', min:15, max:2000},
  {key:'quotation', label:'Short attributed quotation (optional)', type:'textarea', max:180, optional:true},
  {key:'relevance', label:'Relevance to this case', type:'textarea', min:15, max:1200}
 ];
 let client, active, account, authGeneration = 0;
 function db() {
  if (!client && window.supabase) {
   client = window.supabase.createClient(cfg.url,cfg.publishableKey,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
   });
   client.auth.onAuthStateChange((_event,session) => {
    const member = session?.user?.id ?? null;
    if (account === member) return;
    account = member;
    ++authGeneration;
    if (active?.host.open && active.host.isConnected) {
     active.body.replaceChildren();
     setTimeout(() => { if (active?.host.open) void reload(active); },0);
    }
   });
  }
  return client;
 }
 function el(tag,text,className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = String(text);
  if (className) element.className = className;
  return element;
 }
 function button(text,handler) {
  const item = el('button',text,'outline');
  item.type = 'button';
  if (handler) item.addEventListener('click',handler);
  return item;
 }
 function ownHref(caseId) {
  return '/?dd_tab=archivePage&dd_archive_case='+encodeURIComponent(caseId);
 }
 function link(text,href,external=false) {
  const node = el('a',text);
  node.href = href;
  if (external) {
   node.target = '_blank';
   node.rel = 'noopener noreferrer';
  }
  return node;
 }
 function safeUrl(value) {
  try {
   const url = new URL(value);
   return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
   return '';
  }
 }
 function section(label) {
  const details = el('details',undefined,'dd-archive-evidence-group');
  const body = el('div',undefined,'dd-ce-content');
  details.append(el('summary',label),body);
  return {details,body};
 }
 function status(text='') {
  const node = el('p',text,'muted small');
  node.setAttribute('role','status');
  return node;
 }
 function enterProfile() {
  location.assign('/?dd_tab=profilePage');
 }
 function sessionMatches(first,second) {
  return first?.user?.id === second?.user?.id && first?.access_token === second?.access_token;
 }
 async function request(action,payload={},protectedAction=false,expected=authGeneration) {
  const auth = db()?.auth;
  let session = auth ? (await auth.getSession()).data?.session : null;
  if (protectedAction) {
   if (!session?.access_token || expected !== authGeneration) throw Error('Sign in again to continue.');
   const verified = await auth.getUser(session.access_token);
   if (verified.error || verified.data?.user?.id !== session.user?.id ||
       verified.data.user.is_anonymous !== false ||
       !sessionMatches(session,(await auth.getSession()).data?.session) || expected !== authGeneration) {
    throw Error('Your account changed. Reopen the form and try again.');
   }
   payload = {...payload,actor:session.user.id};
  }
  const response = await fetch(new URL('/rest/v1/rpc/dd_archive_evidence',service),{
   method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{apikey:cfg.publishableKey,Authorization:'Bearer '+(session?.access_token || cfg.publishableKey),
    'Content-Type':'application/json'},
   body:JSON.stringify({p_action:action,p_data:payload})
  });
  const value = await response.json().catch(() => null);
  if (expected !== authGeneration) throw Error('Your account changed. Reopen the form and try again.');
  if (!response.ok || !value) {
   if (value?.code === '23505') throw Error('This source or report is already recorded.');
   if (value?.code === '55000') throw Error('The Community Archive Evidence discussion subject is temporarily unavailable.');
   if (value?.code === '40001') throw Error('The review changed. Refresh the queue and try again.');
   if (value?.code === 'P0001') throw Error('Rate limit reached. Try again later.');
   if (['22023','22P02','22008','23514'].includes(value?.code)) throw Error('Check the entered details and source URL.');
   if (response.status === 401 || response.status === 403) throw Error('This action is unavailable for your account or the item’s current status.');
   throw Error('Community Evidence is temporarily unavailable.');
  }
  return value;
 }
 function canRender(context,sequence) {
  return active === context && context.host.isConnected && context.host.open && context.sequence === sequence;
 }
 function form(specs,label,submit) {
  const node = el('form',undefined,'dd-ce-form');
  const notice = status();
  for (const field of specs) {
   const label = el('label',field.label);
   const input = el(field.options?'select':field.type==='textarea'?'textarea':'input');
   input.name = field.key;
   input.className = 'field';
   input.required = !field.optional;
   if (field.options) {
    for (const [key,text] of Object.entries(field.options)) {
     const option = el('option',text);
     option.value = key;
     input.append(option);
    }
    if (field.value) input.value = field.value;
   } else {
    if (input.tagName === 'INPUT') input.type = field.type || 'text';
    if (field.max) input.maxLength = field.max;
    if (field.min) input.minLength = field.min;
    if (field.key === 'source_url') input.placeholder = 'https://';
    if (field.type === 'checkbox') input.checked = field.value === true;
   }
   label.append(input);
   if (field.hint) label.append(el('small',field.hint,'muted'));
   node.append(label);
  }
  const send = button(label);
  send.type = 'submit';
  node.append(send,notice);
  const generation = authGeneration;
  node.addEventListener('submit', async event => {
   event.preventDefault();
   if (send.disabled || generation !== authGeneration) return;
   const values = Object.fromEntries(new FormData(node));
   send.disabled = true;
   notice.textContent = 'Saving…';
   try {
    await submit(values,generation);
    notice.textContent = 'Saved.';
   } catch (error) {
    notice.textContent = error.message || 'Unable to save. Try again.';
   } finally {
    send.disabled = false;
   }
  });
  return node;
 }
 function pagination(root,items,limit,offset,change) {
  if (!offset && items.length < limit) return;
  const controls = el('div',undefined,'dd-archive-evidence-actions');
  if (offset) controls.append(button('Previous page',()=>change(Math.max(0,offset-limit))));
  if (items.length === limit) controls.append(button('Next page',()=>change(offset+limit)));
  root.append(controls);
 }
 function showHistory(root,item,offset=0) {
  void (async () => {
   root.replaceChildren(status('Loading public contributions…'));
   try {
    const data = await request('history',{contributor:item.contributor_id,offset});
    root.replaceChildren();
    const list = el('ul');
    for (const row of data.items) {
     const li = el('li');
     li.append(link(row.case_title,ownHref(row.case_id)),el('span',' · '+row.title+' ('+statuses[row.status]+')'));
     list.append(li);
    }
    root.append(data.items.length ? list : status('No public contributions on this page.'));
    pagination(root,data.items,20,offset,next=>showHistory(root,item,next));
   } catch (error) {
    root.replaceChildren(status(error.message));
   }
  })();
 }
 const noteSpec = {key:'note',label:'Moderation reason',type:'textarea',min:8,max:600};
 const commentSpec = {key:'body',label:'Comment',type:'textarea',min:3,max:1000};
 function reportBox(item,comment,refresh) {
  const panel = section('Report '+(comment?'comment':'evidence'));
  panel.body.append(form([{...noteSpec,key:'reason',label:'What should a reviewer check?'}],
   'Send report',async (values,generation) => {
    const result = await request('report',{id:item.id,comment:comment?.id,reason:values.reason},true,generation);
    panel.body.replaceChildren(status('Report sent to moderators.'));
    if (result.hidden) await refresh?.();
   }));
  return panel.details;
 }
 function showThread(root,item,context,offset=0) {
  void (async () => {
   root.replaceChildren(status('Loading discussion…'));
   try {
    const data = await request('thread',{id:item.id,offset});
    root.replaceChildren();
    const byId = new Map();
    for (const comment of data.items) {
     const card = el('article',undefined,'dd-ce-comment');
     card.append(el('strong',comment.author),el('p',comment.body,'dd-ce-text'));
     byId.set(comment.id,card);
     if (context.member) {
      if (!comment.own) card.append(reportBox(item,comment,()=>showThread(root,item,context,offset)));
      if (!comment.parent_id && context.canSubmit) {
       const reply = section('Reply');
       reply.body.append(form([{...commentSpec,label:'Reply'}],'Post reply',async (values,generation) => {
        await request('comment',{id:item.id,parent:comment.id,body:values.body},true,generation);
        showThread(root,item,context,offset);
       }));
       card.append(reply.details);
      }
     }
     if (comment.parent_id) {
      card.classList.add('dd-ce-reply');
      if (!byId.has(comment.parent_id)) card.prepend(el('p','Reply to a comment on another page','muted small'));
     }
     (byId.get(comment.parent_id) || root).append(card);
    }
    if (!data.items.length) root.append(status('No discussion yet.'));
    pagination(root,data.items,50,offset,next=>showThread(root,item,context,next));
    if (context.canSubmit) {
     root.append(form([commentSpec],'Post comment',async (values,generation) => {
      await request('comment',{id:item.id,body:values.body},true,generation);
      showThread(root,item,context,offset);
     }));
    }
   } catch (error) {
    root.replaceChildren(status(error.message));
   }
  })();
 }
 function reviewBox(item,refresh) {
  const panel = section('Review evidence');
  panel.body.append(form([
   {key:'status',label:'Evidence status',options:reviewStatuses,value:item.status},
   {key:'published',label:'Approve for public display',type:'checkbox',optional:true,value:item.published},
   noteSpec
  ],'Save review',async (values,generation) => {
   const published = values.published === 'on';
   if (published && values.status === 'rejected') throw Error('Rejected submissions cannot be public.');
   await request('review',{...values,id:item.id,published,revision:item.revision},true,generation);
   await refresh();
  }));
  const audit = section('Review audit trail');
  audit.details.addEventListener('toggle',async () => {
   if (!audit.details.open) return;
   const offset = 0;
   audit.body.replaceChildren(status('Loading audit trail…'));
   try {
    const data = await request('audit',{id:item.id,offset},true);
    const list = el('ul');
    for (const entry of data.items) {
     list.append(el('li',entry.created_at+' · '+entry.action+(entry.details?.note?' · '+entry.details.note:'')));
    }
    audit.body.replaceChildren(data.items.length?list:status('No recorded actions.'));
   } catch (error) {
    audit.body.replaceChildren(status(error.message));
   }
  });
  panel.body.append(audit.details);
  return panel.details;
 }
 function card(context,item,refresh,showCase=false) {
  const node = el('article',undefined,'dd-archive-evidence-source');
  node.dataset.communityEvidenceId = item.id;
  node.append(el('h4',item.title),el('p',categories[item.category]+' · '+statuses[item.status],'meta'));
  if (showCase) node.append(link(item.case_title,ownHref(item.case_id)));
  if (item.published && item.status === 'awaiting_review') {
   node.append(el('p','Community submission. A reviewer has yet to verify the source.','muted small'));
  }
  if (item.community_hold) node.append(el('p','Hidden after five flags. Awaiting moderator review.','muted small'));
  if (!item.published) node.append(el('p','Private to contributor and authorised reviewers','muted small'));
  if (item.status === 'source_verified') {
   node.append(el('p','The source and attribution have been reviewed. Claims in the source still require evaluation.','muted small'));
  }
  const credit = el('p',item.contributor+(item.badge?' · '+item.badge:''),'muted small');
  node.append(credit,el('p',item.attribution+(item.source_date?' · '+item.source_date:''),'meta'),
   el('p',item.description,'dd-ce-text'),el('p','Case relevance · '+item.relevance,'dd-ce-text'));
  if (item.quotation) {
   const quote = el('blockquote'); quote.append(el('p','“'+item.quotation+'”')); node.append(quote);
  }
  const url = safeUrl(item.source_url);
  if (url) node.append(link('Open original source ↗',url,true));
  if (item.review_note) node.append(el('p','Reviewer note · '+item.review_note,'dd-ce-text'));
  const actions = el('div',undefined,'dd-archive-evidence-actions');
  if (item.published) {
   const helpful = button('Helpful ('+item.helpful+')',async () => {
    helpful.disabled = true;
    try {
     await request('vote',{id:item.id,helpful:!item.voted},true);
     await refresh();
    } catch (error) {
     message.textContent = error.message;
    } finally {
     helpful.disabled = false;
    }
   });
   helpful.setAttribute('aria-pressed',String(Boolean(item.voted)));
   const message = status();
   if (context.member && !item.own) actions.append(helpful);
   else actions.append(el('span',helpful.textContent,'muted small'));
   if (url) {
    actions.append(button('Save to Board',()=>context.actions.board(item.title,url)),
     button('Add to W.NE citations',event=>{
      if (context.actions.citation(item.title,url,{publisher:item.attribution,date:item.source_date})) {
       event.target.textContent = '✓ Added to citations';
      }
     }));
   }
   if (uuid.test(item.discussion_id||'')) {
    actions.append(link('Open Discussion Board post','/?dd_tab=discussionsPage&dd_thread='+encodeURIComponent(item.discussion_id)));
   }
   actions.append(message);
   node.append(actions);
   if (item.contributor_id) {
    const history = section('Contributor history');
    history.details.addEventListener('toggle',()=>{ if (history.details.open) showHistory(history.body,item); });
    node.append(history.details);
   }
   const thread = section('Discussion and replies');
   thread.details.addEventListener('toggle',()=>{ if (thread.details.open) showThread(thread.body,item,context); });
   node.append(thread.details);
   if (context.member && !item.own) node.append(reportBox(item,undefined,refresh));
  }
  if (item.own && item.status !== 'rejected') {
   const remove = section('Withdraw submission');
   remove.body.append(button('Confirm withdrawal',async event=>{
    const action = event.target;
    action.disabled = true;
    try {
     await request('withdraw',{id:item.id},true);
     await refresh();
    } catch (error) {
     remove.body.append(status(error.message));
     action.disabled = false;
    }
   }));
   node.append(remove.details);
  }
  if (context.moderator && item.revision !== null && item.revision !== undefined) node.append(reviewBox(item,refresh));
  return node;
 }
 async function showQueue(root,context,offset=0) {
  const refresh = () => showQueue(root,context,offset);
  try {
   const data = await request('queue',{offset},true);
   root.replaceChildren(el('h4','Submissions for review'));
   if (!data.items.length) root.append(status('No submissions for review on this page.'));
   for (const item of data.items) root.append(card(context,item,refresh,true));
   root.append(el('h4','Open reports'));
   if (!data.reports.length) root.append(status('No open reports on this page.'));
   for (const report of data.reports) {
    const panel = section(report.evidence.title+' · Report');
    panel.body.append(el('p',report.reason,'dd-ce-text'));
    if (report.comment) panel.body.append(el('p',report.comment,'dd-ce-text'));
    panel.body.append(card(context,report.evidence,refresh,true));
    if (report.target) panel.body.append(form([noteSpec],'Hide reported comment',async (values,generation) => {
     await request('hide_comment',{id:report.evidence.id,comment:report.target,note:values.note},true,generation);
     await refresh();
    }));
    panel.body.append(form([noteSpec],'Resolve report',async (values,generation) => {
     await request('resolve_report',{id:report.evidence.id,report:report.id,note:values.note},true,generation);
     await refresh();
    }));
    root.append(panel.details);
   }
   pagination(root,data.items.length>=data.reports.length?data.items:data.reports,20,offset,next=>showQueue(root,context,next));
  } catch (error) {
   root.replaceChildren(status(error.message));
  }
 }
 async function showMine(root,context,offset=0) {
  try {
   const data = await request('mine',{offset},true);
   root.replaceChildren();
   if (!data.items.length) root.append(status('No submissions on this page.'));
   for (const item of data.items) root.append(card(context,item,()=>showMine(root,context,offset),true));
   pagination(root,data.items,20,offset,next=>showMine(root,context,next));
  } catch (error) {
   root.replaceChildren(status(error.message));
  }
 }
 async function reload(context,offset=0) {
  const sequence = ++context.sequence;
  const {body,recordId} = context;
  body.replaceChildren(status('Loading Community Evidence…'));
  try {
   const data = await request('list',{case:recordId,offset,focus:context.focus||undefined});
   if (!canRender(context,sequence)) return;
   if (!data.enabled || !data.eligible) {
    body.replaceChildren(status('Community Evidence is unavailable for this record.'));
    return;
   }
   Object.assign(context,{member:data.member,canSubmit:data.can_submit,moderator:data.moderator});
   body.replaceChildren(el('p','Community submissions appear here as awaiting review. Five flags from different registered members hide an item for moderator review.','muted small'));
   const refresh = () => reload(context,offset);
   if (context.canSubmit) {
    const submission = section('Submit evidence');
    submission.body.append(el('p','Use publicly accessible source links and short attributed quotations. Respect witness anonymity and redactions.','muted small'),
     form(data.discussion_ready?[...fields,{key:'share_discussion',label:'Also post to Discussion Boards',
      type:'checkbox',optional:true,hint:'Creates a linked post in Community Archive Evidence when the submission is added.'}]:fields,
     'Add evidence',async (values,generation) => {
      if (!safeUrl(values.source_url)) throw Error('Enter a public HTTPS source URL.');
      await request('submit',{...values,case:recordId,share_discussion:values.share_discussion==='on'},true,generation);
      await reload(context);
     }));
    body.append(submission.details);
   } else {
    body.append(button(context.member?'Set a public username to contribute':'Sign in to contribute',enterProfile));
   }
   if (context.member) {
    const mine = section('My evidence submissions');
    mine.details.addEventListener('toggle',()=>{ if (mine.details.open) void showMine(mine.body,context); });
    body.append(mine.details);
   }
   if (context.moderator) {
    const moderation = section('Moderation queue and reports');
    moderation.details.addEventListener('toggle',()=>{ if (moderation.details.open) void showQueue(moderation.body,context); });
    body.append(moderation.details);
   }
   if (!data.items.length) body.append(status('No evidence submissions on this page.'));
   for (const item of data.items) body.append(card(context,item,refresh));
   if (context.focus && !offset) {
    const match = [...body.querySelectorAll('[data-community-evidence-id]')].find(node=>node.dataset.communityEvidenceId===context.focus);
    if (match && !context.didFocus) {
     const heading = match.querySelector('h4');
     heading.tabIndex = -1;
     heading.focus();
     context.didFocus = true;
    } else if (!match) body.prepend(status('The linked evidence is unavailable.'));
   }
   pagination(body,data.items,20,offset,next=>reload(context,next));
  } catch (error) {
   if (canRender(context,sequence)) body.replaceChildren(status(error.message),button('Retry',()=>reload(context,offset)));
  }
 }
 function mount(container,record,actions) {
  const {details,body} = section('Community Evidence');
  details.dataset.ddCommunityEvidence = '';
  const focus = uuid.test(actions.focus||'') ? actions.focus : null;
  const context = {host:details,body,recordId:String(record.id),actions,focus,sequence:0};
  details.addEventListener('toggle',() => {
   if (details.open) {
    active = context;
    void reload(context);
   } else {
    ++context.sequence;
    body.replaceChildren();
   }
  });
  container.append(details);
  if (focus) details.open = true;
 }
 window.DDArchiveCommunityEvidence = Object.freeze({mount});
})();
