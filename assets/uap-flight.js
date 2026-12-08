/* Original Escape Earth renderer and experience. Simulation lives in uap-flight-core.js. */
(function(){
'use strict';
const C=window.UAPFlight,$=id=>document.getElementById(id),canvas=$('flightCanvas'),ctx=canvas.getContext('2d',{alpha:false});
const W=C.W/1000,H=C.H/1000,X=C.X/1000,names=['NEVADA','NEON CITY','AURORA RANGE','LOW ORBIT'];
const art=['nevada','city','aurora','orbit'].map(name=>{const im=new Image();im.src='/assets/uap-'+name+'.webp';return im});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const defaults={sound:true,music:false,motion:reduced,video:!reduced,training:false,haptics:false};
function read(k,fallback){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??fallback}catch{return fallback}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
let settings={...defaults,...read('dd_uap_settings_v1',{})},stats=read('dd_uap_stats_v1',{best:0,training:0,runs:0});
for(let k of Object.keys(defaults))settings[k]=!!settings[k];for(let k of ['best','training','runs'])stats[k]=Number.isFinite(stats[k])?Math.max(0,Math.floor(stats[k])):0;
let mode='title',s=null,rankSession=null,rankPending=false,period='daily',lastTime=0,acc=0,tap=false,fx=[],trail=[],audio,oscillator,gain,previousSector=0,sectorFlash=0,finishFlash=0,menuTime=0,rankVersion=0,profileReady=false,memberName='',previousFocus=null;
const best=()=>settings.training?stats.training:stats.best,seed=()=>1+Math.floor(Math.random()*999998);
const tag=(name,value,cls)=>{const n=document.createElement(name);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
const button=(label,fn,style='secondary')=>{const b=tag('button',label,'btn '+style);b.type='button';b.onclick=fn;return b};
const show=(id,on)=>{$(id).hidden=!on};
const number=n=>Math.floor(n).toLocaleString('en-GB');
function setText(id,v){if($(id).textContent!==String(v))$(id).textContent=v}
function updateStats(){setText('personalBest',number(best())+' m');setText('bestMode',settings.training?'Training flight':'Standard flight');setText('runCount',number(stats.runs)+' completed flights on this device')}
function status(id,text,err=false){setText(id,text);$(id).classList.toggle('error',err)}
function film(){const v=$('menuFilm');const on=settings.video&&!settings.motion&&!reduced&&mode==='title'&&!document.hidden&&!navigator.connection?.saveData;v.hidden=!on;if(on){if(!v.getAttribute('src'))v.src='/data/nightfall.mp4';v.play().catch(()=>{v.hidden=true})}else v.pause()}
$('menuFilm').addEventListener('error',()=>{$('menuFilm').hidden=true});
function audioReady(){if(!settings.sound&&!settings.music)return;try{audio ||=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}}
function sound(type){if(!settings.sound||!audio||audio.state!=='running')return;try{const f={boost:[176,420,.15],gate:[550,850,.14],sector:[392,1046,.32],crash:[170,45,.3],start:[300,600,.2]}[type];if(!f)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type=type==='crash'?'triangle':'sine';o.frequency.setValueAtTime(f[0],t);o.frequency.exponentialRampToValueAtTime(f[1],t+f[2]);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.07,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+f[2]);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+f[2]+.02)}catch{}}
function ambience(on){try{if(oscillator){oscillator.stop();oscillator=null}if(!on||!settings.music||!audio)return;oscillator=audio.createOscillator();gain=audio.createGain();oscillator.type='sine';oscillator.frequency.value=55;gain.gain.value=.035;oscillator.connect(gain);gain.connect(audio.destination);oscillator.start()}catch{}}
function vibrate(ms){if(settings.haptics)try{navigator.vibrate?.(ms)}catch{}}
const grad=(x,y,x2,y2,stops)=>{const g=ctx.createLinearGradient(x,y,x2,y2);stops.forEach(([v,c])=>g.addColorStop(v,c));return g};
const ellipse=(x,y,rx,ry,fill,stroke,line=1)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()}};
function glow(x,y,r,color){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00000000');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function rect(x,y,w,h,fill,r=0,stroke){if(w<=0||h<=0)return;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function line(x,y,x2,y2,col,w=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
function background(sector,time,d=0){
 const im=art[sector],ground=['#071327','#120b2f','#073037','#06142b'][sector];
 ctx.fillStyle='#030a15';ctx.fillRect(0,0,W,H);
 if(im.complete&&im.naturalWidth){const size=H*1.06,offset=settings.motion?0:Math.sin((d/1100)+time*.035)*38;ctx.drawImage(im,(W-size)/2+offset,-14,size,size)}
 else ctx.fillStyle=grad(0,0,0,H,[[0,ground],[1,'#040a15']]),ctx.fillRect(0,0,W,H);
 ctx.fillStyle=grad(0,0,0,H,[[0,'#03081630'],[.18,'#0308160d'],[.70,'#0308161a'],[1,'#03081692']]);ctx.fillRect(0,0,W,H);
 if(!settings.motion){for(let i=0;i<37;i++){let x=((i*151+68-d*.15-time*(4+i%3))%W+W)%W,y=(i*109+42)%H;ctx.globalAlpha=.15+.24*(1+Math.sin(time*.9+i))/2;ellipse(x,y,.6+i%3*.25,.6+i%3*.25,'#cfebff')}ctx.globalAlpha=1}
 // Thin red/blue perimeter strips are genuine collision boundaries, not scenery.
 if(mode!=='title'){for(const y of [26,H-26]){line(0,y,W,y,'#7dc0dc40',1.3);for(let i=0;i<7;i++)line(i*83,y,i*83+12,y,'#c7ecff8a',2)}}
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
 const first=Math.max(0,Math.floor((s.d-C.FIRST)/C.SPACING)-1),last=first+5;
 for(let i=first;i<=last;i++){const g=C.gate(s.seed,i,s.tick,s.training),x=(g.at-s.d)/1000;if(x<-80||x>W+80)continue;
 const top=g.top/1000,bottom=g.bottom/1000;
 tower(x,0,top,true,i,time);tower(x,bottom,H-bottom,false,i,time);
 // Hollow floating chevrons identify the safely traversable scanner gap.
 if(x>0&&x<W){ctx.globalAlpha=.48;const mid=g.center/1000;for(let k=0;k<3;k++){line(x+21,mid-8+k*7,x+27,mid-4+k*7,'#8debf5',1.5)}ctx.globalAlpha=1}
 }
}
function particles(x,y,n,color){if(settings.motion)return;for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2;fx.push({x,y,vx:Math.cos(a)*(19+Math.random()*80),vy:Math.sin(a)*(19+Math.random()*70),life:.5+Math.random()*.4,color})}if(fx.length>100)fx=fx.slice(-100)}
function render(delta){
 const dpr=Math.min(2,window.devicePixelRatio||1);const b=canvas.getBoundingClientRect();const actual=Math.max(480,Math.min(1080,Math.floor(Math.min(b.width,b.height/1.5)*dpr)));if(canvas.width!==actual){canvas.width=actual;canvas.height=Math.round(actual*1.5)}
 ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 if(mode==='title'||!s){menuTime+=delta;background(0,menuTime);saucer(W/2,200+(settings.motion?0:Math.sin(menuTime*1.6)*10),-.06,2.7,false,menuTime);return}
 const sector=C.sector(s),t=s.tick/C.FPS;background(sector,t,s.d/1000);gates(t);
 if(!settings.motion){if(mode==='running'){trail.push({x:X,y:s.y/1000,life:.45});if(trail.length>18)trail.shift()}for(let i=0;i<trail.length;i++){const p=trail[i];p.x-=delta*(s.training?110:150);p.life-=delta;ctx.globalAlpha=Math.max(0,p.life/.45)*.37;ellipse(p.x-12,p.y+6,Math.max(1,p.life*8),2.4,'#73edff')}trail=trail.filter(p=>p.life>0);ctx.globalAlpha=1}
 if(mode!=='result'||finishFlash>.1)saucer(X,s.y/1000,Math.max(-.28,Math.min(.37,s.vy/36000)),.8,s.boost,t);
 for(const p of fx){p.life-=delta;p.x+=p.vx*delta;p.y+=p.vy*delta;ctx.globalAlpha=Math.max(0,p.life)*.9;ellipse(p.x,p.y,1.7,1.7,p.color)}ctx.globalAlpha=1;fx=fx.filter(p=>p.life>0);
 if(sectorFlash>0){sectorFlash-=delta;ctx.globalAlpha=Math.min(1,sectorFlash);rect(56,H*.43,W-112,67,'#071623d9',8,'#7dd9e5');ctx.textAlign='center';ctx.fillStyle='#d9faff';ctx.font='bold 12px system-ui';ctx.fillText('SECTOR '+String(sector+1).padStart(2,'0')+' UNLOCKED',W/2,H*.43+21);ctx.font='bold 23px system-ui';ctx.fillText(names[sector],W/2,H*.43+47);ctx.globalAlpha=1}
 if(finishFlash>0){finishFlash-=delta;ctx.globalAlpha=Math.max(0,finishFlash)*.5;ctx.fillStyle='#b9faff';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
}
function hud(){if(!s)return;setText('distance',number(C.distance(s)));setText('gates',s.gates);setText('sectorLabel',String(C.sector(s)+1).padStart(2,'0')+' / '+names[C.sector(s)]);setText('hudBest',number(s.training?stats.training:stats.best)+' m');show('hint',s.tick<135)}
function overlay(title,copy,children=[]){previousFocus=document.activeElement;const card=$('overlayCard');card.replaceChildren(tag('span','ESCAPE EARTH','flight-mode'),tag('h2',title));if(copy)card.append(tag('p',copy));card.append(...children);show('overlay',true);card.querySelector('button')?.focus()}
function closeOverlay(){show('overlay',false);previousFocus?.focus?.({preventScroll:true})}
function begin(training=false,session=null){s=C.create(session?.seed||seed(),training);rankSession=session;mode='running';tap=true;acc=0;lastTime=performance.now();fx=[];trail=[];previousSector=0;sectorFlash=0;finishFlash=0;closeOverlay();document.body.classList.add('flight-active');show('titleScreen',false);show('hud',true);film();audioReady();sound('start');ambience(true);hud();$('viewport').focus({preventScroll:true});}
function title(){s=null;rankSession=null;mode='title';tap=false;fx=[];trail=[];acc=0;ambience(false);document.body.classList.remove('flight-active');closeOverlay();show('titleScreen',true);show('hud',false);show('hint',false);film();updateStats();$('launch').focus({preventScroll:true})}
function pause(){if(mode!=='running')return;mode='paused';tap=false;ambience(false);overlay('Flight paused','The craft is holding its position.',[button('▶ Resume flight',()=>{closeOverlay();mode='running';acc=0;lastTime=performance.now();$('viewport').focus({preventScroll:true});audioReady();ambience(true)},'primary'),button('Return to launch screen',title)])}
function finish(){mode='result';tap=false;ambience(false);sound('crash');vibrate(70);particles(X,s.y/1000,25,'#81e8fa');finishFlash=.3;
 const m=C.distance(s),k=s.training?'training':'best',record=m>stats[k];stats[k]=Math.max(m,stats[k]);stats.runs++;save('dd_uap_stats_v1',stats);updateStats();
 const d=tag('div',number(m)+' m','result-distance'),a=tag('div',undefined,'stat-line');const left=tag('span','Gates cleared'),right=tag('span','Sector');left.append(tag('b',String(s.gates)));right.append(tag('b',names[C.sector(s)]));a.append(left,right);
 const note=tag('p',rankSession?'Verifying this ranked flight…':record?'New personal best!':'Distance saved on this device.','flight-status');note.id='resultStatus';
 overlay(record?'New record!':s.reason==='mission complete'?'Mission complete!':'Signal lost',s.reason==='obstacle'?'You clipped a scanner gate.':s.reason==='boundary'?'You left the flight corridor.':'You reached the maximum mission duration.',[d,a,note,button(rankSession?'Fly ranked again':'▶ Fly again',()=>rankSession?requestRanked():begin(settings.training),'primary'),button('Return to launch screen',title)]);
 if(rankSession)submitRanked(s,rankSession,note);
}
function tick(now){const delta=Math.min(.12,Math.max(0,(now-lastTime)/1000||0));lastTime=now;
 if(mode==='running'){acc+=delta;let loops=0;while(acc>=1/C.FPS&&loops++<5){const last=s.gates;C.step(s,tap);tap=false;acc-=1/C.FPS;if(s.boost){sound('boost');particles(X-10,s.y/1000+5,3,'#63cdeb')}if(s.gates>last){sound('gate');vibrate(15);particles(X,s.y/1000,9,'#ffe3ab')}if(C.sector(s)>previousSector){previousSector=C.sector(s);sectorFlash=2.5;sound('sector')}if(s.crashed){finish();break}}hud()}
 render(delta);requestAnimationFrame(tick)
}
function boost(){if(mode==='running'){tap=true;audioReady()}}
$('viewport').addEventListener('pointerdown',e=>{if(mode==='running'&&!e.target.closest('button,input,a')){e.preventDefault();boost()}},{passive:false});
window.addEventListener('keydown',e=>{if(e.key==='Tab'&&!$('overlay').hidden){const list=[...$('overlayCard').querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]')];if(list.length){const i=list.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();list.at(-1).focus()}else if(!e.shiftKey&&(i<0||i===list.length-1)){e.preventDefault();list[0].focus()}}return}if((e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')&&mode==='running'&&!e.target.closest('button,input,select')){e.preventDefault();if(!e.repeat)boost()}else if(e.key==='Escape'){if(mode==='running')pause();else if(mode==='paused'){$('overlayCard').querySelector('button')?.click()}else if(mode==='title'&&!$('overlay').hidden)closeOverlay()}});
window.addEventListener('blur',()=>{if(mode==='running')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='running')pause();film()});
$('pause').onclick=pause;$('launch').onclick=()=>begin(settings.training);$('ranked').onclick=requestRanked;
$('options').onclick=()=>{const rows=[];for(const [key,label] of [['sound','Sound effects'],['music','Ambient engine tone'],['video','Cinematic menu loop'],['motion','Reduce motion / effects'],['training','Training mode · wider gaps'],['haptics','Touch vibration']]){const row=tag('label',label,'setting'),inp=document.createElement('input');inp.type='checkbox';inp.checked=settings[key];inp.setAttribute('aria-label',label);inp.onchange=()=>{settings[key]=inp.checked;save('dd_uap_settings_v1',settings);updateStats();film();audioReady()};row.append(inp);rows.push(row)}overlay('Flight options','Training is local-only. Ranked flights always use standard physics.',[...rows,button('Done',closeOverlay,'primary')])};
$('how').onclick=()=>overlay('How to fly','Tap anywhere in the game field, or press Space / ↑ / W, to pulse upward. Release and gravity pulls you down. Fly through the illuminated gaps, stay inside the corridor and survive as long as possible.',[tag('p','The gaps shrink and the craft speeds up. Five gates unlock each new cinematic sector. Training mode is more forgiving.'),button('Ready for takeoff',closeOverlay,'primary')]);
$('leaderLink').onclick=()=>{$('leaderboard').scrollIntoView({behavior:settings.motion?'instant':'smooth',block:'start'});$('refreshRanks').focus({preventScroll:true})};
// Board uses the same signed-in browser account as Disclosure Desk. Only public display names are ranked.
// Never send local records or a score claimed by the browser; submit replay input ticks only.
const db=window.supabase?.createClient('https://omqxizswzcwgzqaczlhe.supabase.co','sb_publishable_ed7rP98Oi1_NYNd9hKDFgQ_FC3lan_X',{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
async function rpc(name,args={}){if(!db)throw Error('Rankings unavailable. Local flight still works.');const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message||'Rankings unavailable');return data}
async function profile(){if(!db)return;try{const p=await rpc('dd_arcade_pilot_v1');profileReady=p?.eligible===true;memberName=typeof p?.name==='string'?p.name:'';show('hideScores',p?.visible===true);setText('profileLink',profileReady?'Manage public profile':'Sign in / set public name')}catch{profileReady=false;memberName=''}}
async function board(){const ver=++rankVersion;status('rankStatus','Connecting to flight control…');$('ranks').replaceChildren();try{const rows=await rpc('dd_arcade_ranks_v1',{p_period:period});if(ver!==rankVersion)return;if(!Array.isArray(rows))throw Error('Invalid rankings response');if(!rows.length){status('rankStatus','No ranked flights yet. Be the first!');return}status('rankStatus','Live rankings · '+(period==='daily'?'UTC today':period==='weekly'?'Last 7 UTC days':'All time'));for(let i=0;i<Math.min(rows.length,20);i++){const r=rows[i];if(typeof r.name!=='string'||!Number.isInteger(r.distance)||r.distance<0)continue;const li=tag('li');li.append(tag('span',String(i+1)),tag('strong',r.name),tag('b',number(r.distance)+' m'));$('ranks').append(li)}}catch{if(ver===rankVersion)status('rankStatus','Leaderboard unavailable. Local flight still works.',true)}}
document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{period=b.dataset.period;document.querySelectorAll('[data-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));board()});
$('refreshRanks').onclick=()=>{board();profile()};$('hideScores').onclick=async()=>{if(!confirm('Hide your name and scores from the public arcade rankings? Your local best will remain.'))return;try{await rpc('dd_arcade_hide_v1');profile();board()}catch{status('rankStatus','Unable to hide scores right now. Please retry.',true)}};
async function requestRanked(){
 if(rankPending)return;rankPending=true;$('ranked').disabled=true;$('launch').disabled=true;audioReady();
 try{await profile();if(!profileReady){title();overlay('Join the rankings','Sign in to your Disclosure Desk account and enable a public profile name. You can play locally without an account.',[button('Play locally',()=>begin(settings.training),'primary'),button('Go to profile',()=>location.assign('/?dd_tab=profilePage')),button('Cancel',closeOverlay)]);return}
 // Explicit choice explains publication before a ticket is created.
 overlay('Ranked flight','Your public profile name ('+memberName+') and verified distance will appear on the leaderboard. You can hide your scores any time.',[button('Agree & launch',async()=>{const b=$('overlayCard').querySelector('button');b.disabled=true;try{const r=await rpc('dd_arcade_start_v1');if(!b.isConnected||$('overlay').hidden)return;if(typeof r?.ticket!=='string'||!Number.isInteger(r.seed))throw Error('Flight control returned an invalid ticket');begin(false,{ticket:r.ticket,seed:r.seed})}catch{if(!b.isConnected||$('overlay').hidden)return;overlay('Ranked flight unavailable','The scoreboard could be offline or a recent ticket is still active. You can still play locally.',[button('Launch locally',()=>begin(settings.training),'primary'),button('Back to launch',title)])}},'primary'),button('Cancel',title)]);
 }finally{rankPending=false;$('ranked').disabled=false;$('launch').disabled=false}
}
async function submitRanked(run,session,note){try{const r=await rpc('dd_arcade_submit_v1',{p_ticket:session.ticket,p_taps:run.taps,p_tick:run.tick});if(!r?.accepted||r.distance!==C.distance(run))throw Error('Verification failed');note.textContent='Verified ranked score · '+number(r.distance)+' m';board();profile()}catch{note.textContent='Score not submitted. Local personal best is saved.'}}
db?.auth.onAuthStateChange(()=>{setTimeout(profile,0)});profile();board();window.addEventListener('online',()=>{profile();board()});
updateStats();film();requestAnimationFrame(tick);
})();
