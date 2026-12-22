import Phaser from 'phaser';
import { makeKid } from './kid.js';
import { play } from './minigames.js';
import { drawRoom } from './room.js';

const $ = id => document.getElementById(id);
let state, scene, busy=true, muted=false, audio, run=0, activeActivity=false, actionCount=0;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const hhmm=m=>{const h=Math.floor(m/60)%24;return `${(h+11)%12+1}:${String(m%60).padStart(2,'0')} ${h<12?'AM':'PM'}`};
const newState=()=>({clock:480,energy:75,stress:30,assignment:0,exam:0,group:0,history:[],rests:0,seen:[],coffeeUntil:0,over:false});

// Where to stand for each object, then its label.
const SPOTS={laptop:[150,250,'work on the assignment'],books:[288,232,'revise for the exam'],group:[380,240,'work on the group project'],
  coffee:[424,268,'make coffee'],bed:[520,294,'take a nap'],phone:[585,340,'check your phone']};

const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function beep(notes,type='square'){
  if(muted)return;
  audio ||= new AudioContext();
  notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.09;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.16)});
}

function modal(html,cls=''){activeActivity=false;$('modal').className=cls;$('modal').innerHTML=`<div class="card ${cls}">${html}</div>`}
function activityModal(html){activeActivity=true;$('modal').className='';$('modal').innerHTML=html}
function closeModal(){activeActivity=false;$('modal').className='hide';busy=false}

// name, outline box [x,y,w,h], label position
const TAGS={laptop:['Assignment',[90,108,70,64],[125,104]],books:['Exam prep',[205,91,166,124],[288,104]],group:['Group project',[385,137,68,48],[419,132]],
  coffee:['Coffee',[403,206,42,49],[424,200]],bed:['Nap',[455,190,148,92],[520,184]],phone:['Phone',[589,270,42,75],[610,262]]};

const DECOR=[[216,62,62,28,'The fish blows a bubble. You feel a bit calmer.',3],[104,36,50,58,'The city looks busy. You are not the only one with deadlines.'],
  [390,36,60,88,'That convention was fun. Back when you had free weekends.'],[8,34,48,176,'You peek into the hallway. Your flatmate is microwaving something.'],
  [308,52,40,38,'You water the plant. One responsibility handled.'],[488,32,92,32,'Your shelf monster believes in you.']];

function walk(x,y,id){if(busy||activeActivity)return;if(id==='phone'&&ringing)return answer();scene.goal={x,y,id}}

let ringing=0,buzz;

function stopRing(){ringing=0;buzz?.stop();if(scene?.phone){scene.phone.x=610;scene.screen.fillColor=0x05050a;scene.bzz.setVisible(false)}}

function startRing(){
  ringing=15;scene.screen.fillColor=0xffffff;scene.bzz.setVisible(true);
  buzz=scene.tweens.add({targets:scene.phone,x:{from:607,to:613},duration:50,yoyo:true,repeat:-1});
  notify('Your phone is buzzing! Click it.');
}

function answer(){
  stopRing();busy=true;scene.goal=null;
  const mate=state.team?.mates[Math.random()*3|0].name||'Rohan';
  const msg=nextMessage(),mum=msg.from==='mom';
  state.used.push(msg.text);state.texts=(state.texts||0)+1;
  const have=msg.need===undefined?null:state.group>=msg.need;
  const replies=mum?[['Yes, Mom',-4,0,'"Good. Proud of you."'],['No, Mom',-3,8,'She insists. You grab a quick snack.'],['Ignore',6,0,'She will call again. You know she will.']]
    :[['Yes',have===null?-2:have?-6:8,0,have===false?'You said yes. It is not true. Now you feel guilty.':'"Great!" One less worry.'],['No',have===null?3:4,0,'"Okay, but please hurry." At least you were honest.'],['Ignore',7,0,'More messages arrive. You feel them.']];
  modal(`<div class="msg"><h3>${esc(mum?'Mom':mate)}</h3><p>${esc(msg.text)}</p></div>${replies.map((r,i)=>`<button data-r="${i}">${r[0]}</button>`).join('')}`,'phone');
  document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const [,stress,energy,line]=replies[+b.dataset.r];state.stress=clamp(state.stress+stress);state.energy=clamp(state.energy+energy);state.nextRing=state.clock+45;closeModal();hud();notify(line);if(state.stress>=100)return finish();if(!mum&&state.group<100)startLabel(true)});
}

