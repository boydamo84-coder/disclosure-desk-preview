'use strict';

const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const {fixture,A,B,MOD,CASE,OTHER,FLAGGERS} = require('./test_archive_community_evidence_pg.cjs');
const BASE = 'http://127.0.0.1:4173';
const fixtureSDK = `
window.supabase={createClient:()=>{
 const session=window.ddTestMember?{access_token:window.ddTestMember,user:{id:window.ddTestMember,is_anonymous:false}}:null;
 const empty=new Proxy({}, {get(_target,key) {
  if(key==='then')return (resolve,reject)=>Promise.resolve({data:[],error:null}).then(resolve,reject);
  return ()=>empty;
 }});
 return {from:()=>empty,rpc:async()=>({data:[],error:null}),auth:{
  getSession:async()=>({data:{session}}),getUser:async()=>({data:{user:session?.user}}),
  onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
 }};
}};
`;
const apiConfig = `window.DD_COMMUNITY_TEST_CONFIG={url:'${BASE}',publishableKey:'fixture-anon',environment:'test'};
 window.DD_COMMUNITY_FEATURES={archiveCommunityEvidence:true};`;
const readTab = (id,focus) => BASE+'/?dd_tab=archivePage&dd_archive_case='+id+(focus?'&dd_evidence='+focus:'');
const open = async (parent,label) => {
 const summary = parent.locator('summary').filter({hasText:label}).first();
 await summary.waitFor({state:'visible'});
 await summary.press('Enter');
};
async function browserPage(browser,width,f,member,feature=true) {
 const context = await browser.newContext({viewport:{width,height:850},isMobile:width<=393,hasTouch:width<=393});
 await context.addInitScript(account => {
  window.ddTestMember = account;
  localStorage.setItem('dd-welcome-tour-choice-v2','dismissed');
 },member);
 await context.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (url.hostname === 'unpkg.com' && url.pathname === '/leaflet@1.9.4/dist/leaflet.js') {
   return route.fulfill({path:require.resolve('leaflet/dist/leaflet.js'),contentType:'application/javascript'});
  }
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/@supabase/supabase-js@')) {
   return route.fulfill({body:fixtureSDK,contentType:'application/javascript'});
  }
  if (url.origin !== BASE) return route.abort('blockedbyclient');
  if (url.pathname === '/assets/community-test-config.js' && feature) {
   return route.fulfill({body:apiConfig,contentType:'application/javascript'});
  }
  if (url.pathname === '/rest/v1/rpc/dd_archive_evidence') {
   assert(feature,'Disabled production config must not make Community Evidence requests');
   const {p_action,p_data} = route.request().postDataJSON();
   const token = route.request().headers().authorization?.slice(7);
   try {
    const result = await f.invoke(token==='fixture-anon'?null:token,p_action,p_data,{raw:true});
    return route.fulfill({json:result});
   } catch (error) {
    return route.fulfill({status:error.code==='42501'?403:400,json:{code:error.code}});
   }
  }
  return route.continue();
 });
 const page = await context.newPage();
 page.setDefaultTimeout(16000);
 const errors = [];
 page.on('pageerror',error=>{errors.push(error.message); if(process.env.DD_ARCHIVE_QA_DEBUG)console.error(error.stack);});
 if(process.env.DD_ARCHIVE_QA_DEBUG) {
  page.on('response',response=>{if(response.url().startsWith(BASE)&&!response.ok())console.error(response.status(),response.url());});
  page.on('console',message=>{if(message.type()==='warning'&&/Archive|historical source unavailable/.test(message.text()))console.error(message.text());});
 }
 return {context,page,errors};
}
async function loadCase(page,id,focus) {
 await page.goto(readTab(id,focus),{waitUntil:'domcontentloaded'});
 const dialog = page.locator('#archiveCaseDialog[open]');
 await dialog.locator('#archiveCaseTitle').waitFor().catch(async error=>{
  if(process.env.DD_ARCHIVE_QA_DEBUG)console.error(await page.evaluate(()=>({
   title:document.title,url:location.href, archive:document.getElementById('archivePage')?.className,
   status:document.getElementById('archiveStatus')?.textContent,
   caseCount:typeof historicalRecords==='undefined'?null:historicalRecords.length
  })));
  throw error;
 });
 return dialog;
}
async function community(dialog) {
 const panel = dialog.locator('[data-dd-community-evidence]');
 await panel.locator('summary').first().press('Enter');
 await panel.getByText('Community submissions appear here as awaiting review.',{exact:false}).waitFor();
 return panel;
}
async function run() {
 const f = await fixture();
 await f.invoke(MOD,'provision_discussion');
 await f.enable();
 const browser = await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',
  headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for(const width of [320,820,1280]) {
   const {context,page,errors} = await browserPage(browser,width,f,null,false);
   try {
    const dialog = await loadCase(page,'featured-nimitz-2004');
    await dialog.getByRole('heading',{name:'Source-checked case research'}).waitFor();
    assert.equal(await dialog.locator('[data-dd-community-evidence]').count(),0);
    const research = dialog.locator('.dd-archive-research');
    assert.equal(await research.locator('details[open]').count(),0,'Research panels start collapsed');
    await open(research,'Research timeline');
    await research.getByRole('link',{name:'Written testimony of Cmdr David Fravor'}).first().click();
    assert.equal(await research.locator('details[data-evidence-section="witness"]').getAttribute('open'),'');
    await research.getByRole('button',{name:/Save Written testimony.*to W.NE citations/}).click();
    const saved = await page.evaluate(()=>JSON.parse(localStorage.getItem('wne_research_references_v1')||'[]'));
    assert.equal(saved[0].publisher,'U.S. House Oversight Committee');
    const size = await dialog.locator('.evidence-shell').evaluate(node=>[node.clientWidth,node.scrollWidth]);
    assert(size[1]<=size[0]+1,'Research modal has no horizontal overflow at '+width);
    assert.deepEqual(errors.filter(error=>/ReferenceError|SyntaxError/.test(error)),[]);
   } finally { await context.close(); }
  }
  const user = await browserPage(browser,393,f,A);
  const guest = await browserPage(browser,393,f,null);
  const mod = await browserPage(browser,820,f,MOD);
  const reader = await browserPage(browser,393,f,B);
  try {
   const uDialog = await loadCase(user.page,CASE);
   const panel = await community(uDialog);
   await open(panel,'Submit evidence');
   await panel.getByLabel('Evidence title').fill('Anchorage radar statement');
   await panel.getByLabel('Evidence category').selectOption('official');
   await panel.getByLabel('Original source URL').fill('https://example.org/verified-test-radar');
   await panel.getByLabel('Publication or event date (optional)').fill('1987-01');
   await panel.getByLabel('Publisher or witness attribution').fill('Example Archive');
   await panel.getByLabel('Description',{exact:true}).fill('A detailed summary of this fictional archive statement.');
   await panel.getByLabel('Short attributed quotation (optional)').fill('The radar review finished.');
   await panel.getByLabel('Relevance to this case').fill('This record discusses the timing of the radar returns.');
   await panel.getByLabel(/Also post to Discussion Boards/).check();
   assert.equal(await panel.locator('input[type=file]').count(),0);
   await panel.getByRole('button',{name:'Add evidence'}).click();
   await panel.getByText('A reviewer has yet to verify the source.',{exact:false}).waitFor();
   assert.match(await panel.innerText(),/A reviewer has yet to verify the source/);
   assert.equal((await f.db.query('select count(*) n from public.dd_forum_threads')).rows[0].n,1);
   const id = await panel.locator('[data-community-evidence-id]').first().getAttribute('data-community-evidence-id');

   let gDialog = await loadCase(guest.page,CASE);
   const gPanel = await community(gDialog);
   await gPanel.getByText('Anchorage radar statement',{exact:true}).waitFor();
   assert.equal(await gPanel.getByRole('button',{name:'Sign in to contribute'}).count(),1);
   assert.equal(await gPanel.getByText('Moderation queue and reports').count(),0);

   const mDialog = await loadCase(mod.page,CASE);
   const mPanel = await community(mDialog);
   await open(mPanel,'Moderation queue and reports');
   const moderation = mPanel.locator('details').filter({hasText:'Moderation queue and reports'}).first();
   await open(moderation,'Review evidence');
   await moderation.getByLabel('Evidence status').selectOption('source_verified');
   await moderation.getByLabel('Approve for public display').check();
   await moderation.getByLabel('Moderation reason').fill('Original source and attribution checked for this fixture.');
   await moderation.getByRole('button',{name:'Save review'}).click();
   await moderation.getByText('No submissions for review on this page.').waitFor();

   const thread = (await f.db.query('select link_url,body from public.dd_forum_threads')).rows[0];
   assert.match(thread.body,/Archive case: Japan Airlines Flight 1628/);
   assert.match(thread.body,/This record discusses the timing/);
   assert.match(thread.link_url,new RegExp('dd_evidence='+id));
   gDialog = await loadCase(guest.page,CASE,id);
   const approved = gDialog.locator('[data-community-evidence-id="'+id+'"]');
   await approved.getByText('Anchorage radar statement',{exact:true}).waitFor();
   assert.match(await approved.innerText(),/Source verified/);
   assert.match(await approved.innerText(),/Claims in the source still require evaluation/);
   assert.match(await approved.innerText(),/Pilot_A.*First published contribution/);
   assert.match(await approved.getByRole('link',{name:'Open Discussion Board post'}).getAttribute('href'),
    new RegExp('dd_thread='+id));
   await approved.getByRole('button',{name:'Add to W.NE citations'}).click();
   const citations = await guest.page.evaluate(()=>JSON.parse(localStorage.getItem('wne_research_references_v1')||'[]'));
   assert(citations.some(row=>row.url==='https://example.org/verified-test-radar'&&row.publisher==='Example Archive'));
   await approved.getByRole('button',{name:'Save to Board'}).click();
   await guest.page.locator('#collectionPicker[open]').waitFor();
   await guest.page.keyboard.press('Escape');

   const rDialog = await loadCase(reader.page,CASE);
   const rPanel = await community(rDialog);
   await rPanel.getByRole('button',{name:'Helpful (0)',exact:true}).click();
   await rPanel.getByRole('button',{name:'Helpful (1)',exact:true}).waitFor();
   await open(rPanel,'Discussion and replies');
   await rPanel.getByLabel('Comment',{exact:true}).fill('Can we compare the original timing logs?');
   await rPanel.getByRole('button',{name:'Post comment'}).click();
   await rPanel.getByText('Can we compare the original timing logs?',{exact:true}).waitFor();
   await open(rPanel,/^Reply$/);
   await rPanel.getByLabel('Reply',{exact:true}).fill('Yes, let us check the source dates first.');
   await rPanel.getByRole('button',{name:'Post reply'}).click();
   await rPanel.getByText('Yes, let us check the source dates first.',{exact:true}).waitFor();
   await open(rPanel,'Report evidence');
   await rPanel.getByLabel('What should a reviewer check?').fill('Please review the date reference for accuracy.');
   await rPanel.getByRole('button',{name:'Send report'}).click();
   await rPanel.getByText('Report sent to moderators.').waitFor();
   for(const member of FLAGGERS.slice(1)) await f.invoke(member,'report',{id,reason:'Please recheck this test source.'});
   const hidden = await loadCase(guest.page,CASE);
   const hiddenCommunity = await community(hidden);
   assert.equal(await hiddenCommunity.getByText('Anchorage radar statement',{exact:true}).count(),0);
   assert.equal((await f.db.query('select status from public.dd_forum_threads')).rows[0].status,'removed');
   const owner = await loadCase(user.page,CASE);
   const ownerPanel = await community(owner);
   await ownerPanel.getByText('Hidden after five flags. Awaiting moderator review.').waitFor();

   const collection = await loadCase(guest.page,'us-jal-1628');
   await collection.getByRole('heading',{name:'Cases documented in this collection'}).waitFor();
   assert.equal(await collection.locator('[data-dd-community-evidence]').count(),0);
   for(const person of [user,guest,mod,reader]) {
    assert.deepEqual(person.errors.filter(error=>/ReferenceError|SyntaxError|undefined.*(map|querySelector)/.test(error)),[]);
   }
  } finally {
   await Promise.all([user,guest,mod,reader].map(person=>person.context.close()));
  }
  console.log('PASS isolated Archive Chromium: editorial mobile/desktop, automatic publishing, five flags, opt-in forum post, citations, Boards, votes, comments, replies and reporting');
 } finally {
  await browser.close();
  await f.db.close();
 }
}
run().catch(error=>{console.error(error);process.exitCode=1});
