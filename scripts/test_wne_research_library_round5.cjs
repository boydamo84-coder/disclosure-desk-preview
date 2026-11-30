'use strict';
// Real packaged UI, isolated Chromium accounts. No production writes.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {open}=require('./fixtures/wne-research-qa2.cjs');
const baseKey='wne_research_references_v1',notesKey='wne_research_edition_bible_v1';
const savedSources=[{title:'Unused earlier source',url:'https://example.org/unused',publisher:'Source',addedAt:'2026-11-30'},{title:'Relevant source',url:'https://example.org/relevant',publisher:'Source',addedAt:'2026-11-30'}];
async function citation(q,index,number){
 const {f,child}=q;
 await q.selectText('Observation');await child.evaluate(()=>getSelection().collapseToEnd());
 const tab=f.locator('[data-ribbon="citations"]');if(await tab.getAttribute('aria-pressed')!=='true')await tab.click();
 await f.getByRole('button',{name:'Insert saved citation'}).click();
 await f.locator('#dd-m40-cite-select').selectOption(String(index));await f.locator('#dd-m40-cite-style').selectOption('academic');
 assert.match(await f.locator('#dd-m40-cite-preview').innerText(),new RegExp('Will insert: \\['+number+'\\]'));
 await f.locator('#dd-m40-cite-insert').click();await q.save();
 assert.equal(await q.editor.locator('a[data-wne-citation]').last().textContent(),'['+number+']');
}
(async()=>{
 let q=await open({title:'New research report',html:'<p>Observation.</p>',width:1280,height:800});
 let exported;
 try{
  const {child,page,ctx,f}=q;
  await child.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[baseKey,savedSources]);
  await citation(q,1,1);
  const verify=await child.evaluate(()=>window.DDWNECitations.numberFor('https://example.org/relevant'));assert.equal(verify,1);
  assert.equal(await child.evaluate(()=>window.DDWNECitations.numberFor('https://example.org/new')),2);
  await page.locator('#bibleBtn').click();
  const library=page.frameLocator('#bible');
  await library.locator('#title').fill('Private transferable field note');await library.locator('#note').fill('Synthetic source observation.');await library.locator('#add').click();
  await library.getByText('Transfer or back up my research library',{exact:true}).click();
  const download=ctx.waitForEvent('download');await library.locator('#dd-portable-export').click();const d=await download;
  exported=JSON.parse(fs.readFileSync(await d.path(),'utf8'));
  assert.equal(exported.notes.length,1);assert.equal(exported.collections[0].entries.length,2);
  assert(!JSON.stringify(exported).includes(q.DOC));assert(!JSON.stringify(exported).includes(q.USER));
  console.log('PASS new document numbering independent of shared library; local library export has notes/sources but no document/account IDs');
 }finally{await q.close()}
 q=await open({title:'Legacy report remains intact',sections:[{id:'a',title:'Observation',html:'<p>Observation <a href="https://example.org/relevant" data-wne-citation="3" title="Relevant source">[3]</a>; older manual [4].</p>'},{id:'b',title:'Second section',html:'<p>Other section <a href="https://example.org/other" data-wne-citation="6" title="Another source">[6]</a>.</p>'}],width:393,height:852});
 try{
  const {page,child,f}=q;
  await child.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[baseKey,savedSources]);
  assert.equal(await child.evaluate(()=>window.DDWNECitations.numberFor('https://example.org/relevant')),3);
  assert.equal(await child.evaluate(()=>window.DDWNECitations.numberFor('https://example.org/new')),7);
  const batch=await child.evaluate(()=>{const n=window.DDWNECitations.numbering();return [n.next('https://example.org/a'),n.next('https://example.org/b'),n.next('https://example.org/a')]});
  assert.deepEqual(batch,[7,8,7]);
  assert.equal(await q.editor.locator('a[data-wne-citation]').first().innerText(),'[3]');
  console.log('PASS legacy numbers, manual references, other sections and repeated source batch preserved');
  // Portrait split gives the editor most of the available height, with tools hidden by default.
  await page.locator('#bothBtn').click();await page.waitForTimeout(300);
  assert.equal(await page.locator('#splitter').getAttribute('aria-valuenow'),'70');
  assert.equal(await page.locator('#editorHeaderTools').getAttribute('aria-expanded'),'false');
  const visible=await child.evaluate(()=>innerHeight-document.querySelector('#editor').getBoundingClientRect().top);
  assert(visible>=130,'portrait split editing height '+visible);await page.locator('#writerBtn').click();
  assert.equal(await page.locator('#editorHeaderTools').getAttribute('aria-expanded'),'true');
  console.log('PASS mobile portrait split usable editing space and return to Editor',visible);
  // Public evidence catalogue, not a synthetic archive.
  const hits=await child.evaluate(async()=>await (await fetch('/api/research/archive-search?q=PR159')).json());
  const a=hits.cases.find(c=>c.collection==='PURSUE releases'),b=hits.cases.find(c=>c.collection==='Video library');
  assert(a&&b);assert.equal(a.year,'1952');assert.equal(b.year,'2026');assert.equal(a.originalAsset,b.originalAsset);assert.match(a.dateType,/7\/2\/52/);
  
  await f.locator('[data-ribbon="insert"]').click();
  // Existing insertion control is reachable through the real ribbon.
  await f.locator('#dd-word-context-v1 [data-action=compare]').click();
  await f.locator('#dd-compare-archive-tab').click();await f.locator('#dd-archive-query').fill('PR159');
  await f.locator('#dd-archive-results label').first().waitFor();
  const rows=f.locator('#dd-archive-results label').filter({hasText:'DOW-UAP-PR159'});
  assert.equal(await rows.count(),2);
  for(let i=0;i<2;i++)await rows.nth(i).locator('input').check();
  assert.match(await f.locator('#dd-comparison-preview').innerText(),/Source overlap/);
  assert.match(await f.locator('#dd-comparison-preview').innerText(),/Source collection/);
  await f.locator('#dd-comparison-confirm').click();await q.save();
  assert.match(await q.editor.innerText(),/Source overlap/);
  const numbers=await q.editor.locator('a[data-wne-citation]').evaluateAll(nodes=>nodes.map(x=>x.dataset.wneCitation));assert.deepEqual(numbers,['3','7','8']);
  console.log('PASS source overlap and human-readable dates in actual comparison preview');
  await page.locator('#bibleBtn').click();
  const lib=page.frameLocator('#bible');await lib.locator('#title').fill('Destination existing note');await lib.locator('#note').fill('Do not replace.');await lib.locator('#add').click();
  await lib.getByText('Transfer or back up my research library',{exact:true}).click();
  page.removeAllListeners('dialog');let accept=true;page.on('dialog',d=>accept?d.accept():d.dismiss());
  const upload=async data=>lib.locator('#dd-portable-file').setInputFiles({name:'private-library.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  // Add third collection and an intentionally colliding note ID.
  exported.collections.push({id:'p_field',name:'Field Collection',entries:[{title:'Field link',url:'https://example.org/field',publisher:'Example'}]});
  await upload(exported);await lib.locator('#dd-portable-status').filter({hasText:/Imported/}).waitFor();
  assert.equal(await child.evaluate(k=>JSON.parse(localStorage.getItem(k)).entries.length,notesKey),2);
  assert.equal(await child.evaluate(()=>JSON.parse(localStorage.getItem('wne_research_reference_projects_v1')).length),1);
  assert.equal(await child.evaluate(k=>JSON.parse(localStorage.getItem(k)).length,baseKey),4);
  const before=await child.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('wne_research_')).map(k=>[k,localStorage.getItem(k)])));
  await upload(exported);await lib.locator('#dd-portable-status').filter({hasText:/already present/}).waitFor();
  await upload({...exported,notes:[...exported.notes,{...exported.notes[0],id:'unsafe',url:'javascript:alert(1)'}]});
  await lib.locator('#dd-portable-status').filter({hasText:/Invalid note/}).waitFor();
  accept=false;await upload({...exported,notes:[{...exported.notes[0],id:'cancelled',title:'Cancelled addition'}]});
  await lib.locator('#dd-portable-status').filter({hasText:/Import cancelled/}).waitFor();
  assert.deepEqual(await child.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('wne_research_')).map(k=>[k,localStorage.getItem(k)]))),before);
  // Force a quota failure on a later storage write, then prove rollback.
  accept=true;const lf=await page.locator('#bible').elementHandle().then(h=>h.contentFrame());
  await lf.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='wne_research_reference_projects_v1'&&String(v).includes('p_quota'))throw new DOMException('Synthetic quota','QuotaExceededError');return original.call(this,k,v)}});
  await upload({...exported,notes:[{...exported.notes[0],id:'quota',title:'Quota note'}],collections:[...exported.collections,{id:'p_quota',name:'Quota',entries:[]}]});
  await lib.locator('#dd-portable-status').filter({hasText:/Changes rolled back/}).waitFor();
  assert.deepEqual(await child.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('wne_research_')).map(k=>[k,localStorage.getItem(k)]))),before);
  assert.equal(q.metrics.publishAttempts,0);assert.deepEqual(q.metrics.errors,[]);
  console.log('PASS import merges safely, repeat import is idempotent, invalid/cancelled/quota-failed import retains existing records');
 }finally{await q.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
