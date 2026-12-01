'use strict';
// Local production bundle only: all advertised canonicals, no live accounts or external providers.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright-core');
const ROOT='http://127.0.0.1:4173';
const paths=[...fs.readFileSync('.release-staging/public-site/sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});const failed=[];try{
 for(const width of [320,393,1280]){
  const context=await browser.newContext({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:'block'});
  await context.route('**/*',r=>new URL(r.request().url()).origin===ROOT?r.continue():r.abort());
  await context.addInitScript(()=>localStorage.setItem('dd-welcome-tour-choice-v2','dismissed'));
  let next=0;
  await Promise.all(Array.from({length:6},async()=>{const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));while(next<paths.length){const p=paths[next++];errors=[];try{
   const res=await page.goto(ROOT+p,{waitUntil:'domcontentloaded',timeout:20000});
   await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
   const result=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:innerWidth,canonical:document.querySelector('link[rel=canonical]')?.getAttribute('href')}));
   if(res.status()!==200||result.scroll>width+1||result.viewport>width+1||new URL(result.canonical).pathname!==p||errors.length)failed.push({p,width,status:res.status(),result,errors});
  }catch(e){failed.push({p,width,error:e.message})}}await page.close()}));
  await context.close();console.log('Checked '+paths.length+' canonical pages at '+width+'px');
 }
 console.log(JSON.stringify(failed,null,2));assert.equal(failed.length,0,'Canonical geometry/status/errors failed');console.log('PASS '+paths.length*3+' canonical page/viewport checks');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
