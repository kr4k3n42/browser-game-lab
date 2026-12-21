import { acquisitionRange } from './tether.ts';

export type LessonState={active:boolean;paused:boolean;speed:number;spin:number;thrust:number;braking:boolean;held:boolean;tethered:boolean};
export function createFlightTutorial(mobile:boolean,prepareGrab:()=>void,restart:()=>void){
  const panel=document.createElement('section');panel.id='flight-tutorial';panel.setAttribute('aria-label','Suit computer flight training');
  panel.innerHTML='<div class="tutorial-heading"></div><p class="tutorial-copy"></p><span class="tutorial-accessible" aria-live="polite"></span><div class="tutorial-actions"><button class="tutorial-skip">SKIP TRAINING</button></div>';
  document.body.append(panel);
  const controls=panel.querySelector<HTMLElement>('.tutorial-actions')!;
  controls.id='tutorial-controls';document.body.append(controls);
  const copy=panel.querySelector<HTMLElement>('.tutorial-copy')!,accessible=panel.querySelector<HTMLElement>('.tutorial-accessible')!;
  const skip=controls.querySelector<HTMLButtonElement>('.tutorial-skip')!;
  const replay=document.createElement('button');
  replay.type='button';
  replay.className='tutorial-replay';
  replay.textContent='TRAINING';
  replay.title='Restart flight training';
  document.querySelector(mobile?'.mobile-holds':'.right-keys')!.append(replay);
  const visor=document.querySelector<HTMLElement>('#helmet')!;
  const heading=panel.querySelector<HTMLElement>('.tutorial-heading')!;
  const checks=[
    mobile?'Can you hear me? Tap Engage Manual Control if you can.':'Can you hear me? Press Space to engage manual control.',
    'Your pulse is steady. Any chance the rest of you could check in?',
    mobile?'Can you move a finger? One tap will do.':'Can you move a thumb? Just one. It’s the long key.',
    'Are you still in there? I’ve been talking to myself for hours. We’ve disagreed twice.',
    'Can you see the display? Take manual control as soon as you can. I’ll stay with you.'
  ];
  const messages=[
    'Oh, thank goodness. You’re awake. Manual control is yours. I came online the instant the suit powered up. That was hours ago. I haven’t recognized a single star since.',
    mobile?'I know how the suit works. That concludes my list of certainties. Tilt forward or back for thrust. Use UP and DOWN for height.':'I know how the suit works. That concludes my list of certainties. W and X thrust forward and back. A and D strafe. Z and C move you up and down.',
    mobile?'We’re moving. The gauges show drift and spin. Hold STABILIZE until they settle back to teal.':'We’re moving. The gauges show drift and spin. Hold S until they settle back to teal.',
    `Rock on your left. Hold ${mobile?'GRAB':'Space'} below 1 m/s to grab it. Aim at a surface within ${acquisitionRange} m. When ${mobile?'TETHER':'K'} turns green, hold it to reel in.`,
    mobile?'Contact. Your jets now move both masses. Release GRAB to let go. Tap ANCHOR to latch or detach. I would applaud, but you are wearing my hands.':'Contact. Your jets now move both masses. Release Space to let go. Enter latches or detaches. I would applaud, but you are wearing my hands.',
    mobile?'One last check. Tap LEFT or RIGHT to fire that wrist’s photon blaster. Diagnostics can recharge both.':'Arrow keys turn the suit. Q and E roll it. Hold either mouse button to glance around. F fires the left photon blaster. J fires the right. Six shots per wrist. Recharge in Diagnostics.',
    'Suit checks complete. Now, do you remember how we got here? I was rather counting on one of us knowing.'
  ];
  let step=0,elapsed=0,hold=0,typed=0,shots=0,shotBaseline=0,finished=false,completionTime=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let waiting=true,check=0;
  let trainingWithTether=false;
  function transmit(line:string){
    elapsed=typed=0;
    copy.textContent='';accessible.textContent=line;
  }
  function enter(next:number){
    step=next;hold=completionTime=0;shotBaseline=shots;
    panel.hidden=false;panel.style.opacity='1';panel.style.pointerEvents='';
    heading.textContent='SUIT COMPUTER · FLIGHT TRAINING';
    transmit(messages[step]);
    skip.hidden=step===6;replay.hidden=step!==6;
  }
  function start(){
    finished=false;
    trainingWithTether=false;
    if(waiting){
      waiting=false;
      visor.dataset.wake='awake';
      enter(0);
    }else enter(1);
  }
  function skipLesson(){
    if(waiting)return;
    finished=true;panel.hidden=true;skip.hidden=true;replay.hidden=false;
  }
  skip.onclick=skipLesson;
  replay.onclick=restart;
  skip.hidden=replay.hidden=true;
  heading.textContent='SUIT COMPUTER · RESPONSE CHECK';
  transmit(checks[check]);
  visor.dataset.wake='alarm';
  visor.addEventListener('animationend',event=>{
    if(event.animationName==='wake-clear'||event.animationName==='wake-fade')delete visor.dataset.wake;
  });
  return {start,skipLesson,recordShot:()=>{shots++;},update:(dt:number,state:LessonState)=>{
    if(finished||state.paused)return;
    elapsed+=dt;
    if(waiting&&elapsed>=7){
      check=(check+1)%checks.length;
      transmit(checks[check]);
    }
    let line=waiting?checks[check]:messages[step];
    if(step===2&&state.tethered)line=`Hold ${mobile?'STABILIZE':'S'} to match the object’s drift and spin. It’s a surprisingly intimate arrangement.`;
    if(step===3&&trainingWithTether)line=`Hold ${mobile?'TETHER':'K'} to reel in. When the brackets turn green, hold ${mobile?'GRAB':'Space'} to take over by hand. Gold means contact.`;
    if(accessible.textContent!==line)transmit(line);
    typed=reduced?line.length:Math.min(line.length,typed+dt*42);
    copy.textContent=line.slice(0,Math.floor(typed));
    panel.classList.toggle('typing',typed<line.length);
    if(waiting||!state.active)return;
    if(step===0){
      if(typed>=line.length&&elapsed>5.5)enter(1);
      return;
    }
    if(step===1&&state.thrust>.1&&state.speed>.12)hold+=dt;
    if(step===2){hold=state.braking&&state.speed<.025&&state.spin<.006?hold+dt:0;}
    const read=typed>=line.length&&elapsed>2;
    if(!read)return;
    if(step===6){
      completionTime+=dt;
      if(completionTime>=7){
        panel.style.pointerEvents='none';
        panel.style.opacity=String(reduced?0:Math.max(0,1-(completionTime-7)));
      }
      if(completionTime>=8){finished=true;panel.hidden=true;copy.textContent='';accessible.textContent='';}
      return;
    }
    if(step===1&&hold>.5)enter(2);
    else if(step===2&&hold>.7){
      trainingWithTether=state.tethered;
      if(!state.tethered&&!state.held)prepareGrab();
      enter(3);
    }
    else if(step===3&&state.held)enter(4);
    else if(step===4&&!state.held)enter(5);
    else if(step===5&&shots>shotBaseline)enter(6);
  }};
}
