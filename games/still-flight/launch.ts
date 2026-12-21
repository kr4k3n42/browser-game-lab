import { Constants, Mesh, ShaderMaterial, Vector3, VertexData, type FreeCamera, type Scene } from '@babylonjs/core';
import { cruise } from './rings.ts';

// Suspended particles stay in the world. Wrap a small volume around the
// pilot and extend each glint along the actual velocity during exposure.
// The trail follows the direction of motion even if the pilot turns around.
function makeTrails(scene:Scene,camera:FreeCamera,compact:boolean){
  const field=new Mesh('charged dust',scene);
  const positions:number[]=[],indices:number[]=[],uvs:number[]=[];
  let seed=53;
  function random(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  for(let i=0;i<(compact?470:940);i++){
    const p=[random(),random(),random()],v=i*4;
    for(let j=0;j<4;j++)positions.push(...p);
    uvs.push(-1,0,1,0,1,1,-1,1);
    indices.push(v,v+1,v+2,v,v+2,v+3);
  }
  const data=new VertexData();
  Object.assign(data,{positions,indices,uvs});data.applyToMesh(field);
  field.isPickable=false;
  field.alwaysSelectAsActiveMesh=true;
  field.layerMask=0x20000000;
  camera.layerMask|=field.layerMask;
  field.alphaIndex=6;
  const shader=new ShaderMaterial('ion trails',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      uniform vec3 velocity,cameraPosition;
      uniform mat4 viewProjection;
      uniform float strength;
      varying vec2 t;
      varying float light,seed;
      void main(){
        vec3 r=fract(position-cameraPosition/36.+.5)*36.-18.;
        float distanceToEye=length(r);
        vec3 perpendicular=cross(velocity,r);
        vec3 width=perpendicular/max(.001,length(perpendicular));
        seed=fract(dot(position,vec3(7.9,15.2,9.1)));
        vec3 pt=cameraPosition+r+uv.x*width*(.007+.0018*distanceToEye)
          +velocity*uv.y*(.019+.035*seed)*strength;
        vec4 clip=viewProjection*vec4(pt,1.);
        float spread=length(clip.xy)/max(.01,clip.w);
        light=smoothstep(1.9,5.,distanceToEye)*(1.-smoothstep(11.,17.,distanceToEye))
          *smoothstep(.24,.67,spread)*strength*(.36+.64*seed);
        t=uv;
        gl_Position=clip;
      }`,
    fragmentSource:`
      precision highp float;
      varying vec2 t;
      varying float light,seed;
      void main(){
        float alpha=light*(1.-t.x*t.x)*(1.-t.y)*smoothstep(0.,.095,t.y);
        gl_FragColor=vec4(mix(vec3(.42,.84,1.),vec3(.86,.72,1.),seed),alpha);
      }`
  },{attributes:['position','uv'],uniforms:['velocity','strength','viewProjection','cameraPosition'],needAlphaBlending:true});
  shader.alphaMode=Constants.ALPHA_ADD;
  shader.backFaceCulling=false;
  shader.disableDepthWrite=true;
  field.material=shader;
  field.setEnabled(false);
  return {field,shader};
}

export function createLaunchFeedback(scene:Scene,camera:FreeCamera,compact:boolean){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const trails=makeTrails(scene,camera,compact);
  const label=document.createElement('div');
  label.id='ring-gain';label.hidden=true;
  label.innerHTML='<i></i><strong></strong><small></small>';
  document.body.append(label);
  const speed=label.querySelector('strong')!,ratio=label.querySelector('small')!;
  let remaining=0,stage=0;
  let audio:AudioContext|undefined;
  function enableAudio(){
    if(!window.AudioContext)return;
    try{
      audio??=new AudioContext();
      if(audio.state==='suspended')void audio.resume().catch(()=>{});
    }catch{ /* silent play if browser audio is unavailable */ }
  }
  function tone(){
    if(!audio||audio.state!=='running')return;
    const t=audio.currentTime;
    for(const overtone of [false,true]){
      const osc=audio.createOscillator(),env=audio.createGain();
      const hz=[80,107,160][stage-1]*(overtone?3:1);
      osc.frequency.setValueAtTime(hz*(overtone ? .65:1.65),t);
      osc.frequency.exponentialRampToValueAtTime(hz,t+.095);
      osc.frequency.exponentialRampToValueAtTime(hz*(overtone?1.005:.52),t+.54);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime((overtone ? .022:.065)*(1+stage*.11),t+.019);
      env.gain.exponentialRampToValueAtTime(.0001,t+.44+stage*.06);
      osc.connect(env).connect(audio.destination);
      osc.start(t);osc.stop(t+.65);
    }
  }
  function launch(next:number){
    remaining=1.35;stage=next;
    label.dataset.stage=String(stage);
    tone();
  }
  function reset(){remaining=stage=0;label.hidden=true;trails.field.setEnabled(false);}
  function update(dt:number,v:Vector3,lens:number,markers:boolean){
    remaining=Math.max(0,remaining-dt);
    const elapsed=1.35-remaining;
    const magnitude=v.length();
    const rush=Math.max(0,Math.min(1,(magnitude-cruise)/72));
    const kick=remaining>0?(1-Math.exp(-elapsed*39))*Math.exp(-elapsed*5.4):0;
    const motion=!reduced.matches&&rush>0;
    camera.fov=lens+(motion ? .095*rush+kick*(.09+.045*stage):0);
    trails.field.setEnabled(motion);
    if(motion)trails.shader.setVector3('velocity',v).setFloat('strength',Math.min(1,Math.sqrt(rush)+kick*.65));
    label.hidden=remaining<=0||!markers;
    if(!label.hidden){
      label.style.opacity=String(Math.min(1,remaining*4));
      speed.textContent=magnitude.toFixed(1)+' m/s';
      ratio.textContent=(magnitude/cruise).toFixed(1)+'× SUIT MAX';
    }
    return reduced.matches?0:kick;
  }
  return {launch,update,reset,enableAudio};
}