const LOCAL=[['friend','Are you done with the project?',100],['friend',"I'm depending on you. Is your part ready?",100],['mom','Did you have lunch?'],['friend','Can you check the slides tonight?'],['mom','Did you sleep well yesterday?'],['friend','Did you find any good sources?',33],['mom','Did you drink enough water today?'],['friend','Is our report halfway there?',67],['mom','Will you call your grandmother today?'],['friend','Are you free for a quick team call?'],['mom','Did you have dinner?']].map(([from,text,need])=>({from,text,need}));

// Mum first, then the group project, then fresh AI messages, then presets. Never repeats.
function nextMessage(){
  const first=[{from:'mom',text:'Did you have breakfast?'},{from:'friend',text:'Did you start the group project?',need:1}];
  return [...first,...(state.fresh||[]),...LOCAL].find(m=>!state.used.includes(m.text));
}

function startLabel(on){scene.startTag?.setVisible(on)}

// One game minute passes each second while you are in the room or playing.
setInterval(()=>{
  if(!state||state.ended||state.napping||!(activeActivity||$('modal').classList.contains('hide')))return;
  state.clock++;hud();

  // The day now ends at 11:00 PM.
  if(state.clock>=1380){state.over=true;window.activityCancel?.();finish();return}

  if($('deadline').className==='urgent')beep([state.clock%2?1200:900],'sine');

  if(ringing){beep([180,180]);if(!--ringing){stopRing();state.stress=clamp(state.stress+4);state.nextRing=state.clock+45;notify('You missed a message. It nags at you.')}}
  else if(!busy&&!activeActivity&&state.clock>=(state.nextRing??=510)){state.used??=[];if(nextMessage())startRing()}
},1000);

function decorate(sc){
  for(const [id,[name,[x,y,w,h],[tx,ty]]] of Object.entries(TAGS)){
    const zone=sc.add.rectangle(x,y,w,h,0xffffff,.001).setOrigin(0).setStrokeStyle(1,0xffd36b,.7).setInteractive({useHandCursor:true});
    const tag=sc.add.text(tx,ty,name,{fontFamily:'monospace',fontSize:'10px',color:'#fff6e0',backgroundColor:'#2a0c28',padding:{x:4,y:2},resolution:3}).setOrigin(.5,1).setDepth(20).setInteractive({useHandCursor:true});
    sc.tweens.add({targets:tag,y:ty-3,duration:900,yoyo:true,repeat:-1});
    for(const o of [zone,tag]){o.on('pointerdown',()=>walk(SPOTS[id][0],SPOTS[id][1],id));o.on('pointerover',()=>zone.setStrokeStyle(2,0xffffff,1));o.on('pointerout',()=>zone.setStrokeStyle(1,0xffd36b,.7))}
  }

  for(const [x,y,w,h,line,calm] of DECOR){
    const zone=sc.add.rectangle(x,y,w,h,0xffffff,.001).setOrigin(0).setInteractive({useHandCursor:true});
    zone.on('pointerover',()=>zone.setStrokeStyle(1,0x8fd3c8));zone.on('pointerout',()=>zone.setStrokeStyle());
    zone.on('pointerdown',()=>{if(busy)return;notify(line);beep([700,900],'triangle');
      if(calm&&!state.petted){state.petted=true;state.stress=clamp(state.stress-calm);hud()}
      const spark=sc.add.text(x+w/2,y+h/2,'*',{fontSize:'20px',color:'#ffd36b'}).setOrigin(.5).setDepth(21);
      sc.tweens.add({targets:spark,y:spark.y-26,alpha:0,angle:180,duration:800,onComplete:()=>spark.destroy()})});
  }

  sc.screen=sc.add.rectangle(0,0,12,19,0x05050a);
  sc.bzz=sc.add.text(0,-16,'bzz!',{fontFamily:'monospace',fontSize:'10px',color:'#ffd36b',resolution:3}).setOrigin(.5,1).setVisible(false);
  sc.phone=sc.add.container(610,286,[sc.add.rectangle(0,0,16,25,0x6d6a80),sc.screen,sc.bzz]).setDepth(19).setSize(30,34).setInteractive({useHandCursor:true});
  sc.phone.on('pointerdown',()=>walk(SPOTS.phone[0],SPOTS.phone[1],'phone'));

  sc.startTag=sc.add.text(575,240,'Start group project',{fontFamily:'monospace',fontSize:'10px',color:'#17142b',backgroundColor:'#ffd36b',padding:{x:5,y:3},resolution:3}).setOrigin(.5,1).setDepth(22).setVisible(false).setInteractive({useHandCursor:true});
  sc.startTag.on('pointerdown',()=>walk(SPOTS.group[0],SPOTS.group[1],'group'));
  sc.tweens.add({targets:sc.startTag,y:234,duration:600,yoyo:true,repeat:-1});

  const fish=sc.add.triangle(230,76,0,0,9,4,0,8,0xffd36b);
  sc.tweens.add({targets:fish,x:266,duration:2600,yoyo:true,repeat:-1,onYoyo:()=>fish.setAngle(180),onRepeat:()=>fish.setAngle(0)});

  sc.input.on('pointerdown',(p,over)=>{if(!over.length&&p.y>222)walk(Phaser.Math.Clamp(p.x,24,440),p.y)});
}

