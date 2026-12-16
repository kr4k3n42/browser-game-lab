import type { SuitSupplies, PhotonBlaster } from './supplies.ts';
import { Scene, FreeCamera, Matrix, Vector2, Vector3, TransformNode, MeshBuilder, ShaderMaterial, type Engine, type RawTexture } from '@babylonjs/core';
import { createFinish, inkSuit } from './hardware.ts';
import { createGlove } from './gloves.ts';
import { createAstronautBody } from './body.ts';
import { makeHelmet } from './helmet.ts';

// A separate, lazily built scene means inspection can never rotate the pilot,
// reset a level or move an object in the simulation.
export function createInspectionScene(engine:Engine,atlas:RawTexture){
  const scene=new Scene(engine);
  const camera=new FreeCamera('turntable',Vector3.Zero(),scene);
  camera.inputs.clear();
  camera.minZ=.08;
  camera.fov=.38;
  const sun=new Vector3(-.51,.82,.48).normalize();
  const finish=createFinish(scene,atlas,sun);
  const suit=new TransformNode('display suit',scene);
  const gloves=[-1,1].map(side=>createGlove(scene,suit,finish,side));
  for(const glove of gloves)glove.pose(.012,Vector3.Zero(),Vector3.Zero(),false,false);
  const body=createAstronautBody(scene,suit,finish,gloves,true);
  body();
  makeHelmet(scene,suit,finish,atlas,sun);
  inkSuit(scene,suit);
  // A quiet, fixed backdrop keeps the scan readable as the suit turns.
  const sheet=MeshBuilder.CreatePlane('diagnostic grid',{size:2},scene);
  sheet.alwaysSelectAsActiveMesh=true;
  const grid=new ShaderMaterial('diagnostic field',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      varying vec2 v;
      void main(){v=position.xy;gl_Position=vec4(v,.99999,1.);}`,
    fragmentSource:`
      precision highp float;
      uniform vec2 resolution;
      varying vec2 v;
      void main(){
        vec2 p=v*resolution*.5;
        float unit=resolution.y;
        vec2 cell=abs(mod(p+unit/32.,unit/16.)-unit/32.);
        float minor=1.-smoothstep(.0,1.,min(cell.x,cell.y));
        float dotMark=1.-smoothstep(.5,1.4,length(cell));
        float r=length(p)/unit;
        float halo=1.-smoothstep(.03,.62,r);
        vec3 bg=mix(vec3(.027,.044,.064),vec3(.119,.165,.195),halo);
        float ring=1.-smoothstep(0.,1.15,abs(length(p)-unit*.356));
        float ticks=step(.93,cos(atan(p.y,p.x)*120.))*(1.-smoothstep(1.,4.,abs(length(p)-unit*.364)));
        bg+=vec3(.49,.83,.84)*(.033*minor+.08*dotMark+.10*ring+.15*ticks)*(.44+.56*halo);
        gl_FragColor=vec4(bg,1.);
      }`
  },{attributes:['position'],uniforms:['resolution']});
  grid.backFaceCulling=false;
  sheet.material=grid;
  const resolution=Vector2.Zero();

  // Physical landmarks in the display model. Use the actual cuff and
  // screen transforms so the leaders stay registered to either hand.
  const wrists=body.emitters.map(port=>port.computeWorldMatrix(true).getTranslation());
  const screens=gloves.map(g=>g.tablet.screen.computeWorldMatrix(true).getTranslation());
  const points={
    visor:[new Vector3(0,.01,.201)],
    telemetry:[-1,1].map(s=>new Vector3(s*.18,-.01,.009)),
    nozzles:[-1,1].map(s=>new Vector3(s*.079,-.466,-.33)),
    launchers:wrists,gloves:screens,
    seal:[new Vector3(0,-.56,.155)]
  };
  function render(angle:number,detail:boolean,online=false){
    for(const glove of gloves)glove.tablet.display(null,0,online?1:0);
    const aspect=engine.getAspectRatio(camera);
    const short=engine.getRenderHeight()<570;
    const radius=(detail?2.75:short?8.35:7.84)*Math.max(1,(detail?1.36:1.12)/aspect);
    const center=detail ? -.19 : -.92;
    camera.position.set(Math.sin(angle)*radius,center+(detail ? .14 : .26),Math.cos(angle)*radius);
    camera.setTarget(new Vector3(0,center,0));
    grid.setVector2('resolution',resolution.set(engine.getRenderWidth(),engine.getRenderHeight()));
    scene.render();
  }
  function project(part:keyof typeof points,right:boolean,width:number,height:number){
    const viewport=camera.viewport.toGlobal(width,height);
    const locations=points[part].map(p=>Vector3.Project(p,Matrix.IdentityReadOnly,scene.getTransformMatrix(),viewport));
    return locations.reduce((a,b)=>(right?b.x>a.x:b.x<a.x)?b:a);
  }
  return {scene,render,project};
}

export function createInspection(engine:Engine,atlas:RawTexture,canvas:HTMLCanvasElement,onEnter:()=>void,onService:()=>void){
  const trigger=document.querySelector<HTMLButtonElement>('#inspect')!;
  const panel=document.querySelector<HTMLElement>('#inspection')!;
  const close=panel.querySelector<HTMLButtonElement>('[data-close]')!;
  const zoom=panel.querySelector<HTMLButtonElement>('[data-zoom]')!;
  const presets=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-angle]'));
  const links=panel.querySelector<SVGSVGElement>('.diag-leads')!;
  const bearing=panel.querySelector<HTMLElement>('.diag-bearing')!;
  const oxygen=panel.querySelector<HTMLElement>('[data-oxygen]')!;
  const battery=panel.querySelector<HTMLElement>('[data-battery]')!;
  const water=panel.querySelector<HTMLElement>('[data-water]')!;
  const service=panel.querySelector<HTMLButtonElement>('[data-service]')!;
  const feedback=panel.querySelector<HTMLElement>('.service-feedback')!;
  service.onclick=()=>{onService();feedback.textContent='Service complete';};
  const health=panel.querySelector<HTMLElement>('.diag-health')!;
  type Model=ReturnType<typeof createInspectionScene>;
  type Part=Parameters<Model['project']>[0];
  let display:Model|undefined,angle=0,detail=false,lastX:number|undefined;
  let focus:Part|undefined,goal:number|undefined;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const callouts=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-part]'),button=>{
    const part=button.dataset.part as Part;
    const right=part==='visor'||part==='launchers'||part==='seal';
    const helmet=part==='visor'||part==='telemetry';
    const line=document.createElementNS('http://www.w3.org/2000/svg','path');
    const pin=document.createElementNS('http://www.w3.org/2000/svg','circle');
    pin.setAttribute('r','4');
    links.append(line,pin);
    button.onclick=()=>{
      if(focus===part){focus=undefined;goal=undefined;return;}
      focus=part;
      turnTo(Number(button.dataset.view));
    };
    return {part,right,helmet,button,line,pin,value:button.querySelector('b')!};
  });
  function turnTo(degrees:number){
    const delta=degrees*Math.PI/180-angle;
    goal=angle+Math.atan2(Math.sin(delta),Math.cos(delta));
  }
  function manualTurn(delta:number){
    goal=undefined;focus=undefined;angle+=delta;
  }
  function toggle(){
    if(panel.hidden){
      feedback.textContent='';
      display??=createInspectionScene(engine,atlas);
      onEnter();
    }
    panel.hidden=!panel.hidden;
    lastX=undefined;
    goal=undefined;
    focus=undefined;
    document.body.classList.toggle('inspecting',!panel.hidden);
    canvas.setAttribute('aria-label',panel.hidden?'Astronaut flight practice':'Suit diagnostics. Drag or use arrow keys to rotate.');
    if(!panel.hidden)close.focus({preventScroll:true});
    else if(!trigger.hidden)trigger.focus({preventScroll:true});
    else canvas.focus({preventScroll:true});
  }
  trigger.onclick=close.onclick=toggle;
  zoom.onclick=()=>{
    detail=!detail;
    focus=undefined;
    zoom.textContent=detail?'Full suit':'Helmet';
    panel.classList.toggle('helmet-detail',detail);
    if(detail)turnTo(0);
  };
  for(const p of presets)p.onclick=()=>{focus=undefined;turnTo(Number(p.dataset.angle));};
  window.addEventListener('keydown',event=>{
    const shortcut=event.code==='KeyV'&&!event.ctrlKey&&!event.metaKey&&!event.altKey;
    if(!shortcut&&panel.hidden)return;
    event.stopImmediatePropagation();
    if(shortcut||event.code==='Escape'){
      event.preventDefault();
      if(!event.repeat)toggle();
    }
    if(event.code==='ArrowLeft'||event.code==='ArrowRight'){
      event.preventDefault();
      manualTurn(event.code==='ArrowLeft'?-.09:.09);
    }
  },true);
  canvas.addEventListener('pointerdown',e=>{
    if(panel.hidden)return;
    e.preventDefault();
    lastX=e.clientX;
    canvas.setPointerCapture(e.pointerId);
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(lastX===undefined)return;
    manualTurn((e.clientX-lastX)*.012);
    lastX=e.clientX;
  });
  canvas.addEventListener('lostpointercapture',()=>{lastX=undefined;});

  let previous='';
  function annotate(online:boolean,screens:{mode:string}[],integrity:number,supplies:SuitSupplies,blasters:PhotonBlaster[]){
    const width=panel.clientWidth,height=panel.clientHeight;
    const mode=screens[0].mode===screens[1].mode?screens[0].mode:'Split view';
    const charge='L '+blasters[0].reading+' · R '+blasters[1].reading;
    const air=supplies.oxygenDisplay,power=Math.ceil(supplies.battery)+'%',fluid=Math.ceil(supplies.water)+'%';
    const key=[width,height,angle,detail,online,charge,mode,focus,integrity,air,power,fluid].join('/');
    if(previous===key)return;
    previous=key;
    oxygen.textContent=air;battery.textContent=power;water.textContent=fluid;
    service.disabled=!online;
    if(supplies.oxygen===0)feedback.textContent='Oxygen depleted · service required';
    const severity=integrity===100?'nominal':integrity>25?'damaged':'critical';
    panel.dataset.integrity=severity;
    health.textContent=supplies.oxygen===0?'Emergency reserve active':integrity===100?'Systems nominal':integrity===0?'Seal breached':
      severity==='critical'?'Integrity critical':'Suit damaged';
    const degrees=(Math.round(angle*180/Math.PI)%360+360)%360;
    bearing.textContent=String(degrees).padStart(3,'0')+'°';
    for(const p of presets)p.setAttribute('aria-pressed',String(degrees===Number(p.dataset.angle)));
    for(const item of callouts){
      const {part,button,value,helmet}=item;
      button.hidden=detail&&!helmet;
      button.setAttribute('aria-pressed',String(part===focus));
      const reading=part==='seal'?integrity+'% · '+(integrity===100?'No leaks':integrity===0?'Breach':integrity<=25?'Critical leak':'Leaking'):
        part==='launchers'?charge:
        part==='gloves'?(online?mode:'Standby'):null;
      if(reading&&value.textContent!==reading)value.textContent=reading;
    }
    // Read all six boxes together, then update the SVG without moving the labels.
    const boxes=callouts.map(({button})=>button.getBoundingClientRect());
    callouts.forEach(({part,line,pin,right},i)=>{
      const box=boxes[i];
      const point=display!.project(part,right,width,height);
      const show=box.width>0&&point.y>0&&point.y<height;
      for(const el of [line,pin]){
        el.classList.toggle('selected',part===focus);
        el.setAttribute('visibility',show?'visible':'hidden');
      }
      if(!show)return;
      const x=right?box.left:box.right,y=box.top+box.height/2;
      // A dashed trace identifies a system on the far side of the suit.
      const facing=Math.cos(angle);
      const behind=part==='nozzles'?facing>0:part==='telemetry'?false:facing<0;
      line.classList.toggle('behind',behind);
      const bend=point.x+(x-point.x)*.32;
      line.setAttribute('d',`M${x} ${y}H${bend}L${point.x} ${point.y}`);
      pin.setAttribute('cx',String(point.x));
      pin.setAttribute('cy',String(point.y));
    });
  }
  return {
    enter(){if(panel.hidden)toggle();},
    get open(){return !panel.hidden;},
    render(showButton:boolean,online:boolean,screens:{mode:string}[],integrity:number,supplies:SuitSupplies,blasters:PhotonBlaster[]){
      if(trigger.hidden===showButton)trigger.hidden=!showButton;
      if(showButton)trigger.dataset.damaged=String(integrity<100);
      if(panel.hidden)return;
      if(goal!==undefined){
        const delta=goal-angle;
        if(reduced.matches||Math.abs(delta)<.002){angle=goal;goal=undefined;}
        else angle+=delta*(1-Math.exp(-engine.getDeltaTime()*.013));
      }
      display!.render(angle,detail,online);
      annotate(online,screens,integrity,supplies,blasters);
    }
  };
}
