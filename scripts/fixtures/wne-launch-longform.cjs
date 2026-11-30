'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const REPO=path.resolve(__dirname,'../..'),ROOT=REPO,STAGE=REPO+'/.release-staging/public-site';
const {chromium}=require('playwright-core');
const base='http://127.0.0.1:4173';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.pdf':'application/pdf','.woff2':'font/woff2'};
async function open({title='Word processing QA',width=1280,height=850,html='<p></p>',cases=[],sections=null}={}){
 const DOC=crypto.randomUUID(),USER=crypto.randomUUID(),BOARD=crypto.randomUUID();
 const viewport={width,height},metrics={errors:[],blockedAttempts:[],publishAttempts:0,spellingRequests:0};
 const chapters=sections||[{id:'qa-1',title:'Section 1',html}];
 const doc={version:2,bookTitle:title,wne_structure:'sections',active:chapters[0].id,chapters,font:'Georgia',size:12};
 const board={id:BOARD,name:'QA evidence comparison',content:{comparisons:[{title:'Evidence comparison',cases}]},updated_at:'2026-11-30T01:00:00Z'};
 let ctx;
 const fakeSupabase=`(()=>{const user={id:${JSON.stringify(USER)},is_anonymous:false},session={user,access_token:'fixture-only'},row={id:${JSON.stringify(DOC)},title:${JSON.stringify(doc.bookTitle)},content:${JSON.stringify(doc)},revision:1,updated_at:'2026-11-30T01:00:00Z'},board=${JSON.stringify(board)};
 const persisted=localStorage.getItem('qa-long-manuscript:'+row.id);if(persisted)Object.assign(row,JSON.parse(persisted));
 window.__trialState={row,saves:0,boardReads:0};
 window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user},error:null}),getSession:async()=>({data:{session},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:(name)=>({select(){return this},eq(){return this},order(){return this},limit:async()=>({data:name==='investigation_boards'?[board]:name==='research_documents'?[row]:[],error:null}),single:async()=>{if(name==='investigation_boards'){window.__trialState.boardReads++;return {data:structuredClone(board),error:null}}return {data:structuredClone(row),error:null}},maybeSingle:async()=>({data:null,error:null})}),rpc:async(name,args)=>{if(name==='research_save_document'){if(args.p_id!==row.id||args.p_expected_revision!==row.revision)throw Error('Fixture revision mismatch');row.content=structuredClone(args.p_content);row.title=args.p_title;row.revision++;localStorage.setItem('qa-long-manuscript:'+row.id,JSON.stringify(row));window.__trialState.saves++;return {data:[{saved_revision:row.revision}],error:null}}return {data:[],error:null}}})};})();`;
 const browser=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  ctx=await browser.newContext({viewport,hasTouch:viewport.width===393,isMobile:viewport.width===393,serviceWorkers:'block',acceptDownloads:true});
  // Observe the actual generated print HTML, without replacing exporter or window.open behavior.
  await ctx.addInitScript(()=>{const create=URL.createObjectURL.bind(URL);URL.createObjectURL=function(blob){if(blob?.type==='text/html')blob.text().then(v=>window.__trialPrintHtml=v);return create(blob)};});
  await ctx.route('**/*',r=>{
   const req=r.request(),u=new URL(req.url());
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/@supabase/'))return r.fulfill({contentType:'application/javascript',body:fakeSupabase});
   if(u.pathname==='/functions/v1/wne-live-spelling'&&req.method()==='POST'){
    const body=req.postDataJSON(),matches=[];
    for(const [word,replacement,category,message] of [['teh','the','Spelling','Possible spelling error'],['recieve','receive','Spelling','Possible spelling error'],['mispelled','misspelled','Spelling','Possible spelling error'],['alot','a lot','Spelling','Possible spelling error'],['We was','We were','Grammar','Subject and verb agreement'],['They is','They are','Grammar','Subject and verb agreement'],['very very','very','Style','Repeated word']]){
     let at=body.text.indexOf(word);while(at>=0){matches.push({start:at,end:at+word.length,word,category,message,suggestions:[replacement]});at=body.text.indexOf(word,at+word.length)}
    }metrics.spellingRequests=(metrics.spellingRequests||0)+1;return r.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,matches:matches.sort((a,b)=>a.start-b.start)})});
   }
   if(req.method()!=='GET'){if(u.pathname.includes('dd_cr2_submissions'))metrics.publishAttempts++;metrics.blockedAttempts.push(req.method()+' '+u.hostname+u.pathname);return r.abort();}
   if(u.origin!==base)return r.abort();
   if(u.pathname==='/assets/community-test-config.js')return r.fulfill({contentType:'application/javascript',body:`window.DD_COMMUNITY_TEST_CONFIG={url:location.origin,publishableKey:'fixture-only',environment:'test'};window.DD_COMMUNITY_FEATURES={researchPublishing:true,researchArticlePublishing:true,profileAvatars:false};`});
   const f=path.resolve(STAGE,'.'+u.pathname);
   if(!f.startsWith(STAGE+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404,body:''});
   return r.fulfill({path:f,contentType:types[path.extname(f)]||'application/octet-stream'});
  });
  const page=await ctx.newPage();page.setDefaultTimeout(7000);page.on('dialog',async d=>{metrics.errors.push('Dialog: '+d.message());await d.dismiss()});page.on('pageerror',e=>metrics.errors.push(e.message));
  await page.goto(base+'/research/research-workspace.html?id='+DOC,{waitUntil:'domcontentloaded',timeout:30000});
  const f=page.frameLocator('#writer'),editor=f.locator('#editor');
  await editor.waitFor({state:'visible',timeout:20000});
  const child=await page.locator('#writer').elementHandle().then(h=>h.contentFrame());
  await child.waitForFunction(()=>document.querySelector('#editor')?.isContentEditable&&document.querySelector('#status')?.textContent.includes('Saved to cloud'),{timeout:20000});
  const save=async()=>assert.equal(await child.evaluate(()=>window.wneSaveBeforeNavigation('QA trial')),true);
  const write=async text=>{await editor.evaluate((el,text)=>{el.focus();const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);document.execCommand('insertText',false,text);el.dispatchEvent(new Event('input',{bubbles:true}));},text);};
  const selectText=async text=>editor.evaluate((el,text)=>{el.focus();const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const node=walker.currentNode,index=node.textContent.indexOf(text);if(index>=0){const r=document.createRange();r.setStart(node,index);r.setEnd(node,index+text.length);const s=getSelection();s.removeAllRanges();s.addRange(r);return true}}return false},text);
  return {browser,ctx,page,f,editor,child,save,write,selectText,metrics,DOC,USER,BOARD,base,close:()=>browser.close()};
 }catch(e){await browser.close();throw e}
}
module.exports={open,ROOT,REPO,STAGE,base};