class Bedroom extends Phaser.Scene{
  create(){
    scene=this;makeKid(this);drawRoom(this);this.add.image(0,0,'room').setOrigin(0);
    this.kid=this.add.sprite(320,310,'down0').setOrigin(.5,1).setScale(3).setDepth(10);
    this.face='down';this.goal=null;decorate(this);
    this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT',false);
  }

  update(_,dt){
    if(busy||activeActivity)return;
    const k=this.kid, keys=this.keys;
    let dx=(keys.D.isDown||keys.RIGHT.isDown)-(keys.A.isDown||keys.LEFT.isDown);
    let dy=(keys.S.isDown||keys.DOWN.isDown)-(keys.W.isDown||keys.UP.isDown);
    if(dx&&dy){dx*=.707;dy*=.707}
    if(dx||dy)this.goal=null;
    else if(this.goal){
      const gx=this.goal.x-k.x,gy=this.goal.y-k.y,len=Math.hypot(gx,gy),step=dt*.14;
      if(len<=step){const {id}=this.goal;k.setPosition(this.goal.x,this.goal.y);this.goal=null;k.anims.stop();k.setTexture(this.face+'0');if(id)interact(id);return}
      k.x+=gx/len*step;k.y+=gy/len*step;
      this.face=Math.abs(gx)>Math.abs(gy)?'side':gy<0?'up':'down';
      k.setFlipX(this.face==='side'&&gx>0).play(this.face,true);return;
    }

    if(dx||dy){
      const nx=k.x+dx*dt*.09,ny=k.y+dy*dt*.09;
      if(canStand(nx,k.y))k.x=nx;if(canStand(k.x,ny))k.y=ny;
      const dir=Math.abs(dx)>Math.abs(dy)?'side':dy<0?'up':'down';
      k.setFlipX(dir==='side'&&dx>0);
      k.play(dir,true);this.face=dir;
    }else if(k.anims.isPlaying){k.anims.stop();k.setTexture(this.face+'0')}
    k.setDepth(10);

    let nearest=null,best=45;
    for(const [id,[x,y]] of Object.entries(SPOTS)){const d=Math.hypot(k.x-x,k.y-y);if(d<best){best=d;nearest=id}}
    if(nearest){
      $('prompt').innerHTML=`<span>Press <strong>Enter</strong> or <strong>E</strong> to ${SPOTS[nearest][2]} </span>`;
      this.near=nearest;
    }else{$('prompt').textContent='Walk with arrows or WASD, or click a label';this.near=null}
  }
}

function canStand(x,y){return x>=24&&x<=616&&y>=222&&y<=352&&!(x>446&&y<282)}

