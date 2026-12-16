import type { GravityRisk } from './passage.ts';

const gravityMessages={
  approach:'Gravity well ahead. We need to brake now.',
  pull:'Something is pulling us in. Gravity is building. Thrust away now.',
  closing:'We’re falling too fast. I can’t stop us.',
  loaded:'I can’t lift both of us out of this gravity well. Release your grip.',
  overload:'Gravity exceeds full thrust.'
};

export type SuitHabits={active:boolean;paused:boolean;thrust:number;turn:number;speed:number;spin:number;distance:number;outwardSpeed:number;destroyed:number;allPlanetsDestroyed:boolean};
const remarks={
  firing:[
    'That is eight photon shots. Was one of them carrying a question?',
    'Ammunition expenditure suggests you have mistaken navigation for a disagreement.',
    'I have reassigned your trigger finger from curious to managerial.'
  ],
  destruction:[
    'We were investigating what happened. Manufacturing additional incidents may complicate the report.',
    'You have made several smaller problems out of one large object. Very administrative.',
    'I shall mark those as explored. In the past tense.'
  ],
  emptySky:[
    'All planets accounted for. None currently qualify as planets. An unusually thorough survey.',
    'You have reduced the local map to a list of former addresses.'
  ],
  runaway:[
    'You are leaving the area at full thrust. I admire the confidence. I await the destination.',
    'Home remains unidentified. Further away is not, strictly speaking, a bearing.',
    'An impressive departure. Shall we attempt an arrival at some point?'
  ],
  spinning:[
    'You have been rotating for some time. The universe is not a screw cap.',
    'Every direction has now had a turn being forward. Perhaps stabilize.',
    'I have seen enough of that star to consider us introduced.'
  ]
};
type Habit=keyof typeof remarks;
export function createSuitCommentary(){
  const panel=document.createElement('aside');panel.id='suit-commentary';panel.hidden=true;
  panel.innerHTML='<div class="commentary-heading">SUIT COMPUTER · OBSERVATION</div><p></p><span class="commentary-accessible" aria-live="polite"></span>';
  const stack=document.createElement('div');stack.id='suit-message-stack';
  const tutorial=document.querySelector('#flight-tutorial');
  if(tutorial)stack.append(tutorial);stack.append(panel);document.body.append(stack);
  // Emergency traffic takes the same space as ordinary suit messages.
  // Show the full line immediately, even when the lesson has been skipped.
  const alert=document.createElement('section');alert.id='gravity-alert';alert.hidden=true;
  alert.setAttribute('role','alert');alert.setAttribute('aria-atomic','true');
  alert.innerHTML='<div>SUIT COMPUTER · GRAVITY</div><p></p>';
  const warning=alert.querySelector('p')!;
  stack.append(alert);
  const leak=document.createElement('section');
  leak.id='oxygen-alert';leak.hidden=true;leak.setAttribute('role','alert');
  leak.innerHTML='<div>SUIT COMPUTER · LIFE SUPPORT</div><p></p>';
  stack.append(leak);
  let oxygenState='';
  function setOxygen(integrity:number,oxygen:number){
    const state=integrity===100?'sealed':oxygen===0?'empty':oxygen<=25?'critical':'leak';
    if(oxygenState===state)return;
    oxygenState=state;
    leak.hidden=state==='sealed';
    document.body.classList.toggle('suit-leak',!leak.hidden);
    const messages={sealed:'',leak:'Pressure is falling. Open Diagnostics and select Service suit to seal the leak and refill oxygen.',
      critical:'Oxygen below 25%. Service the suit now.',empty:'Oxygen depleted. Emergency reserve engaged. Select Service suit.'};
    leak.querySelector('p')!.textContent=messages[state];
  }
  let risk:GravityRisk='clear';
  function setGravity(next:GravityRisk){
    if(next===risk)return;
    risk=next;
    const urgent=next==='closing'||next==='overload'||next==='loaded';
    document.body.classList.toggle('gravity-warning',next!=='clear');
    document.body.classList.toggle('gravity-critical',urgent);
    alert.hidden=next==='clear';
    warning.textContent=next==='clear'?'':gravityMessages[next];
    if(next!=='clear'){
      panel.hidden=true;accessible.textContent='';pending.clear();
      throttleTime=spinTime=0;
    }
  }
  const text=panel.querySelector('p')!,accessible=panel.querySelector('.commentary-accessible')!;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clock=0,lastRemark=-12,shotTimes:number[]=[],destructionTimes:number[]=[],previousDestroyed=0,throttleTime=0,spinTime=0,visibleTime=0,current='',typed=0,emptySkySeen=false;
  const pending=new Map<Habit,number>();
  const lastCategory=new Map<Habit,number>(),indices=new Map<Habit,number>();
  function speak(category:Habit){
    if(!panel.hidden||clock-lastRemark<12||clock-(lastCategory.get(category)??-Infinity)<60)return false;
    const list=remarks[category],index=indices.get(category)??0;current=list[index%list.length];indices.set(category,index+1);
    lastCategory.set(category,clock);lastRemark=clock;typed=visibleTime=0;panel.hidden=false;panel.style.opacity='1';accessible.textContent=current;text.textContent='';return true;
  }
  function reset(){setGravity('clear');clock=0;lastRemark=-12;shotTimes=[];destructionTimes=[];previousDestroyed=0;throttleTime=spinTime=visibleTime=typed=0;current='';panel.hidden=true;accessible.textContent='';text.textContent='';lastCategory.clear();pending.clear();emptySkySeen=false;}
  function queue(category:Habit){if(!pending.has(category))pending.set(category,clock);}
  return {reset,setGravity,setOxygen,recordShot:()=>{shotTimes.push(clock);},update:(dt:number,state:SuitHabits)=>{
    if(!state.active||state.paused)return;
    clock+=dt;
    if(risk!=='clear'){
      previousDestroyed=state.destroyed;
      shotTimes=[];destructionTimes=[];
      return;
    }
    if(!panel.hidden){
      typed=reduced?current.length:Math.min(current.length,typed+dt*42);text.textContent=current.slice(0,Math.floor(typed));
      if(typed>=current.length)visibleTime+=dt;
      if(visibleTime>6)panel.style.opacity=String(Math.max(0,1-(visibleTime-6)));
      if(visibleTime>=7){panel.hidden=true;accessible.textContent='';}
    }
    shotTimes=shotTimes.filter(t=>clock-t<20);
    if(state.destroyed>previousDestroyed)for(let i=previousDestroyed;i<state.destroyed;i++)destructionTimes.push(clock);
    previousDestroyed=state.destroyed;destructionTimes=destructionTimes.filter(t=>clock-t<35);
    throttleTime=state.thrust>.85?throttleTime+dt:0;
    // All axes count, even after the pilot releases the rotation controls.
    spinTime=state.spin>.3?spinTime+dt:0;
    if(spinTime>=(state.spin>1.2?2.5:5)){queue('spinning');spinTime=0;}
    if(throttleTime>=12&&state.speed>6&&state.distance>100&&state.outwardSpeed>3){queue('runaway');throttleTime=0;}
    if(destructionTimes.length>=3){queue('destruction');destructionTimes=[];}
    if(shotTimes.length>=8){queue('firing');shotTimes=[];}
    if(state.allPlanetsDestroyed&&!emptySkySeen){queue('emptySky');emptySkySeen=true;}
    for(const category of ['spinning','runaway','destruction','firing','emptySky'] as Habit[]){
      const queued=pending.get(category);if(queued===undefined)continue;
      if(clock-queued>30){pending.delete(category);continue;}
      if(speak(category)){pending.delete(category);break;}
    }
  }};
}
