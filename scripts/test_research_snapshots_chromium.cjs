'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{open}=require('./fixtures/wne-research-qa2.cjs');
(async()=>{
 for(const width of [393,1280]){
  const q=await open({title:'QA chronology',width,height:850,html:'<p>Intro before research.</p><p>End of report.</p>'});
  try{
   const {page,ctx,child,editor,f}=q;
   const local={id:'local-fixture',name:'QA private board',links:[],notes:[],timeline:[{date:'1980-01-01',datePrecision:'year',title:'Board research event',sources:[{title:'Example archive record',url:'https://www.archives.gov/example',locator:'p. 2'}]}],graphs:[]};
   await child.evaluate(({owner,local})=>{localStorage.setItem('dd_local_boards_account_v1_'+owner,JSON.stringify([local]));localStorage.setItem('dd_local_boards_guest_v1',JSON.stringify([{name:'OTHER ACCOUNT SECRET',links:[],timeline:[]}]))},{owner:q.USER,local});
   await ctx.route('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',r=>r.fulfill({path:path.resolve('node_modules/leaflet/dist/leaflet.js'),contentType:'application/javascript'}));
   const site=await ctx.newPage(),errors=[];site.on('pageerror',e=>errors.push(e.message));await site.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
   await site.goto(q.base+'/index.html?dd_tab=archivePage',{waitUntil:'domcontentloaded'});
   await site.waitForFunction(()=>typeof archiveCaseOpen==='function'&&historicalRecords.some(r=>r.id==='featured-rendlesham-1980'));
   await site.evaluate(owner=>{ddSwitchBoardSpace(owner);archiveCaseOpen('featured-rendlesham-1980')},q.USER);
   const caseDlg=site.locator('#archiveCaseDialog');
   await caseDlg.locator('.dd-evidence-dna').waitFor();
   await caseDlg.locator('.dd-evidence-dna > summary').click();
   await caseDlg.locator('.dd-evidence-graph > summary').click();
   await caseDlg.getByRole('button',{name:'Open full graph / Save to Board'}).click();
   const graph=site.getByRole('dialog',{name:'Evidence DNA graph',exact:true});await graph.waitFor();
   const svg=graph.locator('svg');const w=await svg.evaluate(n=>n.getBoundingClientRect().width);await graph.getByRole('button',{name:'Zoom in'}).click();assert((await svg.evaluate(n=>n.getBoundingClientRect().width))>w);
   await graph.getByLabel('Inspect relationships for a node').selectOption({index:1});assert(await graph.locator('.dd-graph-relationships li').count()>0);
   await graph.getByRole('button',{name:'Save to Board'}).click();
   const pick=site.getByRole('dialog',{name:'Save graph to private Investigation Board'});
   await pick.getByLabel('Investigation Board',{exact:true}).selectOption('0');await pick.getByRole('button',{name:'Save graph'}).click();await pick.getByRole('status').getByText('Saved privately to QA private board.').waitFor();
   await pick.getByRole('button',{name:'Close'}).click();await graph.getByRole('button',{name:'Close'}).click();
   // Save source-checked timeline in Board and preserve all citations + month precision.
   const group=caseDlg.locator('[data-evidence-section="timeline"]');await group.locator('summary').click();
   await group.getByRole('button',{name:'Add to my timeline'}).first().click();
   const picker=site.locator('#collectionPicker');await picker.getByRole('button',{name:/QA private board/}).click();await picker.getByRole('button',{name:/Done/}).click();
   const board=await site.evaluate(owner=>JSON.parse(localStorage.getItem('dd_local_boards_account_v1_'+owner))[0],q.USER);
   assert.equal(board.graphs.length,1);assert(board.graphs[0].edges.length>0);assert(board.timeline.some(t=>t.datePrecision==='month'&&t.sources.length>=2));
   await site.evaluate(()=>{document.getElementById('archiveCaseDialog').close();ddUserNavigateTo('boards')});
   await site.locator('#boardList .connections > summary').first().click();await site.getByRole('button',{name:'Open graph',exact:true}).click();await graph.waitFor();assert.match(await graph.innerText(),/Rendlesham/);await graph.getByRole('button',{name:'Close'}).click();await site.close();
   // Timeline insert via the real W.NE ribbon and own device Boards.
   await q.selectText('Intro before research.');
   await f.locator('button[data-ribbon="insert"]').click();
   await f.locator('button[data-action="timeline"]').click();
   const tl=f.getByRole('dialog',{name:'Insert research timeline'});await tl.getByRole('button',{name:'Private Boards'}).click();
   await tl.getByRole('button',{name:'QA private board',exact:true}).click();assert.equal(await tl.getByText('OTHER ACCOUNT SECRET').count(),0);
   await tl.getByRole('checkbox').first().check();await tl.getByRole('button',{name:'Add selected events'}).click();
   await tl.getByRole('button',{name:'Archive cases'}).click();await tl.getByLabel('Select archive case').selectOption('featured-rendlesham-1980');
   await tl.getByRole('checkbox').first().check();await tl.getByRole('button',{name:'Add selected events'}).click();
   await tl.getByRole('button',{name:'Add private event'}).click();await tl.getByLabel('Date (preserve known precision)').fill('1981-01');await tl.getByLabel('Event',{exact:true}).fill('My private follow-up');await tl.getByLabel('Private notes').fill('Check original observation dates');await tl.getByRole('button',{name:'Save event'}).click();
   await tl.getByLabel('Layout',{exact:true}).selectOption('table');await tl.getByRole('button',{name:'Sort chronologically'}).click();await tl.getByRole('button',{name:'Insert timeline',exact:true}).click();
   const inserted=editor.locator('[data-wne-research-timeline]');await inserted.waitFor();
   assert.match(await inserted.innerText(),/1980-12/);assert.match(await inserted.innerText(),/1981-01/);assert.equal(await inserted.locator('[data-wne-timeline-row]').count(),3);assert((await inserted.locator('a').count())>=3);
   assert.equal(await editor.locator(':scope > *').nth(0).textContent(),'Intro before research.');
   await q.save();await child.evaluate(()=>window.WNEWordDocument.render());const saved=await child.evaluate(()=>window.__trialState.row.content.chapters[0].html);assert(saved.includes('data-wne-research-timeline="table"')&&saved.includes('data-wne-timeline-field="source-locator"'));
   await q.selectText('My private follow-up');await f.locator('button[data-action="timeline"]').click();
   const edit=f.getByRole('dialog',{name:'Edit timeline'});await edit.getByLabel('Layout',{exact:true}).selectOption('chronology');
   await edit.getByRole('button',{name:'Update timeline'}).click();
   assert.equal(await inserted.getAttribute('data-wne-research-timeline'),'chronology');assert.equal(await inserted.locator('[data-wne-timeline-row]').count(),3);
   await q.selectText('End of report.');await f.locator('button[data-action="dna"]').click();
   const dna=f.getByRole('dialog',{name:'Insert Evidence DNA',exact:true});await dna.getByRole('button',{name:'QA private board',exact:true}).click();await dna.getByRole('button',{name:'Add graph',exact:true}).click();await dna.getByRole('button',{name:'Insert graph(s) and citations'}).click();
   await editor.locator('img[alt*="Evidence DNA graph"]').waitFor();assert((await editor.locator('img[alt*="Evidence DNA graph"]').getAttribute('src')).startsWith('data:image/'));
   await q.save();const html=await child.evaluate(()=>window.__trialState.row.content.chapters[0].html);assert(html.includes('Verified cross-case connections: 0.')&&html.includes('data:image/')&&html.includes('data-wne-research-timeline="chronology"'));
   const report=await child.evaluate(async()=>{const d=await window.WNECloudIntegration.readSavedDocument(),blob=await window.DDResearchDocx.exportFile(d),zip=await JSZip.loadAsync(await blob.arrayBuffer());return {xml:await zip.file('word/document.xml').async('string'),media:Object.keys(zip.files).filter(x=>x.startsWith('word/media/')&&!x.endsWith('/')).length}});
   assert.match(report.xml,/My private follow-up/);assert.match(report.xml,/Evidence DNA/);assert(report.media>0);
   if(width===1280){const tab=f.locator('[data-ribbon=view]');await tab.click();const opened=ctx.waitForEvent('page');await f.locator('[data-action=page-preview]').click();const pop=await opened;await pop.waitForURL(/^blob:/);assert.match(await pop.locator('body').innerText(),/My private follow-up/);assert.equal(await pop.locator('img[alt*="Evidence DNA graph"]').count(),1);const bytes=await pop.pdf({preferCSSPageSize:true,printBackground:true});assert(bytes.length>5000);await pop.close()}

   assert.deepEqual(q.metrics.errors,[]);assert.equal(q.metrics.publishAttempts,0);assert.deepEqual(errors.filter(e=>!e.includes('L is not defined')),[]);
   console.log('PASS '+width+'px case graph zoom/inspection, save/reopen board, month and multiple source preservation, own-account timeline selection/edit/save, graph image and full citations, DOCX/PDF, no publication');
  }finally{await q.close()}
 }
})().catch(error=>{console.error(error);process.exitCode=1});