function hud(){
  // 8 AM to 11 PM = 15 hours = 900 minutes.
  const left=Math.max(0,1380-state.clock);

  if(state.clock>=1200&&state.assignment<100&&!state.missed){
    state.missed=true;
    state.stress=clamp(state.stress+18);
    notify('8:00 PM. The assignment portal has closed.');
    beep([300,220,150]);
    if(activeActivity&&state.current==='laptop')window.activityCancel?.()
  }

  const due=1200-state.clock,urgent=state.assignment<100&&due>0&&due<=120;
  $('deadline').className=urgent?'urgent':'';
  $('deadline').textContent=state.assignment>=100?'Assignment submitted.':state.missed?'Assignment deadline missed.':`${urgent?'Hurry! ':''}Assignment due 8:00 PM (${Math.floor(due/60)}h ${due%60}m left). Project due 10:00 PM.`;

  $('clock').textContent=hhmm(state.clock);
  $('timeLeft').textContent=`${(left/60).toFixed(1)}h`;
  $('timeBar').style.width=`${left/9}%`;

  $('energyValue').textContent=state.energy;$('energyBar').style.width=`${state.energy}%`;
  $('stressValue').textContent=state.stress;$('stressBar').style.width=`${state.stress}%`;

  const cards=[['Assignment','assignment'],['Exam preparation','exam'],['Group project','group']];
  $('progress').innerHTML=cards.map(([name,key])=>{const v=state[key],targets=[33,67,100],done=targets.filter(x=>v>=x).length;return `<div class="task-card"><div class="task-title"><span>${name}</span><b>${v}%</b></div><div class="task-track"><i style="width:${v}%"></i></div><div class="stage-dots">${targets.map((x,i)=>`<span class="${v>=x?'done':''}"></span>`).join('')}</div></div>`}).join('');
}

function notify(text){$('notification').textContent=text;if(state){state.history.push({at:hhmm(state.clock),note:text});if(state.history.length>30)state.history.shift()}}

function aiStatus(live){$('ai').textContent=live?'AI: live':'AI: offline, using presets';$('ai').className=live?'live':''}
window.aiStatus=aiStatus;

async function askAI(kind,data){
  try{const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,data}),signal:AbortSignal.timeout(9000)});const j=r.ok?await r.json():null;aiStatus(!!j);return j}catch{aiStatus(false);return null}
}

async function loadMessages(mine){
  const j=await askAI('phone',{day:'the busiest day of term'});
  if(mine===run&&Array.isArray(j?.messages))state.fresh=j.messages.filter(m=>m?.text).map(m=>({from:m.from==='mom'?'mom':'friend',text:String(m.text).slice(0,90)}));
}

const RULES=`<ol class="rules">
<li>Walk with the arrow keys or WASD, or click a label in the room.</li>
<li>Press Enter or E next to something to use it.</li>
<li>Clear all three levels of the assignment, exam prep and group project.</li>
<li>Submit the assignment by 8:00 PM. The day ends at 11:00 PM.</li>
<li>Recharge your energy with a nap or coffee before it runs out, so you can finish everything in time.</li>
<li>Beware: a third cup of coffee will crash your energy.</li>
<li>Answer your phone, and press Esc to leave a game.</li></ol>`;

function title(){
  busy=true;
  modal(`<div class="title-card"><h1>The Overwhelmed Student</h1><div class="art-window"></div><p>One day, one bedroom, and three responsibilities competing for your attention.</p><div class="tutorial">${RULES}</div><button id="start">Start the day</button></div>`,'title');
  $('start').onclick=()=>{run++;state=newState();state.used=[];scene.goal=null;busy=false;scene.kid.setPosition(320,310);hud();closeModal();startLabel(false);loadMessages(run);notify('You wake at 8:00 AM. The deadlines feel very real.');beep([392,523])};
}

async function interact(id){
  if(busy||activeActivity)return;
  if(id==='phone'&&ringing)return answer();
  if(id==='laptop'&&state.missed){notify('The portal closed at 8:00 PM.');return}
  if(id==='laptop'||id==='books'||id==='group')return academic(id);
  if(id==='bed')nap();
  if(id==='coffee')coffee();
  if(id==='phone')phone();
}

function nextStage(key){if(state[key]<33)return 1;if(state[key]<67)return 2;if(state[key]<100)return 3;return 0}

async function academic(id){
  const key=id==='laptop'?'assignment':id==='books'?'exam':'group',level=nextStage(key);
  if(!level){notify(`${key==='exam'?'Exam preparation':key==='assignment'?'Assignment':'Group project'} is complete.`);return}
  busy=true;state.current=id;if(id==='group')startLabel(false);
  const score=await play(key,level,activityModal,beep,state);
  if(state.over)return;
  busy=false;
  if(score===null){closeModal();return}
  const targets=[33,67,100],target=targets[level-1];state[key]=Math.max(state[key],target);
  state.clock+=level===1?45:level===2?60:75;state.energy=clamp(state.energy-(6+level*3));state.stress=clamp(state.stress-(score>.8?8:3)+level);
  closeModal();hud();notify(`${key==='exam'?'Exam preparation':key==='assignment'?'Assignment':'Group project'} level ${level} complete: ${state[key]}%.`);
  checkEnd();
  if(!state.ended)celebrate(id,level);
}

