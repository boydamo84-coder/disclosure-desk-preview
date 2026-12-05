'use strict';
// Offline regression: simulate async vendor readiness, missing callback and script errors.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('android-beta.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
async function fixture(mode){
 const box={hidden:true},button={disabled:false},message={textContent:'',focus(){}};
 const form={addEventListener(){},reportValidity(){return true}};
 const elements={betaForm:form,applyBtn:button,betaStatus:message,betaChallenge:box};
 const window={};let inserted=null,renderCount=0,options=null;
 const script={remove(){this.removed=true}};
 const timers=new Set();
 const context={window,document:{getElementById:id=>elements[id],createElement:()=>script,head:{append(el){inserted=el;}}},fetch:async()=>Response.json({ok:true,challenge:mode==='off'?null:{siteKey:'fixture-site',action:'android_beta'}}),AbortSignal,AbortController,FormData,Error,setTimeout(fn,ms){const timer={fn,ms};timers.add(timer);return timer},clearTimeout(timer){timers.delete(timer)}};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 vm.runInNewContext(source,context);await tick();
 if(mode==='off'){assert.equal(button.disabled,false);assert.equal(inserted,null);return}
 assert(button.disabled);assert.equal(box.hidden,false);assert(inserted.src.endsWith('render=explicit&onload=ddBetaTurnstileLoaded'));
 assert.equal(typeof window.ddBetaTurnstileLoaded,'function');
 if(mode==='error')inserted.onerror();
 else if(mode==='timeout'){assert.equal(timers.size,1);for(const timer of timers)timer.fn()}
 else {
  window.turnstile={ready(){throw Error('legacy ready called')},render(el,opt){assert.equal(el,box);options=opt;renderCount++;return 'fixture'},reset(){}};
  // A script may finish downloading before the vendor readiness callback.
  await tick();assert.equal(renderCount,0);assert(button.disabled);
  window.ddBetaTurnstileLoaded();
 }
 await tick();
 assert.equal(window.ddBetaTurnstileLoaded,undefined);
 assert.equal(timers.size,0);
 if(mode==='callback'){
  assert.equal(renderCount,1);assert.equal(options.action,'android_beta');assert(button.disabled);
  options.callback('synthetic-proof');assert.equal(button.disabled,false);
  options['expired-callback']();assert(button.disabled);
  options['error-callback']();assert(button.disabled);
 }else{assert(button.disabled);assert(script.removed);assert.match(message.textContent,/temporarily unavailable/)}
}
(async()=>{for(const mode of ['off','callback','error','timeout']){await fixture(mode);console.log('PASS beta Turnstile loader: '+mode)}})().catch(e=>{console.error(e);process.exitCode=1});
