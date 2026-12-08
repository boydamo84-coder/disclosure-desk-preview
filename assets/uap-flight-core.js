/* Escape Earth: Flight Course 02. Deterministic integer-only physics and hazards. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UAPFlight=api})(globalThis,function(){
'use strict';
const VERSION=3,H=720000,W=480000,X=110000,RX=21000,RY=12000,FIRST=650000,SPACING=420000,GATE_W=62000,MAX_TICKS=18000,FPS=30;
const MILESTONES=[0,12,28,48];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sectorOf=index=>index>=48?3:index>=28?2:index>=12?1:0;
function speed(tick,training=false,rapid=false){if(rapid)return (training?6400:8000)+Math.min(training?3400:7000,Math.floor(tick/120)*(training?170:280));return (training?4450:5600)+Math.min(training?3500:6200,Math.floor(tick/120)*(training?150:250))}
function gate(seed,index,tick,training=false,rapid=false){
 const gap=(training?Math.max(229000,320000-index*1450):Math.max(156000,288000-index*2300))+(rapid?32000:0);
 const r=(seed*78901+index*15485863+index*index*7919)%1000003;
 const phase=(tick+index*23)%132,drift=index>=12?(phase<=66?phase:132-phase)*680-22440:0;
 const center=clamp(360000+((r%241)-120)*1000+drift,gap/2+45000,H-gap/2-45000);
 return {index,at:FIRST+index*SPACING,gap,center,top:center-gap/2,bottom:center+gap/2};
}
// Hazards occupy the open stretch between consecutive scanner gates, not their gaps.
function hazards(seed,index,tick,training=false,rapid=false){
 const sector=sectorOf(index);if(sector===0||sector===1&&index%2!==0||training&&index%2!==0)return [];
 const r=(seed*41719+index*13007+index*index*9817)%1000003;
 const g=gate(seed,index,tick,training,rapid),next=gate(seed,index+1,tick,training,rapid);
 const mid=Math.floor((g.center+next.center)/2);
 const sign=r%2===0?1:-1,phase=(tick+index*17)%144;
 const drift=(phase<=72?phase:144-phase)*(sector===1?440:sector===2?740:570)-(sector===1?15840:sector===2?26640:20520);
 const offset=(training?105000:90000)+(r%31)*1000;
 const kind=sector===1?'drone':sector===2?'mine':'asteroid';
 const rx=training?18000:sector===1?25000:sector===2?21000:29000;
 const ry=training?14000:sector===1?16000:sector===2?21000:24000;
 const at=g.at+218000,y=clamp(mid+sign*offset+drift,75000,H-75000);
 const out=[{kind,at,y,rx,ry,index,variant:r%4}];
 if(sector===3&&!training&&index%4===0)out.push({kind:'asteroid',at,y:clamp(mid-sign*128000-drift,72000,H-72000),rx:23000,ry:19000,index,variant:(r+2)%4});
 return out;
}
function create(seed,training=false,rapid=false){return {seed:clamp(Math.trunc(seed)||1,1,999999),training:!!training,rapid:!!rapid,tick:0,y:360000,vy:0,d:0,gates:0,lastBoost:-99,taps:[],crashed:false,reason:'',near:0,boost:false};}
function step(s,tap=false){
 if(s.crashed)return s;s.tick++;s.boost=false;
 if(tap&&s.tick-s.lastBoost>=5){s.vy=-10500;s.lastBoost=s.tick;s.taps.push(s.tick);s.boost=true}
 s.vy=Math.min(16000,s.vy+530);s.y+=s.vy;s.d+=speed(s.tick,s.training,s.rapid);
 if(s.y-RY<26000||s.y+RY>H-26000){s.crashed=true;s.reason='boundary';return s}
 const index=Math.max(0,Math.floor((s.d+X-FIRST)/SPACING));
 for(let i=Math.max(0,index-1);i<=index+1;i++){
  const g=gate(s.seed,i,s.tick,s.training,s.rapid),x=g.at-s.d;
  if(X+RX>x&&X-RX<x+GATE_W&&(s.y-RY<g.top||s.y+RY>g.bottom)){s.crashed=true;s.reason='obstacle';return s}
  for(const h of hazards(s.seed,i,s.tick,s.training,s.rapid))if(Math.abs(X-(h.at-s.d))<RX+h.rx&&Math.abs(s.y-h.y)<RY+h.ry){s.crashed=true;s.reason=h.kind;return s}
 }
 while(FIRST+s.gates*SPACING+GATE_W<s.d+X-RX){const g=gate(s.seed,s.gates,s.tick,s.training,s.rapid);if(Math.min(s.y-RY-g.top,g.bottom-s.y-RY)<26000)s.near++;s.gates++}
 if(s.tick>=MAX_TICKS){s.crashed=true;s.reason='mission complete'}return s
}
function replay(seed,taps,endTick,training=false,rapid=false){
 if(!Number.isInteger(seed)||seed<1||seed>999999||!Array.isArray(taps)||!Number.isInteger(endTick)||endTick<1||endTick>MAX_TICKS||taps.length>3600)return null;
 let last=-99;for(const t of taps){if(!Number.isInteger(t)||t<1||t>endTick||t-last<5)return null;last=t}
 const s=create(seed,training,rapid);let i=0;while(s.tick<endTick&&!s.crashed){const tap=taps[i]===s.tick+1;if(tap)i++;step(s,tap)}
 return s.crashed&&s.tick===endTick&&i===taps.length?s:null;
}
const sector=s=>sectorOf(s.gates),distance=s=>Math.floor(s.d/1000);
return {VERSION,H,W,X,RX,RY,FIRST,SPACING,GATE_W,MAX_TICKS,FPS,MILESTONES,gate,hazards,speed,create,step,replay,sector,distance};
});