function celebrate(id,level){
  busy=true;beep([523,659,784,1047],'triangle');
  const bits=Array.from({length:60},(_,i)=>`<i class="confetti" style="left:${Math.random()*100}%;background:${['#ffd36b','#e0435c','#8fd3c8','#b65ad0'][i%4]};animation-delay:${Math.random()*.6}s"></i>`).join('');
  modal(`${bits}<h1>${level<3?`Level ${level} complete!`:'Task complete!'}</h1><p>${level<3?`Next up: level ${level+1} of 3.`:'That bar is full. Nice work.'}</p><button id="next">${level<3?'Next level':'Back to room'}</button>${level<3?'<button id="rest">Take a break</button>':''}`,'celebrate');
  $('next').onclick=()=>{closeModal();if(level<3)academic(id)};
  if($('rest'))$('rest').onclick=closeModal;
  $('next').focus();
}

function nap(){
  busy=true;
  modal(`<h2>Take a nap</h2><p>Choose a duration. Longer rest restores more energy but costs the day.</p><button data-min="30">30 minutes · +18 energy</button><button data-min="60">60 minutes · +32 energy</button><button data-min="90">90 minutes · +45 energy</button><button id="cancelNap">Cancel</button>`,'activity');
  document.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{const m=+b.dataset.min,restore=m===30?18:m===60?32:45;sleep(m,restore)});
  $('cancelNap').onclick=()=>closeModal();
}

function sleep(m,restore){
  closeModal();busy=true;state.napping=true;stopRing();
  const k=scene.kid,back=[k.x,k.y];k.anims.stop();k.setTexture('down0').setFlipX(false).setPosition(490,208).setAngle(90);
  const dim=scene.add.rectangle(0,0,640,360,0x0b0830,.55).setOrigin(0).setDepth(9);
  const z=[0,1,2].map(i=>{const t=scene.add.text(580,190,'Z',{fontSize:`${16+i*5}px`,color:'#fff6e0'}).setDepth(30).setAlpha(0);scene.tweens.add({targets:t,x:610,y:110,alpha:{from:1,to:0},duration:1500,delay:i*400,repeat:1});return t});
  const from=state.clock;
  scene.tweens.addCounter({from:0,to:m,duration:3500,onUpdate:tw=>$('clock').textContent=hhmm(from+Math.round(tw.getValue())),onComplete:()=>{
    [dim,...z].forEach(o=>o.destroy());k.setAngle(0).setPosition(...back);state.napping=false;busy=false;
    state.clock+=m;state.energy=clamp(state.energy+restore);state.stress=clamp(state.stress-10);state.rests++;hud();notify(`You slept ${m} minutes. Energy restored.`);beep([523,784]);checkEnd()}});
}

function coffee(){
  busy=true;activityModal('');
  modal(`<h2>Make coffee</h2><p><strong>Cups today: ${state.coffees||0}. A third cup will crash your energy.</strong></p><p>Press the pour button when the meter is inside the gold band.</p><div class="meter-track"><i id="coffeeMarker" style="width:8%;background:#ffd36b"></i></div><button id="pour">Pour</button><button id="coffeeCancel">Cancel</button>`);
  let pos=0,dir=1,raf;
  const move=()=>{pos+=dir*2;if(pos>=92||pos<=0)dir*=-1;if(!$('coffeeMarker'))return;$('coffeeMarker').style.width=(8+pos*.84)+'%';raf=requestAnimationFrame(move)};
  raf=requestAnimationFrame(move);
  $('pour').onclick=()=>{cancelAnimationFrame(raf);const success=pos>38&&pos<62;state.clock+=15;state.energy=clamp(state.energy+(success?18:8));state.stress=clamp(state.stress+(success?4:8));state.coffees=(state.coffees||0)+1;const crash=state.coffees>=3;
  modal(`<div class="mugbox ${crash?'crash':''}"><b class="stream"></b><div class="mug"><i></i></div><s>~ ~ ~</s></div><h2>${crash?'Too much... the room is spinning':'Sip...'}</h2>`,'anim');beep(crash?[500,400,300,200]:[300,360,420]);
  setTimeout(()=>{if(crash){state.energy=5;state.stress=clamp(state.stress+10)}closeModal();hud();notify(crash?'Too much coffee! Your energy has crashed. Take a nap.':success?'A clean pour gives you a boost.':'Coffee helps, but you feel jittery.');if(crash){scene.cameras.main.shake(500,.012);beep([300,200,120])}checkEnd()},2200)};
  $('coffeeCancel').onclick=()=>{cancelAnimationFrame(raf);closeModal()};
}

