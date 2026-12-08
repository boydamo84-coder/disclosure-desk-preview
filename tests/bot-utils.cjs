const C=require('../assets/uap-flight-core.js');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function target(s){
 const p=s.d+C.X,idx=Math.max(0,Math.floor((p-C.FIRST)/C.SPACING));
 const events=[];
 for(let i=Math.max(0,idx-1);i<=idx+2;i++){
  const g=C.gate(s.seed,i,s.tick+10,s.training,s.rapid);
  if(p<g.at+C.GATE_W+C.RX)events.push({at:g.at-C.RX,end:g.at+C.GATE_W+C.RX,y:g.center});
  const hs=C.hazards(s.seed,i,s.tick+10,s.training,s.rapid);if(hs.length&&p<hs[0].at+60000){
    let safe=hs.length===2?Math.round((hs[0].y+hs[1].y)/2):clamp(hs[0].y+(hs[0].y<g.center?1:-1)*(hs[0].ry+C.RY+65000),100000,620000);
    events.push({at:hs[0].at-60000,end:hs[0].at+60000,y:safe});
  }
 }
 events.sort((a,b)=>a.at-b.at);
 return events[0]?.y??360000
}
function autopilot(seed,training=false,rapid=false){
 const s=C.create(seed,training,rapid);
 while(!s.crashed){const y=target(s);C.step(s,(s.y>y+45000&&s.vy>500)||(s.y>y+95000&&s.vy>=-2000))}
 return s
}
module.exports={autopilot,target};
// A look-ahead test pilot: plan a safe, physically reachable trajectory using
// only legal taps, then run it through the real simulation. No state edits.
function flightConstraints(s,tick,d){
 const p=d+C.X,idx=Math.max(0,Math.floor((p-C.FIRST)/C.SPACING));let low=26000+C.RY,high=C.H-26000-C.RY;const forbidden=[];
 for(let i=Math.max(0,idx-1);i<=idx+1;i++){
   const g=C.gate(s.seed,i,tick,s.training,s.rapid),x=g.at-d;
   if(C.X+C.RX>x&&C.X-C.RX<x+C.GATE_W){low=Math.max(low,g.top+C.RY);high=Math.min(high,g.bottom-C.RY)}
   for(const h of C.hazards(s.seed,i,tick,s.training,s.rapid))if(Math.abs(C.X-(h.at-d))<C.RX+h.rx)forbidden.push([h.y-C.RY-h.ry,h.y+C.RY+h.ry]);
 }
 return {low,high,forbidden,goal:target({...s,tick,d})};
}
function plan(s,horizon=72,commit=18){
 let beam=[{y:s.y,vy:s.vy,last:s.lastBoost,cost:0,mask:0}],d=s.d;
 for(let j=1;j<=horizon;j++){
  const t=s.tick+j;d+=C.speed(t,s.training,s.rapid);const {low,high,forbidden,goal}=flightConstraints(s,t,d);let next=[];
  for(const b of beam)for(let tap=0;tap<=1;tap++){
   if(tap&&t-b.last<5)continue;
   const vy=Math.min(16000,(tap?-10500:b.vy)+530),y=b.y+vy;
   if(y<low||y>high||forbidden.some(([a,z])=>y>a&&y<z))continue;
   const margin=Math.min(y-low,high-y,...forbidden.map(([a,z])=>Math.min(Math.abs(y-a),Math.abs(y-z))));
   const cost=b.cost+Math.abs(y-goal)/10000+Math.abs(vy)/16000+(margin<20000?(20000-margin)/2500:0);
   next.push({y,vy,last:tap?t:b.last,cost,mask:b.mask|(tap&&j<=commit?1<<(j-1):0)});
  }
  if(!next.length)return null;
  next.sort((a,b)=>a.cost-b.cost);const keep=[],seen=new Set();
  for(const n of next){const key=Math.round(n.y/7000)+','+Math.round(n.vy/1000)+','+Math.min(5,t-n.last);if(seen.has(key))continue;seen.add(key);keep.push(n);if(keep.length>=92)break}
  beam=keep;
 }
 return beam[0].mask
}
function skilledPilot(seed,training=false,goal=60,rapid=false){
 const s=C.create(seed,training,rapid);
 while(!s.crashed&&s.gates<goal){const mask=plan(s);if(mask===null){const y=target(s);C.step(s,s.y>y+45000&&s.vy>500);continue}for(let i=0;i<18&&!s.crashed;i++)C.step(s,!!(mask&(1<<i)))}
 while(!s.crashed)C.step(s);return s
}
module.exports.skilledPilot=skilledPilot;
