import { armPose, wristRotation } from './pose.ts';
import { FreeCamera, Matrix, MeshBuilder, Quaternion, RenderTargetTexture, ShaderMaterial,
  Texture, TransformNode, Vector3, type Color4, type RawTexture, type Scene } from '@babylonjs/core';
import { makeHelmet } from './helmet.ts';
import { inkSuit } from './hardware.ts';
import { deckTop,deckWidth,deckLength } from './collision.ts';
import { displayModes, type DisplayMode, type EquipmentReading } from './tablets.ts';
import type { createGlove } from './gloves.ts';

const externalLayer=0x10000000;
export const halfWidth=deckWidth*2.31/2.87,halfDepth=deckLength*1.82/2.04;

// The local camera looks up from the virtual eye underneath the slab.
// Camera right is local +X, camera up is -Z. Offset the projection so
// its four corners always coincide with the mirror, even in a roll.
export function placeMirrorCamera(camera:FreeCamera,eye:Vector3,root:TransformNode){
  const pose=root.rotationQuaternion??Quaternion.FromEulerVector(root.rotation);
  const local=eye.subtract(root.position).applyRotationQuaternion(pose.conjugate());
  const distance=local.y-deckTop;
  if(distance<=.015)return false;
  camera.position.copyFrom(new Vector3(local.x,deckTop-distance,local.z)
    .applyRotationQuaternion(pose).addInPlace(root.position));
  camera.rotationQuaternion=pose.multiply(Quaternion.RotationAxis(Vector3.Right(),-Math.PI/2));
  const projection=Matrix.PerspectiveFovLH(2*Math.atan(halfDepth/distance),halfWidth/halfDepth,distance,distance+3500);
  projection.setRowFromFloats(2,local.x/halfWidth,-local.z/halfDepth,projection.m[10],1);
  camera.freezeProjectionMatrix(projection);
  return true;
}

function glass(scene:Scene,root:TransformNode,target:RenderTargetTexture){
  const plate=MeshBuilder.CreatePlane('liquid mirror',{width:halfWidth*2,height:halfDepth*2},scene);
  plate.parent=root;
  plate.rotation.x=Math.PI/2;
  plate.position.y=deckTop;
  const m=new ShaderMaterial('reflective pool',scene,{vertexSource:`
    precision highp float;
    attribute vec3 position;
    uniform mat4 worldViewProjection;
    varying vec2 q;
    void main(){
      q=vec2(position.x/${halfWidth},-position.y/${halfDepth});
      gl_Position=worldViewProjection*vec4(position,1.);
    }`,fragmentSource:`
    precision highp float;
    varying vec2 q;
    uniform sampler2D reflection;
    void main(){
      vec2 a=abs(q);
      float border=1.-max(max(a.x,a.y),.58*(a.x+a.y));
      if(border<0.)discard;
      vec3 env=texture2D(reflection,.5+q*.5).rgb;
      vec3 c=vec3(.009,.024,.04)+env*vec3(.89,.95,.99);
      c+=vec3(.19,.86,.93)*(exp(-border*140.)+.46*exp(-abs(border-.032)*230.));
      c+=vec3(.05,.066,.09)*exp(-abs(q.y-q.x*.42-.35)*5.);
      gl_FragColor=vec4(c,1.);
    }`},{attributes:['position'],uniforms:['worldViewProjection'],samplers:['reflection']});
  m.setTexture('reflection',target);
  plate.material=m;
  return plate;
}

function makeTarget(scene:Scene,name:string,w:number,h:number){
  const camera=new FreeCamera(name,Vector3.Zero(),scene);
  camera.inputs.clear();
  camera.updateUpVectorFromRotation=true;
  const target=new RenderTargetTexture(name,{width:w,height:h},scene,{
    generateMipMaps:false,samplingMode:Texture.BILINEAR_SAMPLINGMODE
  });
  target.activeCamera=camera;
  target.renderParticles=false;
  target.renderSprites=false;
  target.wrapU=target.wrapV=Texture.CLAMP_ADDRESSMODE;
  return {target,camera};
}

