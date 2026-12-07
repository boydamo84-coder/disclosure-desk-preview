'use strict';
// Real Chromium, synthetic provider responses: no real video downloads or account writes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.resolve('.release-staging/public-site');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const syntheticMp4=Buffer.from('AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAOQbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAArt0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAACAAAAAgAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAQAAABAAAAAAIzbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAQABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAAB3m1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAZ5zdGJsAAAAvnN0c2QAAAAAAAAAAQAAAK5hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAACAAIABIAAAASAAAAAAAAAABFUxhdmM2MS4xOS4xMDEgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANGF2Y0MBZAAK/+EAF2dkAAqs2UlsBEAAAAMAQAAABAPEiWWAAQAGaOvjyyLA/fj4AAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAABk4AAAAAAAAABhzdHRzAAAAAAAAAAEAAAAIAAAIAAAAABRzdHNzAAAAAAAAAAEAAAABAAAASGN0dHMAAAAAAAAABwAAAAEAABAAAAAAAQAAKAAAAAABAAAQAAAAAAEAAAAAAAAAAQAACAAAAAABAAAgAAAAAAIAAAgAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAAIAAAAAQAAADRzdHN6AAAAAAAAAAAAAAAIAAACyQAAAA0AAAAMAAAADAAAAAwAAAATAAAADgAAAAwAAAAUc3RjbwAAAAAAAAABAAADwAAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjEuNy4xMDMAAAAIZnJlZQAAAy9tZGF0AAACrQYF//+p3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NCByMzEwOCAzMWUxOWY5IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlsZWZ0IDIwMDMtMjAyMyAtIGh0dHA6Ly93d3cudmlkZW9sYW4ub3JnL3gyNjQuaHRtbCAtIG9wdGlvbnM6IGNhYmFjPTEgcmVmPTMgZGVibG9jaz0xOjA6MCBhbmFseXNlPTB4MzoweDExMyBtZT1oZXggc3VibWU9NyBwc3k9MSBwc3lfcmQ9MS4wMDowLjAwIG1peGVkX3JlZj0xIG1lX3JhbmdlPTE2IGNocm9tYV9tZT0xIHRyZWxsaXM9MSA4eDhkY3Q9MSBjcW09MCBkZWFkem9uZT0yMSwxMSBmYXN0X3Bza2lwPTEgY2hyb21hX3FwX29mZnNldD0tMiB0aHJlYWRzPTEgbG9va2FoZWFkX3RocmVhZHM9MSBzbGljZWRfdGhyZWFkcz0wIG5yPTAgZGVjaW1hdGU9MSBpbnRlcmxhY2VkPTAgYmx1cmF5X2NvbXBhdD0wIGNvbnN0cmFpbmVkX2ludHJhPTAgYmZyYW1lcz0zIGJfcHlyYW1pZD0yIGJfYWRhcHQ9MSBiX2JpYXM9MCBkaXJlY3Q9MSB3ZWlnaHRiPTEgb3Blbl9nb3A9MCB3ZWlnaHRwPTIga2V5aW50PTI1MCBrZXlpbnRfbWluPTggc2NlbmVjdXQ9NDAgaW50cmFfcmVmcmVzaD0wIHJjX2xvb2thaGVhZD00MCByYz1jcmYgbWJ0cmVlPTEgY3JmPTIzLjAgcWNvbXA9MC42MCBxcG1pbj0wIHFwbWF4PTY5IHFwc3RlcD00IGlwX3JhdGlvPTEuNDAgYXE9MToxLjAwAIAAAAAUZYiEABH//veIHzLLb5xq12qmFN8AAAAJQZokbEEP/quAAAAACEGeQniH/0RBAAAACAGeYXRDv0bAAAAACAGeY2pDv0bBAAAAD0GaZ0moQWiZTAh3//6rgQAAAApBnoVFESw7/0bBAAAACAGepmpDv0bB','base64');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},serviceWorkers:'block'});
  let providerRequests=[];
  await context.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='d34w7g4gy10iej.cloudfront.net'){
    providerRequests.push(u.href);
    return route.fulfill({status:200,contentType:'video/mp4',body:syntheticMp4,headers:{'accept-ranges':'bytes'}});
   }
   if(['www.dvidshub.net','www.youtube-nocookie.com'].includes(u.hostname)){
    providerRequests.push(u.href);
    return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Mock provider player</title><button>Play</button>'});
   }
   if(u.hostname!=='localhost'||route.request().method()!=='GET')return route.abort();
   const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
   if(!f.startsWith(root+'/')||!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:'Not packaged'});
   return route.fulfill({body:fs.readFileSync(f),contentType:mime[path.extname(f)]||'application/octet-stream'});
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto('http://localhost/?dd_tab=clips',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelectorAll('#clipsFeed .clip-card').length>=12);
  const all=page.locator('#clipsFeed .dd-video-card-player').filter({has:page.locator('iframe,video')});
  assert.equal(await page.locator('#clipsFeed .dd-clip-load').count(),0,'No load prompt by default');
  await all.first().scrollIntoViewIfNeeded();
  console.log('Checking on-screen catalogue preview');
  await all.first().locator('iframe[src^="https:"],video[src^="https:"]').waitFor({state:'attached'});
  assert(await page.locator('#clipsFeed [data-src]').count()>0,'Far-offscreen players remain unmounted');
  assert.equal(await page.locator('#clipsFeed iframe[src*="autoplay=1"],#clipsFeed video[autoplay]').count(),0,'No forced catalogue playback');
  await page.locator('#clipSearch').fill('Go Fast');
  const card=page.locator('#clipsFeed [data-video-id="dvids-956683"]');
  await card.waitFor();
  await page.locator('#ddSwipeVideos').click();
  const viewer=page.locator('#immersiveViewer'),feed=page.locator('#immersiveFeed');
  const active=feed.locator('.immersive-item:not([inert])');
  await active.locator('iframe[src*="/video/embed/956683"]').waitFor();
  assert.equal(await page.locator('#immersiveAutoplay').isChecked(),false);
  assert.equal(await feed.locator('iframe,video').count(),1,'One active player only');
  assert(!String(await active.locator('iframe').getAttribute('allow')).includes('autoplay'),'No delegated autoplay unless selected');
  console.log('Checking DVIDS native autoplay');
  await page.locator('#immersiveAutoplay').check();
  const native=active.locator('video');
  await native.waitFor({state:'attached'});
  await page.waitForFunction(()=>{const v=document.querySelector('#immersiveFeed .immersive-item:not([inert]) video');return v&&v.readyState>=2&&!v.paused&&v.muted&&v.loop&&v.playsInline},{},{timeout:12000});
  const expected=JSON.parse(fs.readFileSync(path.join(root,'data/dvids-playback-sources.json'),'utf8')).sources['956683'];
  assert.equal(await native.getAttribute('src'),expected,'Verified publisher MP4 URL selected');
  assert.equal(await feed.locator('iframe,video').count(),1);
  await native.evaluate(v=>v.dispatchEvent(new Event('error')));
  await active.locator('iframe[src*="/video/embed/956683"]').waitFor();
  assert.match(await active.textContent(),/manual playback/,'Original player fallback on media error');
  await page.locator('#immersiveAutoplay').uncheck();
  await page.locator('#closeImmersive').click();
  console.log('Checking persistent video privacy preference');
  await page.locator('#ddExternalVideoSummary').click();
  await page.locator('#ddExternalVideoPreference').click();
  await card.locator('.dd-clip-load').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('dd-video-external-previews-v1')),'deny');
  assert.equal(await page.locator('#clipsFeed iframe[src^="https:"],#clipsFeed video[src^="https:"]').count(),0,'Opt-out removes players');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#clipSearch').fill('Go Fast');
  await card.locator('.dd-clip-load').waitFor();
  assert.equal(await page.locator('#clipsFeed iframe[src^="https:"],#clipsFeed video[src^="https:"]').count(),0,'Opt-out persists');
  await card.locator('.dd-clip-load').click();
  await card.locator('iframe[src*="/video/embed/956683"]').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('dd-video-external-previews-v1')),'deny','Manual load does not enable previews');
  await page.locator('#ddSwipeVideos').click();
  await active.locator('.dd-clip-load').waitFor();
  assert.equal(await feed.locator('iframe,video').count(),0);
  await active.locator('.dd-clip-load').click();
  await active.locator('iframe[src*="/video/embed/956683"]').waitFor();
  await page.locator('#closeImmersive').click();
  await page.locator('#ddExternalVideoSummary').click();
  await page.locator('#ddExternalVideoPreference').click();
  assert.equal(await page.evaluate(()=>localStorage.getItem('dd-video-external-previews-v1')),'allow');
  await page.locator('#clipSearch').fill('The Pentagon Spent $22 Million on Skinwalker Ranch');
  await page.locator('#clipsFeed [data-video-id="yt-X1F6L1by_9o"]').waitFor();
  await page.locator('#ddSwipeVideos').click();
  const youtube=active.locator('iframe[src*="youtube-nocookie.com/embed/X1F6L1by_9o"]');
  await youtube.waitFor();
  assert(!String(await youtube.getAttribute('src')).includes('autoplay=1'));
  await page.locator('#immersiveAutoplay').check();
  await active.locator('iframe[src*="autoplay=1"][src*="mute=1"][src*="loop=1"]').waitFor();
  assert.match(await youtube.getAttribute('allow'),/autoplay/,'YouTube existing opt-in unchanged');
  assert.deepEqual(errors,[]);
  assert(providerRequests.some(u=>u===expected),'Native stream requested');
  console.log('PASS: viewport previews, no catalogue autoplay, DVIDS native muted looping playback, official fallback, persistent opt-out, manually load, YouTube autoplay');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
