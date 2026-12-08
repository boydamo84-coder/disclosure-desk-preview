'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve('.release-staging/public-site'),home=fs.readFileSync(path.join(root,'index.html'),'utf8');
const styles=[...home.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>|<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)].map(m=>m[0]).filter(t=>t.startsWith('<style')||!t.includes('https://')).join('\n');
const nav=home.match(/<nav class="nav" id="ddHomeDock"[\s\S]*?<\/nav>/)[0].replace('</div></nav>','<button class="tab" data-tab="discussionsPage">Discussions</button><button class="tab" data-tab="chatPage">Chat</button></div></nav>');
const fixture='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">'+styles+'</head><body><main>Home navigation fixture, actual production styles and nodes</main>'+nav+'<script src="/assets/site-dock.js"></script></body></html>';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/qa-home.html'){res.setHeader('Content-Type','text/html');res.end(fixture);return}
let f=path.join(root,decodeURIComponent(url.pathname));if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');else if(!path.extname(f))f+='.html';
if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return}res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const base='http://127.0.0.1:'+server.address().port;fs.mkdirSync('dock-fit-screenshots',{recursive:true});
try{
const order=['homePage','discover','archivePage','clips','discussionsPage','researchStudio'];
for(const width of [320,360,375,390,412,430,768,1280]){
 const ctx=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:1,hasTouch:width<800});await ctx.addInitScript(order=>localStorage.setItem('dd-web-dock-order-v1',JSON.stringify(order)),order);
 await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 const page=await ctx.newPage();let heights=[];
 for(const route of ['/qa-home.html','/who-is-who.html']){
  await page.goto(base+route,{waitUntil:'domcontentloaded'});await page.locator('.dd-site-dock .nav-inner > [data-tab="discussionsPage"]').waitFor({state:'visible'});
  const result=await page.evaluate(()=>{
   const nav=document.querySelector('.dd-site-dock'),rail=nav.querySelector('.nav-inner'),tabs=[...rail.querySelectorAll(':scope > .tab')];
   return {height:nav.getBoundingClientRect().height,ids:tabs.map(t=>t.dataset.tab||'more'),width:rail.getBoundingClientRect().width,tabs:tabs.map(t=>{
    const b=t.getBoundingClientRect(),nodes=[...t.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim());const rects=nodes.flatMap(n=>{const r=document.createRange();r.selectNodeContents(n);return [...r.getClientRects()].map(q=>({x:q.x,right:q.right,y:q.y,height:q.height}))});
    return {id:t.dataset.tab||'more',width:b.width,height:b.height,label:rects,inside:rects.every(q=>q.x>=b.x-1&&q.right<=b.right+1),font:getComputedStyle(t).fontSize};
   })};
  });console.log('Layout',width,route,JSON.stringify(result));assert.deepEqual(result.ids,[...order,'more']);assert.equal(result.tabs.length,7);
  for(const tab of result.tabs){assert.ok(tab.height>=44,JSON.stringify(tab));assert.ok(tab.width>=42.5,JSON.stringify(tab));assert.ok(tab.inside,JSON.stringify(tab));assert.equal(tab.label.length,1,JSON.stringify(tab))}
  heights.push(result.height);
  if(width===390||width===320)await page.locator('.dd-site-dock').screenshot({path:'dock-fit-screenshots/'+(route.includes('qa-home')?'home':'who')+'-'+width+'.png'});
  await page.locator('.dd-dock-more').click();assert.equal(await page.locator('#ddDockMore').isVisible(),true);assert.equal(await page.locator('#ddDockMore a[href="/uap-escape-earth"]').isVisible(),true);await page.locator('[data-dd-dock-close]').click();assert.equal(await page.locator('#ddDockMore').isVisible(),false);
 }
 assert.ok(Math.abs(heights[0]-heights[1])<=1,'dock heights differ: '+heights);console.log('PASS',width+'px','Home/Who’s Who same height',heights,'7 targets; labels fit, preferences and More preserved');await ctx.close();
}
}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
