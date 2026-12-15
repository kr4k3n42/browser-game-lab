import { Scene, FreeCamera, Vector3, TransformNode, MeshBuilder, ShaderMaterial, type Engine, type RawTexture } from '@babylonjs/core';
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
  createAstronautBody(scene,suit,finish,gloves.map(g=>g.hand),true)();
  makeHelmet(scene,suit,finish,atlas,sun);
  inkSuit(scene,suit);
  const sheet=MeshBuilder.CreatePlane('drawing board',{size:2},scene);
  sheet.alwaysSelectAsActiveMesh=true;
  const paper=new ShaderMaterial('drafting stock',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      varying vec2 v;
      void main(){v=position.xy;gl_Position=vec4(v,.99999,1.);}`,
    fragmentSource:`
      precision highp float;
      uniform sampler2D atlas;
      uniform float aspect,zoom;
      varying vec2 v;
      void main(){
        vec2 st=v*vec2(aspect,1.);
        vec4 grain=texture2D(atlas,st*.79);
        vec3 paper=vec3(.941,.906,.851)-.044*dot(v,v)+.048*(grain.r-.5)+.051*(grain.a-.5);
        vec2 grid=abs(fract(st*5.+.5)-.5);
        paper-=.022*(1.-smoothstep(0.,.017,min(grid.x,grid.y)));
        float rule=abs(abs(st.y)-.842);
        paper-=.096*(1.-smoothstep(.0004,.002,rule));
        gl_FragColor=vec4(paper,1.);
      }`
  },{attributes:['position'],uniforms:['aspect','zoom'],samplers:['atlas']});
  paper.backFaceCulling=false;
  paper.setTexture('atlas',atlas);
  sheet.material=paper;
  function render(angle:number,detail:boolean,online=false){
    for(const glove of gloves)glove.tablet.display(null,0,online?1:0);
    const aspect=engine.getAspectRatio(camera);
    const radius=(detail?2.56:6.57)*Math.max(1,(detail?1.04:.55)/aspect);
    const center=detail ? -.20 : -.865;
    camera.position.set(Math.sin(angle)*radius,center+(detail ? .14 : .26),Math.cos(angle)*radius);
    camera.setTarget(new Vector3(0,center,0));
    paper.setFloat('aspect',aspect).setFloat('zoom',Number(detail));
    scene.render();
  }
  return {scene,render};
}

export function createInspection(engine:Engine,atlas:RawTexture,canvas:HTMLCanvasElement,onEnter:()=>void){
  const trigger=document.querySelector<HTMLButtonElement>('#inspect')!;
  const panel=document.querySelector<HTMLElement>('#inspection')!;
  const close=panel.querySelector<HTMLButtonElement>('[data-close]')!;
  const zoom=panel.querySelector<HTMLButtonElement>('[data-zoom]')!;
  const presets=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-angle]'));
  let display:ReturnType<typeof createInspectionScene>|undefined;
  let angle=Math.PI*.21,detail=false,lastX:number|undefined;
  function toggle(){
    if(panel.hidden){
      display??=createInspectionScene(engine,atlas);
      onEnter();
    }
    panel.hidden=!panel.hidden;
    lastX=undefined;
    document.body.classList.toggle('inspecting',!panel.hidden);
    canvas.setAttribute('aria-label',panel.hidden?'Astronaut flight practice':'Astronaut suit. Drag or use arrow keys to rotate.');
    if(!panel.hidden)close.focus({preventScroll:true});
    else if(!trigger.hidden)trigger.focus({preventScroll:true});
    else canvas.focus({preventScroll:true});
  }
  trigger.onclick=close.onclick=toggle;
  function magnify(){
    detail=!detail;
    zoom.textContent=detail?'Full suit':'Helmet';
  }
  zoom.onclick=magnify;
  for(const p of presets)p.onclick=()=>{angle=Number(p.dataset.angle)*Math.PI/180;};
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
      angle+=event.code==='ArrowLeft'?-.09:.09;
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
    angle+=(e.clientX-lastX)*.012;
    lastX=e.clientX;
  });
  canvas.addEventListener('lostpointercapture',()=>{lastX=undefined;});
  return {
    get open(){return !panel.hidden;},
    render(showButton:boolean,online:boolean){
      if(trigger.hidden===showButton)trigger.hidden=!showButton;
      if(!panel.hidden)display!.render(angle,detail,online);
    }
  };
}
