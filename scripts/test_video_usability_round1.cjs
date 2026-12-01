'use strict';
// Browser contract for real packaged video UI. No external requests or account writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.resolve('.release-staging/public-site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{for(const width of [320,393,1280]){const ctx=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='localhost'||route.request().method()!=='GET')return route.abort();const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:'Not packaged'});return route.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'application/octet-stream'})});
 await page.goto('http://localhost/?dd_tab=clips',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelectorAll('#clipsFeed .clip-card').length>=12);
 for(const [query,id] of [['Go Fast','dvids-956683'],['FLIR1','dvids-955825'],['Nimitz','dvids-955825'],['Tic-Tac','dvids-955825'],['Gimbal','dvids-956955']]){await page.locator('#clipSearch').fill(query);await page.waitForFunction(id=>document.querySelector('#clipsFeed [data-video-id="'+id+'"]'),id);assert(await page.locator('#clipsFeed [data-video-id="'+id+'"] .dd-video-date').isVisible());}
 await page.locator('#clipSearch').fill('zzzz-no-evidence-20261201');assert(await page.locator('[data-reset-clips]').isVisible());await page.locator('[data-reset-clips]').click();assert.equal(await page.locator('#clipSearch').inputValue(),'');
 await page.locator('#clipSearch').fill('Gimbal');await page.locator('#clipsFeed [data-video-id="dvids-956955"] [data-clip-action="later"]').click();await page.locator('#clipSearch').fill('');await page.locator('#clipWatchLaterOnly').check();assert.equal(await page.locator('#clipsFeed .clip-card').count(),1);assert.equal(await page.locator('#clipsFeed .clip-card').getAttribute('data-video-id'),'dvids-956955');await page.locator('#clipWatchLaterOnly').uncheck();
 await page.locator('#clipWatchLaterOnly').uncheck();await page.locator('#clipSearch').fill('Gimbal');
 page.once('dialog',d=>d.accept('Case research'));await page.locator('#clipNewPlaylist').click();
 page.once('dialog',d=>d.accept('Case research'));await page.locator('#clipsFeed [data-video-id="dvids-956955"] [data-clip-action="playlist"]').click();
 await page.locator('#clipSearch').fill('');await page.locator('#clipPlaylist').selectOption('Case research');assert.equal(await page.locator('#clipsFeed .clip-card').count(),1);assert(await page.locator('#clipsFeed [data-video-id="dvids-956955"]').isVisible());await page.locator('#clipPlaylist').selectOption('');
 const watchedBefore=await page.evaluate(()=>Object.keys(window.ddVideoGetProgress().watched).length);
 await page.locator('#ddSwipeVideos').focus();await page.keyboard.press('Enter');assert(await page.locator('#immersiveViewer').isVisible());assert.equal(await page.evaluate(()=>document.activeElement.id),'closeImmersive');assert.equal(await page.evaluate(()=>Object.keys(window.ddVideoGetProgress().watched).length),watchedBefore);
 for(let i=0;i<8;i++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>document.getElementById('immersiveViewer').contains(document.activeElement)),'focus escaped modal')}
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'ddSwipeVideos');assert(!(await page.locator('#immersiveViewer').isVisible()));
 await page.locator('#ddSwipeVideos').click();await page.setViewportSize({width:850,height:393});assert(await page.locator('#closeImmersive').isVisible());await page.locator('#closeImmersive').click();
 assert.equal(errors.length,0,errors.join('; '));console.log('PASS video usability '+width+': aliases, date, reset, watch later, no phantom history, focus trap/return, landscape close');await ctx.close();}
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