export function createReflections(scene:Scene,eyes:FreeCamera,suit:TransformNode,
  hands:ReturnType<typeof createGlove>[],atlas:RawTexture,
  finish:ShaderMaterial,sun:Vector3,compact:boolean,platforms:TransformNode[]){
  // Both views share the same complete body. Only the helmet needs
  // a separate visibility layer to keep its interior out of the visor.
  const exterior=new TransformNode('reflected astronaut',scene);
  exterior.parent=suit;
  const head=new TransformNode('reflected head',scene);
  head.parent=exterior;
  makeHelmet(scene,head,finish,atlas,sun);
  inkSuit(scene,exterior);
  for(const mesh of exterior.getChildMeshes())mesh.layerMask=externalLayer;
  const resolution=compact?256:512;
  const mirrors=platforms.map((root,i)=>{
    const pass=makeTarget(scene,'deck reflection '+i,resolution,Math.round(resolution*halfDepth/halfWidth));
    pass.camera.layerMask|=externalLayer;
    const face=glass(scene,root,pass.target);
    pass.target.renderListPredicate=m=>m.name!=='liquid mirror';
    return {...pass,root,face,visible:false};
  });
  const screens=hands.map(({hand,tablet})=>{
    const size=compact?112:192;
    const {target,camera}=makeTarget(scene,tablet.side<0?'aft left':'aft right',size,size);
    camera.freezeProjectionMatrix(Matrix.PerspectiveFovLH(1.86,1,.035,3000));
    // Each lens looks aft and a little outboard. The image follows the
    // glove's actual rotation, with overlap down the center of the suit.
    const rest=armPose(tablet.side,false,0,1,0);
    const mount=wristRotation(rest.lower.normalize(),rest.roll).conjugate();
    const lens=mount.multiply(Quaternion.RotationYawPitchRoll(Math.PI-tablet.side*.55,-.092,0));
    target.renderListPredicate=m=>!m.isDescendantOf(suit)&&m.name!=='liquid mirror';
    return {
      hand,tablet,camera,target,lens,
      mode:'Rear cameras' as DisplayMode,
      dismissedAt:undefined as number|undefined
    };
  });

  function schedule(target:RenderTargetTexture,needed:boolean){
    const list=scene.customRenderTargets;
    const i=list.indexOf(target);
    if(i<0&&needed)list.push(target);
    if(i>=0&&!needed)list.splice(i,1);
  }

  function update(speed:number,spin:number,power=1,rimLight?:Color4,
    equipment:EquipmentReading[]=[],seconds=0){
    const inverseSuit=suit.rotationQuaternion!.conjugate();
    head.rotationQuaternion=inverseSuit.multiply(eyes.rotationQuaternion!);
    const lean=eyes.position.subtract(suit.position).applyRotationQuaternion(inverseSuit);
    head.position.set(0,lean.y*.32,lean.z*.38);
    eyes.getViewMatrix(true);
    eyes.getProjectionMatrix();
    for(const mirror of mirrors){
      const {face,root,camera}=mirror;
      face.computeWorldMatrix(true);
      mirror.visible=root.isEnabled()&&root.scaling.x>.999&&eyes.isInFrustum(face)
        &&placeMirrorCamera(camera,eyes.position,root);
      // Only the nearest decks need a full-rate reflection.
      const rate=Vector3.DistanceSquared(root.position,eyes.position)>225?4:1;
      if(mirror.target.refreshRate!==rate)mirror.target.refreshRate=rate;
    }
    const visible=mirrors.some(m=>m.visible);
    for(const [index,s] of screens.entries()){
      const {tablet,camera,hand,target,mode}=s;
      const tool=equipment[index];
      if(!tool?.preview)s.dismissedAt=undefined;
      const showTool=mode==='Charge'||(tool?.preview&&s.dismissedAt!==tool.remaining);
      const world=tablet.screen.computeWorldMatrix(true);
      world.getTranslationToRef(camera.position);
      camera.rotationQuaternion=suit.rotationQuaternion!.multiply(hand.rotationQuaternion!).multiply(s.lens);
      const cameraOn=mode==='Rear cameras'&&!showTool&&power>0;
      tablet.display(cameraOn?target:null,tablet.side<0?speed:spin*180/Math.PI,
        power,rimLight,showTool?tool:undefined,seconds);
      schedule(target,cameraOn&&(visible||eyes.isInFrustum(tablet.screen)));
    }
    // Render the hands first so their screens are current in the reflection.
    for(const m of mirrors)schedule(m.target,m.visible);
    scene.customRenderTargets.sort((a,b)=>Number(mirrors.some(m=>m.target===a))-Number(mirrors.some(m=>m.target===b)));
  }

  function toggle(index?:number,equipment:EquipmentReading[]=[]){
    const current=screens[index??0].mode;
    const mixed=index===undefined&&screens.some(s=>s.mode!==current);
    const next=mixed?displayModes[0]:displayModes[(displayModes.indexOf(current)+1)%displayModes.length];
    screens.forEach((screen,i)=>{
      if(index!==undefined&&i!==index)return;
      screen.mode=next;
      if(equipment[i]?.preview)screen.dismissedAt=equipment[i].remaining;
    });
  }

  return {update,toggle,screens,mirrors,exterior};
}