function phone(){
  busy=true;
  modal(`<h2>Check the notifications</h2><p>Dismiss notifications quickly, or keep scrolling and lose the evening.</p><div id="phoneFeed" class="choice-list"></div><button id="phoneStop">Put it down</button>`);
  const items=['Group chat: 47 unread','Mum: call when free','Campus sale: flash discount','A video you “have to see”'];
  $('phoneFeed').innerHTML=items.map(x=>`<button>${x}</button>`).join('');
  let taps=0;document.querySelectorAll('#phoneFeed button').forEach(b=>b.onclick=()=>{if(b.disabled)return;b.disabled=true;taps++});
  $('phoneStop').onclick=()=>{state.clock+=20+taps*5;state.stress=clamp(state.stress+(taps>2?10:3));state.energy=clamp(state.energy+(taps>2?-4:2));closeModal();hud();notify(taps>2?'The feed pulled you in. You lost time and gained noise.':'You checked enough and put the phone down.');checkEnd()};
}

function checkEnd(){
  state.over=state.clock>=1440||state.energy<=0||state.stress>=100;
  if(state.over||state.clock>=1380||(state.assignment===100&&state.exam===100&&state.group===100))return finish();
}

async function finish(){
  if(state.ended)return;state.ended=true;state.over=true;stopRing();
  busy=true;
  const complete=state.assignment===100&&state.exam===100&&state.group===100;
  let heading,copy;
  if((state.energy<=8||state.stress>=85)&&state.assignment+state.exam+state.group>=100){heading='Burnout';copy='You carried too much without recovery. The day ends, but the weight follows you.'}
  else if(!complete){heading='Deadline Disaster';copy='Not everything was finished. Tomorrow may be kinder if tonight becomes a plan.'}
  else if(state.rests>0&&state.stress<60){heading='Balanced Student';copy='Your work is finished. The work got done, and you protected enough of yourself to still feel like a person.'}
  else{heading='Academic Achiever';copy='Your work is finished. Every responsibility was met. It came at a cost, but the day is conquered.'}
  modal(`<h1>${heading}</h1><p>${copy}</p><div id="reflection"><p>Preparing reflection...</p></div><button id="again">Play again</button>`,'end');
  $('again').onclick=title;
  const r=await aiReflect();aiStatus(!r.offline);
  if($('reflection'))$('reflection').innerHTML=r.map(x=>`<p>${x}</p>`).join('');
}

async function aiReflect(){
  try { const r=await fetch('/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'report',data:{...state,history:state.history}}),signal:AbortSignal.timeout(7000)}); if(r.ok){const j=await r.json();return [j.time,j.priorities,j.wellbeing,j.mistake,j.best,'Next attempt: '+(j.tips||[])[0]].filter(Boolean).map(esc)} } catch {}
  return Object.assign(['You reached '+hhmm(state.clock)+'.','Assignment '+state.assignment+'%, exam '+state.exam+'%, group '+state.group+'%.','You ended with '+state.energy+' energy and '+state.stress+' stress after '+state.rests+' rests.','Prioritise deadlines early, then protect recovery time.'],{offline:true});
}

window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(activeActivity&&window.activityCancel){window.activityCancel();closeModal();return}if(!$('modal').classList.contains('hide')){closeModal();return}}if(['Enter','e','E',' '].includes(e.key)&&!busy&&!activeActivity&&scene?.near){e.preventDefault();interact(scene.near)}});

$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'Sound off':'Sound on'};
$('help').onclick=()=>{busy=true;modal(`<h2>How to play</h2>${RULES}<button id="gotIt">Got it</button>`);$('gotIt').onclick=()=>closeModal()};

new Phaser.Game({type:Phaser.AUTO,parent:'game',width:640,height:360,pixelArt:true,backgroundColor:'#18142a',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:Bedroom,banner:false});

title();