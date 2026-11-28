'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright-core');
const {PDFDocument,StandardFonts}=require('pdf-lib');
const origin=process.env.BAASS_QA_ORIGIN||'http://127.0.0.1:4173';
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dd-baass-qa-'));
 let browser;
 try{
  const synthetic=await PDFDocument.create(),font=await synthetic.embedFont(StandardFonts.Helvetica);
  for(let n=1;n<=538;n++){
   const p=synthetic.addPage([612,792]);p.drawText(n===5?'radar radar':n===7?'Radar':n===538?'radar final match':'Synthetic private fixture page '+n,{x:36,y:700,size:18,font});
  }
  const fixture=path.join(tmp,'fixture.pdf');fs.writeFileSync(fixture,await synthetic.save());
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:393,height:852},permissions:['clipboard-read','clipboard-write']});
  await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort('blockedbyclient'));
  const page=await context.newPage();const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.type(),m.text().slice(0,220));});
  await page.goto(origin+'/baass-ten-month-report');
  await page.locator('#load-source').click();await page.waitForFunction(()=>document.querySelector('#load-status').textContent.includes('did not allow'));
  await page.locator('#share-report').click();await page.waitForFunction(()=>document.querySelector('#report-share-status').textContent.includes('copied'));assert.match(await page.locator('#report-share-status').textContent(),/copied/);
  await page.locator('#local-pdf').setInputFiles(fixture);
  await page.waitForFunction(()=>document.querySelector('#page-status').textContent==='PDF page 1 of 538',{},{timeout:45000});
  assert.equal(await page.locator('#pdf-page').isVisible(),true);
  await page.locator('#document-query').fill('radar');await page.locator('#find-query').click();
  await page.waitForFunction(()=>Boolean(document.querySelector('#search-status').textContent.trim()),{},{timeout:10000}).catch(async e=>{console.error('Find button state:',await page.locator('#find-query').evaluate(el=>({outer:el.outerHTML,rect:el.getBoundingClientRect().toJSON(),elementAt:document.elementFromPoint(el.getBoundingClientRect().x+10,el.getBoundingClientRect().y+10)?.outerHTML.slice(0,100)})));throw e;});
  await page.waitForFunction(()=>document.querySelector('#search-status').textContent.includes('538 pages searched'),{},{timeout:120000}).catch(async e=>{console.error('First search progress:',await page.locator('#search-status').textContent());throw e;});
  assert.match(await page.locator('#search-status').textContent(),/3 matching pages/);
  assert.match(await page.locator('#search-snippet').textContent(),/PDF page 5 · 2 occurrences/);
  await page.locator('#next-match').click();assert.match(await page.locator('#search-snippet').textContent(),/PDF page 7/);
  await page.locator('#next-match').click();assert.match(await page.locator('#search-snippet').textContent(),/PDF page 538/);
  await page.locator('#prev-match').click();await page.locator('#include-query').check();await page.locator('#copy-page').click();await page.waitForFunction(()=>document.querySelector('#share-status').textContent.includes('copied'));
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'https://uapdisclosuredesk.com/baass-ten-month-report#page=7&q=radar');
  await page.locator('#close-document').click();assert.equal(await page.locator('#reader').isVisible(),false);
  await page.goto(origin+'/baass-ten-month-report#page=7&q=radar');
  await page.locator('#local-pdf').setInputFiles(fixture);
  await page.waitForFunction(()=>document.querySelector('#search-status').textContent.includes('538 pages searched'),{},{timeout:180000}).catch(async e=>{console.error('Shared search progress:',await page.locator('#search-status').textContent());throw e;});
  assert.equal(await page.locator('#page-number').inputValue(),'7');assert.match(await page.locator('#search-snippet').textContent(),/PDF page 7/);
  for(const width of [320,393,820,1280]){
   await page.setViewportSize({width,height:850});await page.waitForTimeout(300);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'No horizontal layout overflow '+width);
  }
  if(process.env.BAASS_QA_PDF){
   await page.goto(origin+'/baass-ten-month-report#page=5');await page.locator('#local-pdf').setInputFiles(process.env.BAASS_QA_PDF);
   await page.waitForFunction(()=>document.querySelector('#load-status').textContent.includes('Checksum matches'),{},{timeout:60000});
   await page.waitForFunction(()=>document.querySelector('#page-status').textContent.startsWith('PDF page 5 of'),{},{timeout:60000});
   assert.equal(await page.locator('#pdf-page').isVisible(),true);
   assert.equal(await page.locator('#page-text-details').isVisible(),false);
   await page.locator('#document-query').fill('radar');await page.locator('#find-query').click();
   await page.waitForFunction(()=>document.querySelector('#search-status').textContent.includes('538 pages searched'),{},{timeout:150000});
   const r=await page.locator('#search-status').textContent();console.log('Actual archive PDF search:',r);
   assert.match(r,/matching pages/);assert.doesNotMatch(r,/No matching pages/);
   assert.equal(await page.locator('#search-snippet mark').count(),0,'Respect PDF copy restriction');
   await page.locator('#next-match').click();await page.waitForFunction(()=>document.querySelector('#page-status').textContent.startsWith('PDF page '),{},{timeout:35000});
   console.log('Actual page:',await page.locator('#page-status').textContent());
   assert.equal(await page.locator('#pdf-page').isVisible(),true);
  }
  assert.deepEqual(errors,[]);console.log('PASS BAASS local reader: source failure, private rendering, full-document lookup, matching-page navigation, shared deep link, clipboard and responsive widths.');
 }finally{await browser?.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
