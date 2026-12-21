import {Stage,makeLogo,phone} from './art.mjs';
import {Sound} from './sound.mjs';
import {Camera} from './camera.mjs';
import {clamp,mult,toss,moment,grade,charge,greenEdge,goldEdge,catchTime} from './rules.mjs';

const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
function read(k){try{return localStorage.getItem('yeet-'+k)}catch{return null}}
function save(k,v){try{localStorage.setItem('yeet-'+k,v)}catch{}}
const touch=new URLSearchParams(location.search).has("mobile")||matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<760;
const manual=touch?'touch':'keys',manualName=touch?'Use touch':'Use keyboard';
const snd=new Sound(),stage=new Stage($('scene'),$('sky'));
const cam=new Camera($('preview'),$('skeleton'),cameraError);
let mode='',state='home',record=Number(read('record'))||0,run,flight,start,contact,impactAt,result,pausedAt=null,buttonTime=0,held=null,noticeTimer,launchId=0,whenClosed=null;
let lastTick=0,flightTick=0,buffered=false,falling=false,draw={state},lastHand=null,decision=null;
const dialog=$('modal');
const rail=$('rail');
rail.style.setProperty('--green-at',greenEdge*100+'%');
rail.style.setProperty('--gold-at',goldEdge*100+'%');
makeLogo($('wordmark'));
if(touch){
 $('manual').querySelector('span').textContent='Play with touch';
 $('manual').querySelector('use').setAttribute('href','#touch');
 $('manual').classList.add('yellow');$('hands').classList.remove('yellow');
 $('manual').parentNode.prepend($('manual'));
}
function mute(value){
 snd.setMuted(value);save('mute',value?'1':'0');
 $('sound').querySelector('use').setAttribute('href',value?'#muted':'#volume');
 $('sound').title=value?'Enable sound':'Mute sound';
 $('sound').setAttribute('aria-label',$('sound').title);
}
mute(read('mute')==='1');
function label(id,t){const el=$(id);if(el.textContent!==t)el.textContent=t}
function prompt(t){if($('prompt').innerHTML!==t)$('prompt').innerHTML=t}
function note(t){clearTimeout(noticeTimer);label('notice',t);$('notice').hidden=false;noticeTimer=setTimeout(()=>$('notice').hidden=true,2600)}
function headsUp(){
 const playing=state!=='home';
 label('score',fmt(playing?run.pot:record));label('label',playing?'RUN':'BEST');
 $('goHome').hidden=!playing;
 document.querySelector('.trophy').style.display=playing?'none':'';
 $('round').textContent='Toss '+(run?.round||1)+' · '+mult(run?.round||1)+'×';
}
function setState(next){
 state=next;draw={state};$('game').dataset.state=state;$('game').dataset.mode=mode;
 $('menu').hidden=state!=='home';
 $('play').hidden=state!=='ready'&&state!=='flight';
 $('result').hidden=state!=='result';
 $('meters').hidden=state!=='flight';
 rail.hidden=state!=='flight';
 $('charge').hidden=true;
 $('camera').hidden=mode!=='hands'||!cam.active||state==='home';
 $('status').style.color='';$('notice').hidden=true;held=null;
 headsUp();
}
function resume(){
 if(pausedAt!==null){
   const d=performance.now()-pausedAt;
   if(state==='flight'){start+=d;flightTick+=d}
   if(state==='impact')impactAt+=d;
   pausedAt=null;
 }
}
function dismiss(act=true){
 const fn=whenClosed;whenClosed=null;
 if(dialog.open)dialog.close();
 resume();if(act)fn?.();
}
function popup(title,html,actions,exit=null){
 if(!dialog.open){pausedAt=performance.now();if(held)cancelHold();decision=null;snd.play('stop')}
 whenClosed=exit;
 label('popupTitle',title);$('message').innerHTML=html;
 const row=$('modalActions');row.replaceChildren();
 for(const [i,[name,action]] of actions.entries()){
  const b=document.createElement('button');b.className='box big'+(i?'':' yellow');b.textContent=name;
  b.onclick=()=>{dismiss(false);action?.()};row.appendChild(b);
 }
 if(!dialog.open)dialog.showModal();
 (row.firstElementChild||$('close')).focus({preventScroll:true});
}
dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
$('close').onclick=()=>dismiss();
dialog.addEventListener('click',e=>{
 const r=dialog.getBoundingClientRect();
 if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dismiss();
});
function rules(){
 const info=(mode==='hands'||!mode)?'<p><b>Webcam</b> · Set your phone down. Show an open palm, hold still, then flick your empty hand up. Make a fist to catch.</p>':'';
 const basic=mode==='hands'?'':'<p><b>Touch</b> · Keep your phone still. Swipe a finger up, then tap to catch.</p><p><b>Keyboard or mouse</b> · Hold Space or press and hold anywhere to charge. Release to throw. Press again to catch.</p>';
 popup('How to play',info+basic+'<p><b>Watch the arrow.</b> Catch on green or wait for gold to double the toss. Consecutive gold catches pay 3×, 4×, then 5×. Green resets the gold streak.</p><p><b>Bank or risk it.</b> Higher throws pay more. Each new toss raises the multiplier up to 10×. Miss and lose the unbanked run. Press B to bank after a catch.</p>',[[state==='home'?'Got it':'Resume',null]]);
}
function home(){
 launchId++;cam.stop();snd.play('stop');mode='';run=null;stage.bits=[];setState('home');
}
function leave(){
 if(state==='home')return;
 if((!run.pot&&state!=='flight')||(result==='bank'&&state==='result'))return home();
 popup('Leave this run?',run.pot?'<p>Your '+fmt(run.pot)+' unbanked points will be lost.</p>':'<p>This toss will end.</p>',[['Keep playing',null],['Main menu',home]]);
}
function setupHands(){
 popup('Play with hands','<p><b>Set your phone down.</b> Your webcam tracks one empty hand. Video stays on this device.</p><p>Show your open palm near chest height. Hold still until it turns green, then flick up within the frame.</p><p><b>Close your fist</b> when the arrow hits green or risk waiting for gold. Open your palm again to play another round.</p>',[['Enable webcam',startCamera],[manualName,()=>newRun(manual)]]);
}
async function startCamera(){
 const id=++launchId;
 function abort(){launchId++;cam.stop()}
 popup('Starting camera','<p>Allow camera access in your browser. The hand tracker may take a few seconds to load the first time.</p>',[[manualName,()=>{abort();newRun(manual)}],['Cancel',abort]],abort);
 try{
  const ok=await cam.start();
  if(!ok||id!==launchId)return;
  dismiss(false);newRun('hands');
 }catch(e){if(id===launchId)cameraError(e)}
}
function cameraError(e){
 const inRun=mode==='hands'&&state!=='home';
 launchId++;cam.stop();$('camera').hidden=true;
 const why=e.name==='NotAllowedError'?'Camera access was blocked. Allow it in your browser’s site settings or open the game in its own browser tab.':e.name==='NotFoundError'?'No webcam was found. Connect a camera or switch controls.':e.name==='NotReadableError'?'The camera may be in use. Close other apps using it and try again.':e.message==='lost'?'The camera disconnected. You can finish your run with the other controls.':e.message==='unavailable'?'This window cannot access a camera. Open the game in a separate browser tab or use the other controls.':'The hand tracker could not start. Try a current desktop browser with hardware acceleration enabled.';
 function fallback(){if(inRun)switchControls();else newRun(manual)}
 popup('Camera unavailable','<p>'+why+'</p>',[[manualName,fallback],inRun?['Main menu',home]:['Try again',startCamera]],inRun?fallback:null);
}
function switchControls(){
 launchId++;cam.stop();mode=manual;$('camera').hidden=true;$('game').dataset.mode=mode;
 if(state==='ready')ready();
 else if(state==='result'&&result==='caught')showStakes();
 else if(state==='flight')flightPrompt();
 note(touch?'Touch controls on':'Keyboard and mouse on');
}
function newRun(m){
 launchId++;mode=m;if(mode!=='hands')cam.stop();
 run={pot:0,round:1,bestHeight:0,catches:0,streak:0};
 ready();
}
function ready(){
 result=null;cam.g.reset();lastHand=null;setState('ready');snd.play('ready');
 if(mode==='hands'){
   label('camLabel','Looking for hand');label('status','Show your palm');
   prompt('Hold one <b>empty hand</b> open, then flick up.');
 }else if(mode==='touch'){
   label('status','Swipe up to toss');prompt('Keep your phone still. <b>Swipe up</b> with one finger, then tap on green.');
 }else{
   label('status','Hold Space');prompt('Release to throw. Press <b>Space</b> again to catch. Mouse works too.');
 }
}
function flightPrompt(){
 const action=mode==='hands'?'Make a fist':mode==='touch'?'Tap':'Press Space';
 if(rail.dataset.phase==='gold')prompt('<b>Gold catch +'+fmt(flight.gold)+'</b> · Last chance!');
 else if(rail.dataset.phase==='green')prompt('Catch +'+fmt(flight.base)+' or risk <b>+'+fmt(flight.gold)+'</b>.');
 else prompt('Watch the arrow. '+action+' on green or <b>'+flight.bonus+'× gold</b>.');
}
function launch(power){
 if(state!=='ready'||dialog.open)return;
 flight=toss(power,run.round,mode==='hands',run.streak);
 start=flightTick=performance.now();falling=buffered=false;

 setState('flight');snd.play('throw',flight.duration/2);
 rail.dataset.phase='wait';
 label('safePay','+'+fmt(flight.base));
 label('goldPay',flight.bonus+'× +'+fmt(flight.gold));
 flightPrompt();
 updateFlight(start);
}
function attemptCatch(t){
 if(state!=='flight'||dialog.open)return;
 // Use the key or camera timestamp. Match the maximum step in updateFlight
 // even if a press arrives during a stalled animation frame.
 const elapsed=(Math.min(t,flightTick+125)-start)/1000;
 // Honor the last visible gold frame if the next paint is a little late.
 const onGold=rail.dataset.phase==='gold'&&elapsed<=flight.closes+.05;
 const seconds=catchTime(flight,onGold?Math.min(elapsed,flight.closes):elapsed);
 if(seconds===null){
   // A premature tap costs no points. Require a fresh down edge to catch.
   if(mode==='hands')cam.g.reset();
   prompt(mode==='hands'?'Open your hand. Close on green.':mode==='touch'?'Wait for green, then tap again.':'Wait for green, then press <b>Space</b> again.');
   return;
 }
 if(seconds>elapsed){buffered=true;return}
 grab(buffered?flight.opens:seconds);
}
function grab(seconds){
 contact=grade(flight,seconds);
 contact.height=flight.height;
 contact.seconds=Math.min(seconds,flight.closes);
 run.bestHeight=Math.max(run.bestHeight,contact.height);
 impactAt=performance.now();setState('impact');
 draw={...moment(flight,seconds),state,visible:true};
 const hit=contact.caught;
 if(hit){
  run.pot+=contact.points;run.catches++;run.streak=contact.streak;
  draw.alt=draw.lift=0;draw.progress=1;draw.theta=-.1;draw.sprite='saved';
  snd.play(contact.late?'perfect':'catch');stage.burst(false,contact.late);
 }else{
  run.lost=run.pot;run.pot=0;snd.play('smash');stage.burst(true,true);draw.sprite='broken';
 }
 headsUp();
}
function updateFlight(t){
 // On a stalled tab, slow game time instead of skipping the catch cue.
 start+=Math.max(0,t-flightTick-125);flightTick=t;
 const elapsed=(t-start)/1000;
 if(buffered&&elapsed>=flight.opens)return grab(flight.opens);
 const f=moment(flight,elapsed);
 if(f.phase==='miss'){
   // Leave time for an input that was captured before the deadline.
   const wait=mode==='hands'?clamp(cam.latency+cam.rate+38,80,320):50;
   if((elapsed-flight.closes)*1000>wait)return grab(elapsed);
   rail.dataset.phase='miss';$('cursor').style.left='100%';
   label('status','');$('prompt').textContent='';
   return;
 }
 if(!falling&&f.progress>=.5){falling=true;snd.play('apex');snd.play('fall',flight.opens-elapsed)}
 if(rail.dataset.phase!==f.phase){
   rail.dataset.phase=f.phase;
   snd.play(f.late?'gold':'now');
   flightPrompt();
 }
 $('cursor').style.left=f.cursor*100+'%';
 const action=mode==='hands'?'Fist':mode==='touch'?'Tap':'Space';
 label('status',f.late?action+' for '+flight.bonus+'×!':f.hot?action+' now!':falling?'Get ready…':'Going up!');
 $('status').style.color=f.late?'var(--gold)':f.hot?'var(--green)':'';
 label('meters',falling?flight.height.toFixed(1)+' m peak':(f.alt*flight.height).toFixed(1)+' m');
 draw={state,...f};
}
function showStakes(){
 const next=toss(1,run.round+1,mode==='hands',run.streak);
 label('stakes',mult(next.round)+'× toss · '+next.bonus+'× gold · +'+fmt(next.gold)+' max');
}
function outcome(type){
 result=type;decision=null;cam.g.reset();setState('result');buttonTime=performance.now();
 $('result').dataset.outcome=type;
 const banked=type==='bank',drop=type==='drop';
 if(banked){run.newBest=run.pot>record;if(run.newBest){record=run.pot;save('record',String(record))}stage.burst(false,true);snd.play('bank')}
 draw.sprite=drop?'broken':'saved';
 label('headline',banked?'Banked!':drop?'Wrecked!':contact.late?'Gold catch!':'Caught!');
 $('headline').style.color=drop?'#ff6759':banked||contact.late?'var(--gold)':'var(--green)';
 const detail=drop?(run.lost?fmt(run.lost)+' points gone.':'Out of time!'):banked?(run.newBest?'New personal best!':'Best · '+fmt(record)+' pts'):'+'+fmt(contact.points)+' pts'+(contact.late?' · '+flight.bonus+'× gold bonus!':' · '+mult(run.round)+'× toss');
 label('subline',detail);
 let stats=[[banked?'Highest':'Height',(banked?run.bestHeight:contact.height).toFixed(1)+' m'],[banked?'Catches':'Airtime',banked?run.catches:contact.seconds.toFixed(2)+' s'],[banked?'Banked':drop?'Lost':'At risk',fmt(drop?run.lost:run.pot)]];
 $('numbers').innerHTML=stats.map(([name,value])=>'<div><span>'+name+'</span>'+value+'</div>').join('');
 if(type==='caught')showStakes();
 else label('stakes',drop?'Catch on green before gold runs out.':'Your score is safe. Go higher?');
 label('againText',drop?'Try again':banked?'New run':'Risk it');
 label('bankText',banked||drop?'Score card':'Bank '+fmt(run.pot));
}
function again(){
 if(result==='caught'){run.round++;ready()}else newRun(mode);
}
function bank(){
 if(result==='caught')outcome('bank');else card();
}
function card(){
 const lost=result==='drop';
 const c=document.createElement('canvas');c.width=1080;c.height=1350;
 const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
 const img=$('sky');if(img.complete&&img.naturalWidth){if(img.naturalWidth<img.naturalHeight)ctx.drawImage(img,0,-550,1080,1900);else ctx.drawImage(img,-555,0,2190,1350)}
 ctx.textAlign='center';ctx.lineJoin='round';
 function line(str,y,sz,color='#fffde9'){
  ctx.font=sz+'px Jersey, monospace';ctx.lineWidth=sz*.115;ctx.strokeStyle='#131630';ctx.fillStyle=color;
  ctx.strokeText(str,540,y,990);ctx.fillText(str,540,y,990);
 }
 line('YEET!',211,235,'#ffda32');line('VIRTUAL PHONE TOSS',290,69);
 phone(ctx,540,554,385,lost?-.28:.22,lost?'broken':'saved');
 line(lost?'WARRANTY VOID':'SCORE BANKED',912,148,lost?'#ff6759':'#73ffb6');
 line(fmt(lost?run.lost:run.pot)+(lost?' POINTS LOST':' POINTS'),1035,110,'#ffda32');
 line(run.bestHeight.toFixed(1)+' m HIGH   /   '+run.catches+' '+(run.catches===1?'CATCH':'CATCHES'),1152,72);
 line('Empty hands only. Keep your phone grounded.',1290,49);
 const a=document.createElement('a');a.download='YEET-'+(lost?'wipeout':'banked')+'.png';const png=c.toDataURL('image/png');
 a.href=png;
 popup('Score card','',[]);
 const pic=new Image();pic.alt='YEET! '+(lost?'Warranty void':'Score banked')+' · '+fmt(lost?run.lost:run.pot)+' points';pic.src=a.href;pic.className='cardpic';
 $('message').appendChild(pic);
 a.className='box big yellow saveLink';a.textContent='Save PNG';
 $('modalActions').appendChild(a);a.focus({preventScroll:true});
 c.toBlob(blob=>{
   if(!blob||!a.isConnected||!dialog.open)return;
   const url=URL.createObjectURL(blob);a.href=url;
   dialog.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(url),5000),{once:true});
 },'image/png');
}
cam.phase=()=>dialog.open?'idle':state==='result'&&performance.now()>buttonTime+260?'ready':state;
function chooseByHand(s,t){
 // A new open-handed dwell is required after the catch. Continuing to hold
 // the same fist can never bank points or trigger the next run.
 if(s.open&&s.armed&&!decision)decision={lastOpen:t,since:null};
 if(!decision){label('camLabel','Open to replay');return}
 if(s.launch!==null){
   again();
   if(state==='ready')launch(s.launch);
   return;
 }
 if(!s.tracked&&t-decision.lastOpen>450){decision=null;label('camLabel','Open to replay');return}
 if(s.open)decision.lastOpen=t;
 if(result==='caught'){
  label('stakes','Flick for '+mult(run.round+1)+'× or hold a fist to bank.');
  if(s.fist){
   if(decision.since===null){
     if(t-decision.lastOpen>480){decision=null;return}
     decision.since=t;
   }
   let part=clamp((t-decision.since)/850);
   label('camLabel','Banking '+Math.floor(part*100)+'%');
   if(part===1)bank();
  }else{
   decision.since=null;
   label('camLabel','Ready');
  }
 }else label('camLabel','Flick to play');
}
cam.onPose=(s,phase)=>{
 if(phase==='idle'||mode!=='hands')return;
 const t=s.time;

 const str=s.tracked?s.open?(s.armed?'Ready':'Open palm'):s.fist?'Fist':'Hand found':'Show hand';
 label('camLabel',str);$('camLabel').style.color=s.armed?'var(--green)':'';
 if(state==='result'&&phase==='ready')chooseByHand(s,t);
 else if(state==='ready'){
   label('status',!s.tracked?'Show your palm':s.armed?'Flick up!':s.open?'Hold still…':'Open your hand');
   $('status').style.color=s.armed?'var(--green)':'';
   if(!lastHand?.armed&&s.armed)snd.play('click');
   if(s.launch!==null)launch(s.launch);
 }else if(state==='flight'){
   if(s.catch&&t>=start)attemptCatch(t);
   else if(!s.tracked)prompt('Bring your <b>open hand</b> back into view.');
   else if(s.open)flightPrompt();
 }
 lastHand=s;
}
function powerAt(t){
 if(!held)return 0;
 if(held.type==='touch')return clamp((held.y-held.endY)/Math.min(innerHeight*.32,275));
 return charge(t-held.t);
}
function inputTime(e){
 const now=performance.now();
 return e.timeStamp>0&&e.timeStamp<=now?e.timeStamp:now;
}
function begin(type,id=0,y=0,t=performance.now()){
 if(held||dialog.open)return;
 if(state==='flight'){attemptCatch(t);return}
 if(state!=='ready')return;
 if(mode==='hands')return;
 held={type,id,y,endY:y,t};
 $('charge').hidden=false;label('status',type==='touch'?'Swipe up!':'Release to toss');
}
function cancelHold(){
 held=null;$('charge').hidden=true;
 if(state==='ready')ready();
}
function release(type,id=0,y=0,t=performance.now()){
 if(!held||held.type!==type||held.id!==id||state!=='ready')return;
 held.endY=y;
 let p=powerAt(t);
 if(type==='touch'){
   mode='touch';$('game').dataset.mode=mode;
   const dy=held.y-y;
   if(dy<22){cancelHold();return}
   p=clamp(.5*p+.5*(dy/Math.max(70,t-held.t))/1.5);
 }
 launch(p);
}
function unlock(){if(!snd.muted)snd.unlock()}
window.addEventListener('pointerdown',e=>{
 unlock();
 if(!e.isPrimary||e.button!==0||e.target.closest('button,dialog,#camera'))return;
 begin(e.pointerType==='touch'?'touch':'mouse',e.pointerId,e.clientY,inputTime(e));
});
window.addEventListener('pointermove',e=>{if(held?.id===e.pointerId)held.endY=e.clientY});
window.addEventListener('pointerup',e=>release(e.pointerType==='touch'?'touch':'mouse',e.pointerId,e.clientY,inputTime(e)));
window.addEventListener('pointercancel',e=>{if(held?.id===e.pointerId)cancelHold()});
window.addEventListener('keydown',e=>{
 if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
 unlock();
 if(e.code==='Escape'){e.preventDefault();if(!e.repeat)leave();return}
 if(e.code==='KeyB'&&state==='result'&&result==='caught'&&!e.repeat){bank();return}
 if(e.code!=='Space')return;
 if(state==='home'&&e.target.closest?.('button')&&e.target.matches(':focus-visible'))return;
 e.preventDefault();if(e.repeat)return;
 if(state==='home')newRun('keys');
 else if(state==='result')again();
 begin('key',0,0,inputTime(e));
});
window.addEventListener('keyup',e=>{if(e.code==='Space'&&!dialog.open)release('key',0,0,inputTime(e))});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  if(dialog.open&&mode!=='hands'){if(cam.stream)dismiss();return}
  if(held)cancelHold();
  if(mode==='hands'){switchControls()}
  if(state==='flight'&&!dialog.open)popup('Paused','<p>Your toss is on hold.</p>',[['Resume',null]]);
 }
});
window.addEventListener('pagehide',()=>{if(mode==='hands')switchControls()});
window.addEventListener('blur',()=>{if(held)cancelHold()});
$('manual').onclick=()=>newRun(manual);$('hands').onclick=setupHands;
$('goHome').onclick=leave;$('help').onclick=rules;
$('camOff').onclick=switchControls;
$('sound').onclick=()=>{mute(!snd.muted);unlock();snd.play('click')};
$('again').onclick=again;$('bank').onclick=bank;
function paint(){
 const t=lastTick=performance.now();
 if(!dialog.open){

   if(state==='ready'){
     draw.power=powerAt(t);
     if(held){
       $('fill').style.width=draw.power*100+'%';
       const preview=toss(draw.power,run.round,false,run.streak);
       prompt('Catch +'+fmt(preview.base)+' &nbsp;·&nbsp; <b>'+preview.bonus+'× gold +'+fmt(preview.gold)+'</b>');
     }
   }
   if(state==='flight'&&t>=start)updateFlight(t);
   if(state==='impact'){
    const dt=t-impactAt;draw.flash=Math.max(0,.42-dt/320);
    if(!contact.caught){draw.alt=Math.max(-.7,draw.alt-dt/540);draw.theta+=.046;draw.lift*=.92;draw.cracks=Math.min(1,dt/115)}
    if(dt>420)outcome(contact.caught?'caught':'drop');
   }
   stage.draw(t,draw);
 }
}
function frame(){paint();requestAnimationFrame(frame)}
// Some embedded browsers sharply throttle animation frames even while visible.
setInterval(()=>{if(!document.hidden&&performance.now()-lastTick>78&&
 (state==='flight'||state==='impact'||held))paint()},45);
setState('home');requestAnimationFrame(frame);
