'use strict';
// Real packaged Writer and publisher UI; controlled Auth/revision/language-service
// responses only. All external writes blocked by the fixture. No live deployment.
const assert=require('node:assert/strict');
const {open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{
 for(const width of [393,1280]){
 const q=await open({width,title:'Synthetic QA research report',html:'<p>BEFORE Original AFTER</p><p>International <b>Research</b> Report. teh word.</p><ul><li>First list item</li><li>Second list item</li></ul>'});
 try{
  const {f,child,editor,page}=q;
  const saved=()=>child.evaluate(()=>window.WNECloudIntegration.readSavedDocument());
  const btn=id=>f.locator('#'+id);
  // A collapsed caret must not resurrect an earlier noncollapsed selection.
  await q.selectText('Original');await child.evaluate(()=>getSelection().collapseToEnd());await btn('bold').click();
  await page.keyboard.insertText(' NEW');await q.save();assert.match((await saved()).chapters[0].html,/Original.*NEW/);
  await f.locator('[data-ribbon="review"]').click();await f.locator('[data-action="find"]').click();await btn('wne-find-query').fill('International Research Report');
  assert.equal(await btn('wne-find-count').textContent(),'1 of 1');
  await btn('wne-find-query').fill('list item');await btn('wne-find-replace').fill('entry');
  await btn('wne-replace-all').click();await f.getByRole('button',{name:'Continue',exact:true}).click();
  await q.save();assert.match((await saved()).chapters[0].html,/First entry/);
  await btn('wne-find-close').click();await f.locator('[data-ribbon="home"]').click();await btn('undo').click();await q.save();assert.match((await saved()).chapters[0].html,/First list item/);
  // Verify the real archive bridge from packaged data, not a synthetic archive.
  const hits=await child.evaluate(async()=>await (await fetch('/api/research/archive-search?q=Tremonton')).json());
  assert(hits.archiveCount>10000&&hits.total>0);assert(hits.cases.some(c=>c.collection==='PURSUE releases'));
  const paged=await child.evaluate(async()=>Promise.all([0,30].map(async offset=>await (await fetch('/api/research/archive-search?q=Project%20Blue%20Book&collection=Historical%20archive&offset='+offset)).json())));
  assert.equal(paged[0].cases.length,30);assert.equal(paged[1].offset,30);assert.notEqual(paged[1].cases[0].id,paged[0].cases[0].id);
  // Add two private references, insert one into actual document and explicitly
  // allow only that source through the publication preview.
  await q.selectText('Original');await child.evaluate(()=>getSelection().collapseToEnd());
  await f.locator('[data-ribbon="citations"]').click();await f.getByRole('button',{name:'Add source to citation list'}).click();
  for(const [title,url] of [['Public source','https://example.org/public'],['Private source','https://example.org/private']]){
   await btn('dd-m40-cite-new').click();await btn('dd-m40-cite-title').fill(title);await btn('dd-m40-cite-url').fill(url);await btn('dd-m40-cite-save-only').click();
  }
  await btn('dd-m40-cite-select').selectOption('0');await btn('dd-m40-cite-style').selectOption('academic');await btn('dd-m40-cite-insert').click();await q.save();
  assert.match((await saved()).chapters[0].html,/data-wne-citation="1"/);
  await f.getByRole('button',{name:'Insert bibliography'}).click();await btn('dd-export-notice-ok').click();await q.save();
  assert.match((await saved()).chapters[0].html,/References/);
  await f.locator('[data-ribbon="file"]').click();await f.getByRole('menuitem',{name:'Submit to Community Research'}).click();
  const pub=f.locator('dialog[aria-label="Community Research submission"]');await pub.getByRole('heading',{name:'Publish a research article'}).waitFor();
  const details=pub.locator('details').filter({hasText:'Choose saved citations for this article'});await details.locator('summary').click();assert.equal(await details.locator('input:checked').count(),0);await details.locator('input').first().check();await details.getByRole('button',{name:'Add selected citations'}).click();
  const refs=await pub.getByLabel('Public references (one per line)').inputValue();assert(refs.includes('example.org/public')&&!refs.includes('example.org/private'));
  await pub.getByRole('button',{name:'Close',exact:true}).click();
  await f.locator('[data-ribbon="home"]').click();await btn('font').selectOption('Arial');await btn('size').selectOption('18');await q.save();
  await f.locator('[data-ribbon="file"]').click();await f.locator('[data-file-action="export"]').click();const event=q.ctx.waitForEvent('page');await btn('dd-research-pdf').click();const popup=await event;await popup.waitForURL(/^blob:/);await popup.emulateMedia({media:'print'});
  assert.equal(await popup.evaluate(()=>window.opener),null);assert.equal(await popup.locator('body').evaluate(el=>getComputedStyle(el).fontSize),'18px');assert.match(await popup.locator('body').evaluate(el=>getComputedStyle(el).fontFamily),/Arial/);assert(!await btn('dd-export-notice').isVisible());await popup.close();
  assert.equal(q.metrics.publishAttempts,0);assert.deepEqual(q.metrics.errors,[]);
  console.log('PASS W.NE QA2 '+width+'px: caret, cross-format find, undo, full archive, linked citation/bibliography, chosen public refs, print font and secure popup');
 }finally{await q.close()}
 }
})().catch(e=>{console.error(e);process.exitCode=1});
