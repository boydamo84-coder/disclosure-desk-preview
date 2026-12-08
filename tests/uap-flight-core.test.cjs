'use strict';
const assert=require('node:assert/strict'),C=require('../assets/uap-flight-core'),{autopilot,skilledPilot}=require('./bot-utils.cjs');
const seeds=[1,123,982191,999999,76543,12555,9901,3333,56,32543];
const runs=[];
for(const seed of seeds){
 const novice=autopilot(seed),s=skilledPilot(seed,false,60);
 for(const r of [novice,s]){assert.deepEqual(C.replay(seed,r.taps,r.tick),r);assert.equal(C.replay(seed,r.taps,r.tick-1),null);assert.equal(C.replay(seed,[1,2],20),null)}
 assert.ok(novice.gates>=10);assert.ok(s.gates>=12);
 runs.push({seed,tick:s.tick,taps:s.taps,distance:C.distance(s),gates:s.gates});
 console.log('PASS bot',seed,'heuristic',novice.gates,C.distance(novice),'skilled',s.gates,C.distance(s),'reason',s.reason);
}
assert.ok(runs.filter(r=>r.gates>=48).length>=3,'multiple skilled pilots reach orbit');
const extended=skilledPilot(56,false,120);assert.ok(extended.gates>=75);runs.push({seed:56,tick:extended.tick,taps:extended.taps,distance:C.distance(extended),gates:extended.gates});assert.deepEqual(C.replay(56,extended.taps,extended.tick),extended);
const training=skilledPilot(982191,true,60);assert.ok(training.gates>=48);assert.deepEqual(C.replay(training.seed,training.taps,training.tick,true),training);
assert.deepEqual(C.MILESTONES,[0,12,28,48]);assert.equal(C.sector({gates:11}),0);assert.equal(C.sector({gates:12}),1);assert.equal(C.sector({gates:28}),2);assert.equal(C.sector({gates:48}),3);
assert.equal(C.speed(1),5600);assert.equal(C.speed(C.MAX_TICKS),11800);assert.equal(C.hazards(123,11,1).length,0);assert.equal(C.hazards(123,12,1)[0].kind,'drone');assert.equal(C.hazards(123,28,1)[0].kind,'mine');assert.equal(C.hazards(123,48,1)[0].kind,'asteroid');assert.equal(C.hazards(123,48,1).length,2);
for(let i=0;i<480;i++){const g=C.gate(123,i,i*31);assert.ok(g.top>=45000&&g.bottom<=C.H-45000);for(const h of C.hazards(123,i,i*31)){assert.ok(h.at-h.rx>g.at+C.GATE_W);assert.ok(h.at+h.rx<C.gate(123,i+1,i*31).at);}}
const control=C.create(1);C.step(control,true);for(let i=0;i<3;i++)C.step(control,true);assert.equal(control.taps.length,1);C.step(control);C.step(control,true);assert.deepEqual(control.taps,[1,6]);
let distance=0;for(let i=1;i<=C.MAX_TICKS;i++)distance+=C.speed(i);assert.equal(Math.floor(distance/1000),202806);
console.log('PASS mission cap, training, replay validation, hazard spacing, three milestone thresholds and speed ramp');
if(process.env.WRITE_ARCADE_REPLAYS)require('fs').writeFileSync(process.env.WRITE_ARCADE_REPLAYS,JSON.stringify(runs));
const rapidRuns=[];
for(const seed of seeds){
 const n=autopilot(seed,false,true),s=skilledPilot(seed,false,90,true);
 assert.ok(n.gates>=10);assert.ok(s.gates>=12);
 for(const r of [n,s]){
  assert.deepEqual(C.replay(seed,r.taps,r.tick,false,true),r);
  assert.equal(C.replay(seed,r.taps,r.tick-1,false,true),null);
  rapidRuns.push({seed,tick:r.tick,taps:r.taps,distance:C.distance(r),gates:r.gates,rapid:true});
 }
 console.log('PASS Rapid',seed,'heuristic',n.gates,C.distance(n),'skilled',s.gates,C.distance(s),'reason',s.reason);
}
assert.ok(rapidRuns.filter(r=>r.gates>=48).length>=5,'multiple pilots can reach orbit at rapid speed');
const rapidTraining=skilledPilot(982191,true,60,true);assert.ok(rapidTraining.gates>=28);assert.deepEqual(C.replay(rapidTraining.seed,rapidTraining.taps,rapidTraining.tick,true,true),rapidTraining);
assert.equal(C.speed(1,false,true),8000);assert.equal(C.speed(C.MAX_TICKS,false,true),15000);
assert.equal(C.gate(123,20,150,false,true).gap-C.gate(123,20,150,false,false).gap,32000);
let rapidDistance=0;for(let i=1;i<=C.MAX_TICKS;i++)rapidDistance+=C.speed(i,false,true);
console.log('Rapid theoretical maximum metres',Math.floor(rapidDistance/1000));
if(process.env.WRITE_ARCADE_REPLAYS)require('fs').writeFileSync(process.env.WRITE_ARCADE_REPLAYS,JSON.stringify([...runs.map(r=>({...r,rapid:false})),...rapidRuns]));
