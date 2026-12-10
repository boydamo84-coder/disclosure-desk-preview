/* Original Escape Earth renderer and experience. Simulation lives in uap-flight-core.js. */
(function(){
'use strict';
const C=window.UAPFlight,$=id=>document.getElementById(id),canvas=$('flightCanvas'),ctx=canvas.getContext('2d',{alpha:false});
const W=C.W/1000,H=C.H/1000,X=C.X/1000,names=['NEVADA','NEON CITY','AURORA RANGE','LOW ORBIT'];
// Camera-only geometry. The replay engine, flight speed, collision boxes and
// score remain in the same fixed 480 × 720 logical course on every screen.
const WIDE_FLIGHT_ZOOM=1.6;
let viewW=W,viewH=H,viewLeft=0,viewRight=W,viewTop=0;
function resizeCamera(){
 const b=canvas.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 if(b.width<1||b.height<1)return;
 const wide=matchMedia('(orientation: landscape)').matches&&(innerWidth>=761||innerHeight<=475)&&b.width>b.height;
 let px,py;
 if(wide){
  const scale=Math.min(dpr,3200/b.width,1800/b.height);
  px=Math.max(1,Math.round(b.width*scale));py=Math.max(1,Math.round(b.height*scale));
 }else{
  px=Math.max(480,Math.min(1080,Math.floor(Math.min(b.width,b.height/1.5)*dpr)));
  py=Math.round(px*1.5);
 }
 if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
 // Keep the launch screen and portrait framing unchanged. During widescreen
 // flight, zoom uniformly and follow the craft vertically only as needed.
 // The actual ceiling, floor, obstacles and replay physics do not move.
 const zoom=wide&&mode!=='title'&&s?WIDE_FLIGHT_ZOOM:1;
 const nextH=H/zoom;
 const y=s?s.y/1000:H/2,clampTop=v=>Math.max(0,Math.min(H-nextH,v));
 if(nextH!==viewH)viewTop=clampTop(y-nextH/2);
 viewH=nextH;
 if(zoom===1)viewTop=0;
 else if(y<viewTop+viewH*.30)viewTop=clampTop(y-viewH*.30);
 else if(y>viewTop+viewH*.70)viewTop=clampTop(y-viewH*.70);
 viewW=viewH*canvas.width/canvas.height;
 // The craft remains near the left third; additional space is a camera view,
 // not a wider simulation or an altered collision zone.
 viewLeft=-Math.max(0,viewW-W)*.30;viewRight=viewLeft+viewW;
 const scale=canvas.height/viewH;
 ctx.setTransform(scale,0,0,scale,-viewLeft*scale,-viewTop*scale);
}
const art=['nevada','city','aurora','orbit'].map(name=>{const im=new Image();im.src='/assets/uap-'+name+'.webp';return im});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults={sound:true,music:true,motion:reduced,video:!reduced,training:false,haptics:false};
const TRACKS={night:{name:'Night Flight · calm',url:'/assets/uap-night-flight.mp3'},orbital:{name:'Orbital Pulse · trance',url:'/assets/uap-orbital-pulse.mp3'}};
const threats=['SCANNER GATES','PATROL DRONES','PULSE MINES','ASTEROID FIELDS'];
function read(k,fallback){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??fallback}catch{return fallback}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
const oldSettings=read('dd_uap_settings_v1',{}),legacyStats=read('dd_uap_stats_v1',{best:0,training:0,runs:0});
let settings={...defaults,...oldSettings,music:true,...read('dd_uap_settings_v2',{})},stats=read('dd_uap_stats_v2',{best:0,training:0,runs:0});
settings.musicVolume=Number.isFinite(settings.musicVolume)?Math.max(0,Math.min(100,settings.musicVolume)):32;
for(let k of Object.keys(defaults))settings[k]=!!settings[k];for(let k of ['best','training','runs','rapidBest','rapidTraining','rapidRuns'])stats[k]=Number.isFinite(stats[k])?Math.max(0,Math.floor(stats[k])):0;
settings.flightMode=settings.flightMode==='rapid'?'rapid':'classic';settings.tracks={classic:Object.hasOwn(TRACKS,settings.tracks?.classic)?settings.tracks.classic:'night',rapid:Object.hasOwn(TRACKS,settings.tracks?.rapid)?settings.tracks.rapid:'orbital'};
let mode='title',s=null,rankSession=null,rankPending=false,period='daily',lastTime=0,acc=0,tap=false,fx=[],trail=[],audio,musicSource,musicGain,musicBuffer,musicOffset=0,musicStart=0,musicEpoch=0,previousSector=0,sectorStartTick=-999,finishFlash=0,noticeUntil=0,noticeText='',renderDirty=true,menuTime=0,rankVersion=0,legacyBoard=false,boardMode=settings.flightMode,flightBest=0,pbShown=false,pbUntil=0,profileReady=false,memberName='',previousFocus=null;
const rapidSelected=()=>settings.flightMode==='rapid',bestKey=(training,rapid)=>rapid?(training?'rapidTraining':'rapidBest'):(training?'training':'best'),best=()=>stats[bestKey(settings.training,rapidSelected())],trackMode=()=>s&&mode!=='title'?(s.rapid?'rapid':'classic'):settings.flightMode,seed=()=>1+Math.floor(Math.random()*999998);
const trackCache=new Map();
const tag=(name,value,cls)=>{const n=document.createElement(name);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
const button=(label,fn,style='secondary')=>{const b=tag('button',label,'btn '+style);b.type='button';b.onclick=fn;return b};
const show=(id,on)=>{$(id).hidden=!on};
const number=n=>Math.floor(n).toLocaleString('en-GB');
function setText(id,v){if($(id).textContent!==String(v))$(id).textContent=v}
function updateStats(){const rapid=rapidSelected();setText('personalBest',number(best())+' m');setText('bestMode',(rapid?'Rapid':'Classic')+(settings.training?' training':' flight'));setText('runCount',number(rapid?stats.rapidRuns:stats.runs)+' completed flights in this mode');if(legacyStats.best>0)setText('legacyBest','Original course best: '+number(legacyStats.best)+' m');setText('launch',settings.training?'▶ Launch training':'▶ Launch flight');document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===settings.flightMode)))}
function status(id,text,err=false){setText(id,text);$(id).classList.toggle('error',err)}
function film(){const v=$('menuFilm');const on=settings.video&&!settings.motion&&!reduced&&mode==='title'&&!document.hidden&&!navigator.connection?.saveData;v.hidden=!on;if(on){if(!v.getAttribute('src'))v.src='/data/nightfall.mp4';v.play().catch(()=>{v.hidden=true})}else v.pause()}
$('menuFilm').addEventListener('error',()=>{$('menuFilm').hidden=true});
function audioReady(){if(!settings.sound&&!settings.music)return;try{audio ||=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}}
function sound(type){if(!settings.sound||!audio||audio.state!=='running')return;try{const f={boost:[176,420,.15],gate:[550,850,.14],sector:[392,1046,.32],near:[465,625,.13],victory:[440,1320,.65],crash:[170,45,.3],start:[300,600,.2]}[type];if(!f)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type=type==='crash'?'triangle':'sine';o.frequency.setValueAtTime(f[0],t);o.frequency.exponentialRampToValueAtTime(f[1],t+f[2]);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.07,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+f[2]);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+f[2]+.02)}catch{}}
// The Runway score is crossfaded offline and decoded once. AudioBufferSourceNode
// loops the decoded samples without re-seeking an HTML audio element.
function preloadMusic(track=settings.tracks[trackMode()]){let cache=trackCache.get(track);if(!cache){cache={};trackCache.set(track,cache)}if(!cache.bytes){cache.bytes=fetch(TRACKS[track].url,{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Score unavailable');return r.arrayBuffer()}).catch(e=>{cache.bytes=null;throw e})}return cache.bytes}
function loadMusic(track){const bytes=preloadMusic(track),cache=trackCache.get(track);if(cache.buffer)return Promise.resolve(cache.buffer);if(!cache.promise)cache.promise=bytes.then(b=>audio.decodeAudioData(b.slice(0))).then(b=>{for(let ch=0;ch<b.numberOfChannels;ch++){const z=b.getChannelData(ch),n=Math.min(128,z.length-1),diff=z[0]-z[z.length-1];for(let i=0;i<n;i++){const w=(1-Math.cos(Math.PI*i/(n-1)))/2;z[z.length-n+i]+=diff*w}}return cache.buffer=b}).catch(e=>{cache.promise=null;throw e});return cache.promise}
function stopMusic(){if(!musicSource)return;try{musicOffset=(musicOffset+Math.max(0,audio.currentTime-musicStart))%musicBuffer.duration;musicGain.gain.cancelScheduledValues(audio.currentTime);musicGain.gain.setTargetAtTime(0,audio.currentTime,.018);musicSource.stop(audio.currentTime+.08)}catch{}musicSource=null;musicGain=null}
function ambience(on){const epoch=++musicEpoch;stopMusic();if(!on||!settings.music||!audio)return;const track=settings.tracks[trackMode()];loadMusic(track).then(buffer=>{if(epoch!==musicEpoch||mode!=='running'||!settings.music||settings.tracks[trackMode()]!==track)return;const source=audio.createBufferSource(),g=audio.createGain();musicBuffer=buffer;source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=buffer.duration;g.gain.value=0;g.gain.setTargetAtTime(settings.musicVolume/100,audio.currentTime,.1);source.connect(g);g.connect(audio.destination);musicSource=source;musicGain=g;musicStart=audio.currentTime;source.start(0,musicOffset%buffer.duration)}).catch(()=>{})}
function vibrate(ms){if(settings.haptics)try{navigator.vibrate?.(ms)}catch{}}
const grad=(x,y,x2,y2,stops)=>{const g=ctx.createLinearGradient(x,y,x2,y2);stops.forEach(([v,c])=>g.addColorStop(v,c));return g};
const ellipse=(x,y,rx,ry,fill,stroke,line=1)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()}};
function glow(x,y,r,color){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function rect(x,y,w,h,fill,r=0,stroke){if(w<=0||h<=0)return;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function line(x,y,x2,y2,col,w=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
function background(sector,time,d=0,from=sector,blend=1){
 const ground=['#071327','#120b2f','#073037','#06142b'];
 const layer=(i,alpha)=>{if(alpha<=0)return;const im=art[i];ctx.globalAlpha=alpha;
 if(im.complete&&im.naturalWidth){const size=Math.max(H*1.10,viewW+86),offset=settings.motion?0:Math.sin(d/1000+time*.04)*43;ctx.drawImage(im,viewLeft+(viewW-size)/2+offset,viewW>W+1?(H-size)/2:-22,size,size)}
 else {ctx.fillStyle=grad(0,0,0,H,[[0,ground[i]],[1,'#040a15']]);ctx.fillRect(viewLeft,0,viewW,H)}ctx.globalAlpha=1};
 ctx.fillStyle='#030a15';ctx.fillRect(viewLeft,0,viewW,H);layer(from,1);if(sector!==from)layer(sector,blend);
 ctx.fillStyle=grad(0,0,0,H,[[0,'#03081630'],[.18,'#0308160d'],[.70,'#0308161a'],[1,'#03081692']]);ctx.fillRect(viewLeft,0,viewW,H);
 if(!settings.motion){for(let i=0;i<Math.min(160,Math.ceil(44*viewW/W));i++){const factor=.25+(i%4)*.19,x=viewLeft+((i*151+68-d*factor-time*(4+i%3))%viewW+viewW)%viewW,y=(i*109+42)%H;ctx.globalAlpha=.13+.23*(1+Math.sin(time*.9+i))/2;
  if(mode!=='title'&&i%4===0){const length=6+Math.min(22,(C.speed(s.tick,s.training,s.rapid)-4000)/300);line(x,y,x+length,y,'#9ccffc',.8)}
  else ellipse(x,y,.6+i%3*.25,.6+i%3*.25,'#cfebff')}ctx.globalAlpha=1}
 if(mode!=='title'){for(const y of [26,H-26]){line(viewLeft,y,viewRight,y,'#7dc0dc40',1.3);for(let i=Math.floor(viewLeft/83);i<=Math.ceil(viewRight/83);i++)line(i*83,y,i*83+12,y,'#c7ecff8a',2)}}
}
function saucer(x,y,angle,scale=1,boost=false,t=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
 const power=boost?1:.45;
 if(!settings.motion){glow(-8,11,43*power,'#42ecff79');for(let i=0;i<4;i++){const yy=14+i*5,ww=15-i*2;ellipse(-5,yy,ww,3.7-i*.5,'rgba(69,222,248,'+(0.21-i*.045)+')')}}
 ellipse(0,2,39,13,grad(0,-12,0,16,[[0,'#eef9ff'],[.24,'#9db9d0'],[.48,'#4a6079'],[.63,'#1a2d42'],[1,'#080e1c']]),'#b3def1',.8);
 ellipse(0,7,31,9,grad(0,0,0,18,[[0,'#718ca0'],[.6,'#253a4e'],[1,'#090d18']]),'#34566c',1);
 ellipse(0,-3,37,6,grad(-35,-8,35,5,[[0,'#345568'],[.27,'#d7f3ff'],[.5,'#829fb6'],[.75,'#e3f7ff'],[1,'#283a57']]));
 ellipse(0,-7,18,14,grad(-9,-18,12,5,[[0,'#e9ffff'],[.18,'#79def2'],[.43,'#286780'],[.77,'#10263d'],[1,'#071626']]),'#abd4e5',1.2);
 ellipse(-5,-13,8,2.1,'#edffff75');ellipse(0,11,11,3.5,'#7deeff','#b1fcff',.9);
 for(let i=0;i<9;i++){const x=-29+i*7.2,yy=5+Math.cos((x/32)*Math.PI/2)*4,brightness=.6+.4*Math.sin(t*7+i*1.2);ellipse(x,yy,2.3,1.4,i===4?'#ffcf78':'#9ceaff');if(brightness>.75&&!settings.motion)glow(x,yy,6,'#47c5ff63')}
 ctx.restore();
}
function tower(x,y,h,top,i,time){
 if(h<=0)return;const w=C.GATE_W/1000,edge=top?y+h:y;
 const metal=grad(x,y,x+w,y,[[0,'#08131e'],[.14,'#263c52'],[.23,'#557a8e'],[.42,'#172b3b'],[.76,'#223a50'],[.91,'#86aebe'],[1,'#0a1721']]);
 rect(x+1,y,w-2,h,metal,4,'#88acbd88');rect(x+6,y+3,5,Math.max(0,h-6),'#7cb2c036',2);
 rect(x+w-11,y,7,h,'#061019af',2);
 for(let a=y+30;a<y+h-9;a+=45){line(x+14,a,x+w-14,a,'#101c29',2);rect(x+17,a+4,4,16,'#7fdeec60',1);line(x+25,a+7,x+w-19,a+7,'#4b70847a',1)}
 const cap=top?edge-14:edge;rect(x-4,cap,w+8,14,grad(x,cap,x,cap+14,[[0,'#e3faff'],[.28,'#86b4c9'],[.55,'#223d53'],[1,'#0b2132']]),3,'#8abacd');
 rect(x-2,top?edge-4:edge,w+4,3,'#ffb971',1);if(!settings.motion)glow(x+w/2,edge,32,'#ff94404f');
 for(let k=0;k<5;k++){line(x+4+k*13,top?edge-8:edge+6,x+8+k*13,top?edge-5:edge+9,'#e9d5a9',1.5)}
 if(i>=8)rect(x+w*.3,top?edge-26:edge+18,w*.4,5,'#e3b77a',2);
}
function gates(time){
 const first=Math.max(0,Math.floor((s.d+viewLeft*1000-C.FIRST)/C.SPACING)-1),last=Math.max(first,Math.ceil((s.d+viewRight*1000-C.FIRST)/C.SPACING)+1);
 for(let i=first;i<=last;i++){const g=C.gate(s.seed,i,s.tick,s.training,s.rapid),x=(g.at-s.d)/1000;if(x<viewLeft-80||x>viewRight+80)continue;
 const top=g.top/1000,bottom=g.bottom/1000;
 tower(x,0,top,true,i,time);tower(x,bottom,H-bottom,false,i,time);
 // Hollow floating chevrons identify the safely traversable scanner gap.
 if(x>viewLeft&&x<viewRight){ctx.globalAlpha=.48;const mid=g.center/1000;for(let k=0;k<3;k++){line(x+21,mid-8+k*7,x+27,mid-4+k*7,'#8debf5',1.5)}ctx.globalAlpha=1}
 }
}
function hazardArt(o,t){
 const x=(o.at-s.d)/1000,y=o.y/1000,rx=o.rx/1000,ry=o.ry/1000;if(x<viewLeft-60||x>viewRight+60)return;
 ctx.save();ctx.translate(x,y);
 const edge=o.kind==='drone'?'#ff7588':o.kind==='mine'?'#ffca77':'#b7bde9';ctx.strokeStyle=edge;ctx.globalAlpha=.58;ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(0,0,rx+2,ry+2,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
 if(o.kind==='drone'){
  if(!settings.motion)glow(0,0,rx+19,'#f13d6c42');
  line(-rx,-ry*.35,rx,-ry*.35,'#fc798d',1.4);
  ellipse(-rx*.72,0,rx*.29,ry*.23,grad(-rx,-ry,0,ry,[[0,'#b4c5d7'],[1,'#273243']]),'#718ca4');
  ellipse(rx*.72,0,rx*.29,ry*.23,grad(0,-ry,rx,ry,[[0,'#b4c5d7'],[1,'#273243']]),'#718ca4');
  ellipse(0,0,rx*.67,ry*.85,grad(0,-ry,0,ry,[[0,'#9faabf'],[.34,'#495668'],[1,'#121827']]),'#d1e2f3');
  rect(-rx*.38,-ry*.25,rx*.76,ry*.48,'#f16a70',3,'#ffd2c1');
  ellipse(0,0,ry*.20,ry*.20,'#fff1ce');
  if(!settings.motion)line(-rx,ry*.5,rx,ry*.5,'#ff8d785f',2);
 }else if(o.kind==='mine'){
  if(!settings.motion)glow(0,0,rx+18,'#f6b44755');
  for(let i=0;i<8;i++){const a=i*Math.PI/4;line(Math.cos(a)*rx*.68,Math.sin(a)*ry*.68,Math.cos(a)*rx,Math.sin(a)*ry,'#e7b16e',2)}
  ellipse(0,0,rx*.77,ry*.77,grad(-rx,-ry,rx,ry,[[0,'#e1ceab'],[.42,'#61533d'],[1,'#201b25']]),'#f4c380',1.5);
  ellipse(0,0,rx*.43,ry*.43,'#f9ad50','#ffe2a1',1.4);ellipse(0,0,rx*.19,ry*.19,'#fff4bd');
  if(!settings.motion){ctx.strokeStyle='#ffbe6b80';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,rx+3+(Math.sin(t*4)+1)*4,0,Math.PI*2);ctx.stroke()}
 }else{
  const rot=settings.motion?o.variant*.45:t*.4+o.variant;ctx.rotate(rot);
  if(!settings.motion)glow(0,0,rx+12,'#a5b5ef26');
  ctx.beginPath();for(let i=0;i<9;i++){const a=i*2*Math.PI/9,k=.79+((i*7+o.variant*3)%5)*.045;const xx=Math.cos(a)*rx*k,yy=Math.sin(a)*ry*k;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.closePath();
  ctx.fillStyle=grad(-rx,-ry,rx,ry,[[0,'#c4b8b1'],[.25,'#7d7884'],[.7,'#393d52'],[1,'#141c2e']]);ctx.fill();ctx.strokeStyle='#a6a2bd';ctx.lineWidth=1;ctx.stroke();
  ellipse(-rx*.27,-ry*.18,rx*.25,ry*.23,'#4b4c61','#868393');ellipse(rx*.32,ry*.21,rx*.18,ry*.16,'#333748','#686b7d');
 }
 ctx.restore()
}
function drawHazards(t){const first=Math.max(0,Math.floor((s.d+viewLeft*1000-C.FIRST)/C.SPACING)-1),last=Math.max(first,Math.ceil((s.d+viewRight*1000-C.FIRST)/C.SPACING)+1);for(let i=first;i<=last;i++)for(const o of C.hazards(s.seed,i,s.tick,s.training,s.rapid))hazardArt(o,t)}
function particles(x,y,n,color){if(settings.motion)return;for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2;fx.push({x,y,vx:Math.cos(a)*(19+Math.random()*80),vy:Math.sin(a)*(19+Math.random()*70),life:.5+Math.random()*.4,color})}if(fx.length>100)fx=fx.slice(-100)}
function render(delta){
 resizeCamera();
 if(mode==='title'||!s){menuTime+=delta;background(0,menuTime);saucer(viewLeft+viewW/2,200+(settings.motion?0:Math.sin(menuTime*1.6)*10),-.06,2.7,false,menuTime);return}
 const sector=C.sector(s),t=s.tick/C.FPS,transition=Math.max(0,Math.min(1,(s.tick-sectorStartTick)/120)),blend=settings.motion?1:transition*transition*(3-2*transition);background(sector,t,s.d/1000,sector>0&&blend<1?sector-1:sector,blend);gates(t);drawHazards(t);
 if(!settings.motion){if(mode==='running'){trail.push({x:X,y:s.y/1000,life:.45});if(trail.length>18)trail.shift()}for(let i=0;i<trail.length;i++){const p=trail[i];p.x-=delta*C.speed(s.tick,s.training,s.rapid)*C.FPS/1000;p.life-=delta;ctx.globalAlpha=Math.max(0,p.life/.45)*.37;ellipse(p.x-12,p.y+6,Math.max(1,p.life*8),2.4,'#73edff')}trail=trail.filter(p=>p.life>0);ctx.globalAlpha=1}
 if(mode!=='result'||finishFlash>.1)saucer(X,s.y/1000,Math.max(-.28,Math.min(.37,s.vy/36000)),.8,s.boost,t);
 for(const p of fx){p.life-=delta;p.x+=p.vx*delta;p.y+=p.vy*delta;ctx.globalAlpha=Math.max(0,p.life)*.9;ellipse(p.x,p.y,1.7,1.7,p.color)}ctx.globalAlpha=1;fx=fx.filter(p=>p.life>0);
 if(finishFlash>0&&!settings.motion){finishFlash-=delta;ctx.globalAlpha=Math.max(0,finishFlash)*.5;ctx.fillStyle='#b9faff';ctx.fillRect(viewLeft,0,viewW,H);ctx.globalAlpha=1}
}
function milestone(s){const sec=C.sector(s);return sec<3?C.MILESTONES[sec+1]:s.gates<60?60:60+20*(Math.floor((s.gates-60)/20)+1)}
function hud(){if(!s)return;const sector=C.sector(s),next=milestone(s),elapsed=s.tick-sectorStartTick;
 setText('distance',number(C.distance(s)));setText('gates',s.gates);setText('sectorLabel',String(sector+1).padStart(2,'0')+' / '+names[sector]);setText('hudBest',number(stats[bestKey(s.training,s.rapid)])+' m');setText('speed',number(C.speed(s.tick,s.training,s.rapid)*C.FPS/1000)+' m/s');setText('gateTarget','of '+next+' gates');
 const last=sector<3?C.MILESTONES[sector]:s.gates<60?48:next-20,progress=(s.gates-last)/(next-last);$('sectorFill').style.width=(Math.min(1,progress)*100)+'%';
 const text=sector>0&&elapsed>=0&&elapsed<120?'SECTOR '+(sector+1)+' · '+threats[sector]+' AHEAD':s.tick<noticeUntil?noticeText:sector<3?'NEXT: '+names[sector+1]+' · '+(next-s.gates)+' GATES':'ORBIT MILESTONE · '+(next-s.gates)+' GATES TO '+next;
 setText('sectorNext',text);show('hint',s.tick<135);show('sectorBanner',false);
 const p=s.d+C.X,i=Math.max(0,Math.floor((p-C.FIRST)/C.SPACING));let threat=null;
 for(let j=i;j<=i+2;j++)for(const h of C.hazards(s.seed,j,s.tick,s.training,s.rapid)){const ahead=h.at-p;if(ahead>0&&ahead<(s.rapid?760000:570000)&&(!threat||ahead<threat.ahead))threat={ahead,kind:h.kind}}
 show('hazardAlert',!!threat);if(threat)setText('hazardAlert','▸ '+({drone:'PATROL DRONE',mine:'PULSE MINE',asteroid:'ASTEROID FIELD'}[threat.kind])+' AHEAD');
}
function overlay(title,copy,children=[]){previousFocus=document.activeElement;const card=$('overlayCard');card.replaceChildren(tag('span','ESCAPE EARTH','flight-mode'),tag('h2',title));if(copy)card.append(tag('p',copy));card.append(...children);syncFullscreen();show('overlay',true);card.querySelector('button')?.focus()}
function closeOverlay(){show('overlay',false);previousFocus?.focus?.({preventScroll:true})}

// Use the native Fullscreen API where available. The expanded-view fallback
// fills the visible browser viewport without pretending to hide browser chrome.
const fullscreenViewport=$('viewport');
let expandedFallback=false,fullscreenPending=false;
const nativeFullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement;
function syncFullscreen(){
 const active=nativeFullscreen()===fullscreenViewport||expandedFallback;
 document.body.classList.toggle('flight-fullscreen',active);
 for(const b of document.querySelectorAll('[data-flight-fullscreen]')){
  const label=active?(expandedFallback?'Exit expanded view':'Exit full screen'):'Enter full screen';
  b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(active));b.title=label;
  b.textContent=b.id==='fullscreen'?(active?'↙':'⛶'):label;
 }
 renderDirty=true;
}
async function leaveFullscreen(){
 expandedFallback=false;
 try{if(nativeFullscreen()===fullscreenViewport){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document)}}catch{}
 syncFullscreen();
}
async function toggleFullscreen(){
 if(fullscreenPending)return;
 fullscreenPending=true;
 try{
  if(nativeFullscreen()===fullscreenViewport||expandedFallback)await leaveFullscreen();
  else{
   const request=fullscreenViewport.requestFullscreen||fullscreenViewport.webkitRequestFullscreen;
   if(request){try{await request.call(fullscreenViewport)}catch{expandedFallback=true}}
   else expandedFallback=true;
   syncFullscreen();
  }
 }finally{
  fullscreenPending=false;
  if(mode==='running')fullscreenViewport.focus({preventScroll:true});
 }
}
function fullscreenMenuButton(){const b=button('Enter full screen',toggleFullscreen);b.dataset.flightFullscreen='';return b}
$('fullscreen').addEventListener('click',toggleFullscreen);
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('webkitfullscreenchange',syncFullscreen);

function begin(training=false,session=null,routeSeed=null,rapid=rapidSelected()){s=C.create(session?.seed||routeSeed||seed(),training,rapid);viewTop=(H-viewH)/2;flightBest=stats[bestKey(training,rapid)];pbShown=false;pbUntil=0;show('pbToast',false);rankSession=session;mode='running';tap=true;acc=0;lastTime=performance.now();fx=[];trail=[];previousSector=0;sectorStartTick=-999;finishFlash=0;noticeUntil=0;noticeText='';renderDirty=true;musicOffset=0;closeOverlay();document.body.classList.add('flight-active');show('titleScreen',false);show('hud',true);show('sectorProgress',true);film();audioReady();sound('start');ambience(true);hud();$('viewport').focus({preventScroll:true});}
function title(){s=null;rankSession=null;mode='title';void leaveFullscreen();tap=false;renderDirty=true;fx=[];trail=[];acc=0;ambience(false);document.body.classList.remove('flight-active');closeOverlay();show('titleScreen',true);show('hud',false);show('sectorProgress',false);show('sectorBanner',false);show('hint',false);show('pbToast',false);film();updateStats();$('launch').focus({preventScroll:true})}
function musicOptions(){const row=tag('label','Game soundtrack','setting'),check=document.createElement('input');check.type='checkbox';check.checked=settings.music;check.setAttribute('aria-label','Game soundtrack');check.onchange=()=>{settings.music=check.checked;save('dd_uap_settings_v2',settings);if(!settings.music)ambience(false);else if(!navigator.connection?.saveData)preloadMusic().catch(()=>{})};row.append(check);const key=trackMode(),choice=tag('label',(key==='rapid'?'Rapid':'Classic')+' music','setting'),select=tag('select');select.setAttribute('aria-label','Soundtrack choice');for(const [id,track] of Object.entries(TRACKS)){const o=tag('option',track.name);o.value=id;select.append(o)}select.value=settings.tracks[key];select.onchange=()=>{if(!Object.hasOwn(TRACKS,select.value))return;settings.tracks[key]=select.value;save('dd_uap_settings_v2',settings);ambience(false);musicOffset=0;if(settings.music)preloadMusic().catch(()=>{})};choice.append(select);const vol=tag('label','Music volume','setting'),slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=100;slider.value=settings.musicVolume;slider.setAttribute('aria-label','Music volume');slider.oninput=()=>{settings.musicVolume=Number(slider.value);save('dd_uap_settings_v2',settings);if(musicGain)musicGain.gain.setTargetAtTime(settings.musicVolume/100,audio.currentTime,.05)};vol.append(slider);return [row,choice,vol]}
function pause(){if(mode!=='running')return;mode='paused';tap=false;show('pbToast',false);ambience(false);renderDirty=true;overlay('Flight paused','The craft is holding its position.',[button('▶ Resume flight',()=>{closeOverlay();mode='running';acc=0;lastTime=performance.now();$('viewport').focus({preventScroll:true});audioReady();ambience(true)},'primary'),...musicOptions(),fullscreenMenuButton(),button('Return to launch screen',title)])}
function finish(){mode='result';tap=false;show('pbToast',false);ambience(false);const completed=s.reason==='mission complete';sound(completed?'victory':'crash');if(!completed)vibrate(70);particles(X,s.y/1000,completed?30:25,completed?'#ffe3ab':'#81e8fa');finishFlash=settings.motion?0:.3;renderDirty=true;
 const run=s,session=rankSession,m=C.distance(run),k=bestKey(run.training,run.rapid),old=stats[k],record=m>old;stats[k]=Math.max(m,old);stats[run.rapid?'rapidRuns':'runs']++;save('dd_uap_stats_v2',stats);updateStats();
 const d=tag('div',number(m)+' m','result-distance'),a=tag('div',undefined,'stat-line');const left=tag('span','Gates cleared'),right=tag('span','Sector'),near=tag('span','Close calls');left.append(tag('b',String(run.gates)));right.append(tag('b',names[C.sector(run)]));near.append(tag('b',String(run.near)));a.append(left,right,near);
 const next=milestone(run),target=tag('p',completed?'You survived the entire mission!':C.sector(run)<3?'Only '+(next-run.gates)+' gates to '+names[C.sector(run)+1]+'.':'Next orbit milestone: '+(next-run.gates)+' gates to '+next+'.','result-goal');
 const diff=tag('p',old===0?'First record on this course.':record?'Personal best improved by '+number(m-old)+' m.':m===old?'Personal best matched!':number(old-m)+' m short of your personal best.','result-goal');
 const note=tag('p',session?'Verifying this ranked flight…':record?'New personal best!':'Distance saved on this device.','flight-status');note.id='resultStatus';
 const retry=button(session?'Fly ranked again':run.training?'▶ Train again':'▶ Fly again',()=>session?startRanked(retry,run.rapid):begin(run.training,null,null,run.rapid),'primary');
 if(session)retry.disabled=true;
 const buttons=[retry];if(!session)buttons.push(button('Retry same route',()=>begin(run.training,null,run.seed,run.rapid)));
 overlay(completed?'Mission complete!':record?'New personal best!':'Signal lost',({'obstacle':'You clipped a scanner gate.','boundary':'You left the flight corridor.','drone':'A patrol drone intercepted your craft.','mine':'You struck a pulse mine.','asteroid':'Your craft collided with an asteroid.','mission complete':'You escaped Earth and completed the full ten-minute mission.'}[run.reason]||'Signal lost.'),[d,a,target,diff,note,...buttons,fullscreenMenuButton(),button('Return to launch screen',title)]);
 if(session)submitRanked(run,session,note).finally(()=>{const delay=Math.max(0,(session.started||0)+8400-Date.now());if(delay>0){const until=Date.now()+delay;const step=()=>{if(!retry.isConnected)return;const left=Math.max(0,Math.ceil((until-Date.now())/1000));retry.textContent=left?'Next ranked flight in '+left+'s':'Fly ranked again';retry.disabled=left>0;if(left)setTimeout(step,250)};step()}else retry.disabled=false});
}
function tick(now){const delta=Math.min(.12,Math.max(0,(now-lastTime)/1000||0));lastTime=now;
 if(mode==='running'){acc+=delta;let loops=0;while(acc>=1/C.FPS&&loops++<5){const last=s.gates,near=s.near,accepted=tap&&s.tick+1-s.lastBoost>=5;C.step(s,accepted);if(accepted)tap=false;acc-=1/C.FPS;
 if(s.boost){sound('boost');particles(X-10,s.y/1000+5,3,'#63cdeb')}
 if(s.gates>last){sound('gate');vibrate(15);particles(X,s.y/1000,9,'#ffe3ab');if(s.gates>=60&&s.gates%20===0){noticeText='ORBIT MILESTONE · '+s.gates+' GATES';noticeUntil=s.tick+75;sound('sector')}}
 if(s.near>near){noticeText='CLOSE CALL! · '+s.near+' TOTAL';noticeUntil=s.tick+45;sound('near')}
 if(!s.crashed&&!pbShown&&flightBest>0&&C.distance(s)>flightBest){pbShown=true;pbUntil=s.tick+150;setText('pbDistance',number(C.distance(s))+' m');show('pbToast',true);sound('victory')}if(pbUntil&&s.tick>=pbUntil){show('pbToast',false);pbUntil=0}
 if(C.sector(s)>previousSector){previousSector=C.sector(s);sectorStartTick=s.tick;sound('sector')}if(s.crashed){finish();break}}hud()}
 if(mode==='running'||mode==='title'&&!settings.motion||renderDirty||finishFlash>0||fx.length){render(delta);renderDirty=false}
 requestAnimationFrame(tick)
}
function boost(){if(mode==='running'){show('pbToast',false);pbUntil=0;tap=true;audioReady()}}
$('viewport').addEventListener('pointerdown',e=>{if(mode==='running'){show('pbToast',false);pbUntil=0;if(!e.target.closest('button,input,a,select')){e.preventDefault();boost()}}},{passive:false});
window.addEventListener('keydown',e=>{if(e.key==='Tab'&&!$('overlay').hidden){const list=[...$('overlayCard').querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href]')];if(list.length){const i=list.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();list.at(-1).focus()}else if(!e.shiftKey&&(i<0||i===list.length-1)){e.preventDefault();list[0].focus()}}return}if((e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')&&mode==='running'&&!e.target.closest('button,input,select')){e.preventDefault();if(!e.repeat)boost()}else if(e.key==='Escape'){if(mode==='running')pause();else if(mode==='paused'){$('overlayCard').querySelector('button')?.click()}else if(mode==='title'&&!$('overlay').hidden)closeOverlay()}});
window.addEventListener('blur',()=>{if(mode==='running')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='running')pause();film()});
$('pause').onclick=pause;$('launch').onclick=()=>begin(settings.training);$('training').onclick=()=>begin(true);$('ranked').onclick=requestRanked;
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(mode!=='title'||rankPending)return;settings.flightMode=b.dataset.mode;save('dd_uap_settings_v2',settings);updateStats();switchBoard(settings.flightMode);if(settings.music&&!navigator.connection?.saveData)preloadMusic().catch(()=>{})});
$('options').onclick=()=>{const rows=[];for(const [key,label] of [['sound','Sound effects'],['video','Cinematic menu loop'],['motion','Reduce motion / effects'],['training','Training mode · wider gaps'],['haptics','Touch vibration']]){const row=tag('label',label,'setting'),inp=document.createElement('input');inp.type='checkbox';inp.checked=settings[key];inp.setAttribute('aria-label',label);inp.onchange=()=>{settings[key]=inp.checked;save('dd_uap_settings_v2',settings);updateStats();film();audioReady();renderDirty=true};row.append(inp);rows.push(row)}rows.splice(1,0,...musicOptions());overlay('Flight options','Music choices are remembered separately for Classic and Rapid. Training is local-only.',[...rows,button('Done',closeOverlay,'primary')])};
$('how').onclick=()=>overlay('How to fly','Tap anywhere in the game field, or press Space / ↑ / W, to pulse upward. Release and gravity pulls you down. Fly through the illuminated gaps, stay inside the corridor and survive as long as possible.',[tag('p','The course gets faster as you fly. Reach 12, 28 and 48 cleared gates to unlock new sectors. Dodge red patrol drones, amber pulse mines and asteroids between scanner gates. Rapid flies faster with slightly wider gates. Training mode is more forgiving.'),button('Ready for takeoff',closeOverlay,'primary')]);
$('leaderLink').onclick=()=>{$('leaderboard').scrollIntoView({behavior:settings.motion?'instant':'smooth',block:'start'});$('refreshRanks').focus({preventScroll:true})};
// Board uses the same signed-in browser account as Disclosure Desk. Only public display names are ranked.
// Never send local records or a score claimed by the browser; submit replay input ticks only.
const db=window.supabase?.createClient('https://omqxizswzcwgzqaczlhe.supabase.co','sb_publishable_ed7rP98Oi1_NYNd9hKDFgQ_FC3lan_X',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
async function rpc(name,args={}){if(!db)throw Error('Rankings unavailable. Local flight still works.');const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message||'Rankings unavailable');return data}
async function profile(){if(!db)return;try{const p=await rpc('dd_arcade_pilot_v2');profileReady=p?.eligible===true;memberName=typeof p?.name==='string'?p.name:'';show('hideScores',p?.visible===true);setText('profileLink',profileReady?'Manage public profile':'Sign in / set public name')}catch{profileReady=false;memberName=''}}
async function board(){const ver=++rankVersion;status('rankStatus','Connecting to flight control…');$('ranks').replaceChildren();try{const rows=await rpc(legacyBoard?'dd_arcade_ranks_v1':boardMode==='rapid'?'dd_arcade_ranks_rapid':'dd_arcade_ranks_v2',{p_period:period});if(ver!==rankVersion)return;if(!Array.isArray(rows))throw Error('Invalid rankings response');if(!rows.length){status('rankStatus','No ranked flights yet. Be the first!');return}status('rankStatus',(legacyBoard?'Original course':boardMode==='rapid'?'Rapid':'Classic')+' · '+(period==='daily'?'UTC today':period==='weekly'?'Last 7 UTC days':'All time'));for(let i=0;i<Math.min(rows.length,20);i++){const r=rows[i];if(typeof r.name!=='string'||!Number.isInteger(r.distance)||r.distance<0)continue;const li=tag('li');li.append(tag('span',String(i+1)),tag('strong',r.name),tag('b',number(r.distance)+' m'));$('ranks').append(li)}}catch{if(ver===rankVersion)status('rankStatus','Leaderboard unavailable. Local flight still works.',true)}}
document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;document.querySelectorAll('[data-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));board()});
function boardSelection(){document.querySelectorAll('[data-board]').forEach(b=>b.setAttribute('aria-pressed',String(!legacyBoard&&b.dataset.board===boardMode)));$('legacyBoard').setAttribute('aria-pressed',String(legacyBoard));setText('legacyBoard',legacyBoard?'Show current course':'View original course records')}
function switchBoard(selected){boardMode=selected;legacyBoard=false;boardSelection();board()}
document.querySelectorAll('[data-board]').forEach(b=>b.onclick=()=>switchBoard(b.dataset.board));$('legacyBoard').onclick=()=>{legacyBoard=!legacyBoard;boardSelection();board()};
$('refreshRanks').onclick=()=>{board();profile()};$('hideScores').onclick=async()=>{if(!confirm('Hide your name and scores from the public arcade rankings? Your local best will remain.'))return;try{await rpc('dd_arcade_hide_v2');profile();board()}catch{status('rankStatus','Unable to hide scores right now. Please retry.',true)}};
async function startRanked(b,rapid=rapidSelected()){if(rankPending)return;rankPending=true;if(b)b.disabled=true;try{const r=await rpc(rapid?'dd_arcade_start_rapid':'dd_arcade_start_v2');if(b&&(!b.isConnected||$('overlay').hidden))return;if(typeof r?.ticket!=='string'||!Number.isInteger(r.seed))throw Error('Flight control returned an invalid ticket');begin(false,{ticket:r.ticket,seed:r.seed,started:Date.now()},null,rapid)}catch{if(b&&(!b.isConnected||$('overlay').hidden))return;overlay('Ranked flight unavailable','The scoreboard could be offline or a recent ticket is still active. You can still play locally.',[button('Launch locally',()=>begin(settings.training,null,null,rapid),'primary'),button('Back to launch',title)])}finally{rankPending=false;if(b?.isConnected)b.disabled=false}}
async function requestRanked(){
 if(rankPending)return;const rapid=rapidSelected();rankPending=true;$('ranked').disabled=true;$('launch').disabled=true;$('training').disabled=true;audioReady();
 try{await profile();if(!profileReady){title();overlay('Join the rankings','Sign in to your Disclosure Desk account and enable a public profile name. You can play locally without an account.',[button('Play locally',()=>begin(settings.training),'primary'),button('Go to profile',()=>location.assign('/?dd_tab=profilePage')),button('Cancel',closeOverlay)]);return}
 overlay('Ranked flight','Your public profile name ('+memberName+') and verified distance will appear on the '+(rapid?'Rapid':'Classic')+' leaderboard. You can hide your scores any time.',[button('Agree & launch',()=>startRanked($('overlayCard').querySelector('button'),rapid),'primary'),button('Cancel',title)]);
 }finally{rankPending=false;$('ranked').disabled=false;$('launch').disabled=false;$('training').disabled=false}
}
async function submitRanked(run,session,note){try{const r=await rpc(run.rapid?'dd_arcade_submit_rapid':'dd_arcade_submit_v2',{p_ticket:session.ticket,p_taps:run.taps,p_tick:run.tick});if(!r?.accepted||r.distance!==C.distance(run))throw Error('Verification failed');note.textContent='Verified ranked score · '+number(r.distance)+' m';switchBoard(run.rapid?'rapid':'classic');profile()}catch{note.textContent='Score not submitted. Local personal best is saved.'}}
db?.auth.onAuthStateChange(()=>{setTimeout(profile,0)});profile();board();window.addEventListener('online',()=>{profile();board()});
art.forEach(im=>im.addEventListener('load',()=>{renderDirty=true}));window.addEventListener('resize',()=>{renderDirty=true});updateStats();boardSelection();film();if(settings.music&&!navigator.connection?.saveData)(window.requestIdleCallback||((fn)=>setTimeout(fn,1200)))(()=>preloadMusic().catch(()=>{}));requestAnimationFrame(tick);
})();
