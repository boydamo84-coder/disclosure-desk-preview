/* UAP: Escape Earth — original deterministic arcade flight. No DOM or network. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UAPFlight=api})(globalThis,function(){
'use strict';
const VERSION=1,H=720000,W=480000,X=110000,RX=21000,RY=12000,FIRST=720000,SPACING=315000,GATE_W=66000,MAX_TICKS=18000,FPS=30;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function gate(seed,index,tick,training=false){
 const gap=training?Math.max(230000,308000-index*1400):Math.max(164000,270000-index*3200);
 const r=(seed*78901+index*15485863+index*index*7919)%1000003;
 const phase=(tick+index*23)%120, drift=index>=8?(phase<=60?phase:120-phase)*700-21000:0;
 const center=clamp(360000+((r%241)-120)*1000+drift, gap/2+39000,H-gap/2-39000);
 return {index,at:FIRST+index*SPACING,gap,center,top:center-gap/2,bottom:center+gap/2};
}
function create(seed,training=false){return {seed:clamp(Math.trunc(seed)||1,1,999999),training:!!training,tick:0,y:360000,vy:0,d:0,gates:0,lastBoost:-99,taps:[],crashed:false,reason:'',near:0,boost:false};}
function step(s,tap=false){
 if(s.crashed)return s;s.tick++;s.boost=false;
 if(tap&&s.tick-s.lastBoost>=5){s.vy=-10500;s.lastBoost=s.tick;s.taps.push(s.tick);s.boost=true}
 s.vy=Math.min(16000,s.vy+530);s.y+=s.vy;
 s.d+=(s.training?3300:3800)+Math.min(s.training?2200:4200,Math.floor(s.tick/120)*(s.training?110:180));
 if(s.y-RY<26000||s.y+RY>H-26000){s.crashed=true;s.reason='boundary';return s}
 const index=Math.max(0,Math.floor((s.d+X-FIRST)/SPACING));
 for(let i=Math.max(0,index-1);i<=index+1;i++){
  const g=gate(s.seed,i,s.tick,s.training),x=g.at-s.d;
  if(X+RX>x&&X-RX<x+GATE_W&&(s.y-RY<g.top||s.y+RY>g.bottom)){s.crashed=true;s.reason='obstacle';return s}
 }
 while(FIRST+s.gates*SPACING+GATE_W<s.d+X-RX){const g=gate(s.seed,s.gates,s.tick,s.training);if(Math.min(s.y-RY-g.top,g.bottom-s.y-RY)<26000)s.near++;s.gates++}
 if(s.tick>=MAX_TICKS){s.crashed=true;s.reason='mission complete'}return s
}
function replay(seed,taps,endTick,training=false){
 if(!Number.isInteger(seed)||seed<1||seed>999999||!Array.isArray(taps)||!Number.isInteger(endTick)||endTick<1||endTick>MAX_TICKS||taps.length>3600)return null;
 let last=-99;for(const t of taps){if(!Number.isInteger(t)||t<1||t>endTick||t-last<5)return null;last=t}
 const s=create(seed,training);let i=0;while(s.tick<endTick&&!s.crashed){const tap=taps[i]===s.tick+1;if(tap)i++;step(s,tap)}
 return s.crashed&&s.tick===endTick&&i===taps.length?s:null;
}
const sector=s=>Math.min(3,Math.floor(s.gates/5)),distance=s=>Math.floor(s.d/1000);
return {VERSION,H,W,X,RX,RY,FIRST,SPACING,GATE_W,MAX_TICKS,FPS,gate,create,step,replay,sector,distance};
});
