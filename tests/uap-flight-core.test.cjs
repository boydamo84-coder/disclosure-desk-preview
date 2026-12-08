'use strict';
const assert=require('node:assert/strict');
const C=require('../assets/uap-flight-core.js');
const seeds=[1,123,982191,999999,76543,12555,9901,3333,56,32543];
for(const seed of seeds){
 const s=C.create(seed);while(!s.crashed){const g=C.gate(seed,s.gates,s.tick+15);C.step(s,s.y>g.center+44000&&s.vy>500)}
 const r=C.replay(seed,s.taps,s.tick);assert.deepEqual(r,s);assert.ok(s.gates>=10);assert.ok(C.distance(s)>4000);
 assert.equal(C.replay(seed,s.taps,s.tick-1),null);assert.equal(C.replay(seed,[1,2],20),null);
 console.log('Bot',seed,'gates',s.gates,'distance',C.distance(s),'sector',C.sector(s)+1);
}
const idle=C.create(1);while(!idle.crashed)C.step(idle);assert.equal(idle.reason,'boundary');
assert.equal(C.replay(1,[],idle.tick).d,idle.d);assert.equal(C.replay(1,[],1),null);
const control=C.create(1);C.step(control,true);assert.ok(control.vy<0);for(let i=0;i<3;i++)C.step(control,true);assert.equal(control.taps.length,1);
C.step(control);C.step(control,true);assert.deepEqual(control.taps,[1,6]);
assert.ok(C.gate(123,15,0).gap<C.gate(123,0,0).gap);assert.ok(C.gate(123,15,0,true).gap>C.gate(123,15,0).gap);
assert.notEqual(C.gate(123,8,0).center,C.gate(123,8,30).center);
for(let i=0;i<300;i++){const g=C.gate(123,i,i*31);assert.ok(g.top>=39000&&g.bottom<=C.H-39000)}
assert.equal(C.sector({gates:14}),2);assert.equal(C.sector({gates:15}),3);
assert.equal(C.replay(1,[NaN],10),null);assert.equal(C.replay(1,[],18001),null);assert.equal(C.replay(0,[],10),null);
console.log('PASS deterministic replay, timing, input cooldown, terminal conditions, difficulty, moving gates and sectors');
