import { Scene, FreeCamera, TransformNode, Mesh, MeshBuilder, Vector3, Quaternion, StandardMaterial, Color3, Ray } from '@babylonjs/core';
import { createFlightEffects, mineralColors } from './effects.ts';
import type { PlanetTarget } from './planets';
import { PhotonBlaster, type SuitSupplies } from './supplies.ts';
export type FragmentBody={root:TransformNode;mass:number;radius:number;velocity:Vector3;spin:Vector3;orientation:Quaternion;visited:boolean};

export function addWristRockets(scene:Scene,camera:FreeCamera,emitters:TransformNode[],planets:PlanetTarget[],effects:ReturnType<typeof createFlightEffects>,canFire:()=>boolean,supplies:SuitSupplies,onFragment:(fragment:FragmentBody)=>void,onLaunch:(direction:Vector3)=>Vector3,getBodies:()=>FragmentBody[]=()=>[],onDestroy:(body:FragmentBody)=>void=body=>body.root.setEnabled(false),onPlatformImpulse:(body:FragmentBody,impulse:Vector3)=>void=(body,impulse)=>body.velocity.addInPlace(impulse.scale(1/body.mass))){
  const material=(name:string,color:string,emissive=false)=>{
    const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(color);m.specularColor=new Color3(.08,.08,.08);
    if(emissive){m.disableLighting=true;m.emissiveColor=m.diffuseColor;}return m;
  };
  const shell=material('photon core','#c0ffff',true);
  const flame=material('photon trail','#61dddd',true);
  const rocks=planets.map(p=>{
    const rock=material(p.mesh.name+' minerals','#536172');
    rock.diffuseColor=mineralColors[p.mesh.name]??rock.diffuseColor;
    rock.emissiveColor=rock.diffuseColor.scale(.13);
    return rock;
  });
  const shots:{mesh:TransformNode;glow:Mesh;exhaust:Mesh;velocity:Vector3;direction:Vector3;motorTime:number;age:number}[]=[];
  const fragments:FragmentBody[]=[];
  let noticeTime=0;
  const mobile=document.querySelector('.mobile-holds');
  const blasters=[new PhotonBlaster(),new PhotonBlaster()];
  const buttons=['F','J'].map((key,side)=>{
    const button=document.createElement('button');
    const hand=side===0?'Left':'Right';
    button.id=side===0?'fire-rockets':'fire-right';
    button.className='blaster-key';
    button.type='button';
    button.textContent=mobile?hand.toUpperCase():key;
    button.title=hand+' photon blaster ('+key+')';
    button.setAttribute('aria-label',button.title);
    (mobile??document.querySelector(side===0?'#left-keys':'.right-keys')!).append(button);
    button.onclick=()=>launch(side);
    return button;
  });
  const notice=document.createElement('div');notice.id='rocket-status';notice.setAttribute('role','status');document.body.append(notice);
  function notify(text:string){
    notice.textContent=text;
    noticeTime=3;
  }
  function explode(target:PlanetTarget){
    const planet=target.mesh;
    if(!planet.isEnabled())return;
    planet.setEnabled(false);
    notify(mobile?'DEBRIS FIELD · HOLD GRAB TO GRIP':'DEBRIS FIELD · HOLD SPACE TO GRIP · ENTER TO ANCHOR');
    effects.impact(planet.position,target.radius);
    const rock=rocks[planets.indexOf(target)];
    for(let i=0;i<32;i++){
      const y=1-2*(i+.5)/32,angle=i*2.399963,r=Math.sqrt(1-y*y),direction=new Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r);
      const chunk=MeshBuilder.CreatePolyhedron('planet debris',{type:1,size:.35+Math.random()*1.3},scene);
      chunk.position=planet.position.add(direction.scale(target.radius*(.7+Math.random()*.25)));chunk.material=rock;chunk.isPickable=false;
      const radius=chunk.getBoundingInfo().boundingSphere.radius;
      const fragment:FragmentBody={root:chunk,radius,mass:Math.round(90+radius**3*120),velocity:direction.scale(.4+Math.random()*1.2),spin:new Vector3(Math.random()*.08,Math.random()*.08,Math.random()*.08),orientation:Quaternion.Identity(),visited:true};
      fragments.push(fragment);onFragment(fragment);
    }
  }
  function launch(side:number){
    if(!canFire())return;
    const blocked=blasters[side].fire(supplies);
    if(blocked){if(blocked!=='Cycling')notify((side===0?'LEFT':'RIGHT')+' · '+blocked);return;}
    buttons[side].classList.add('pressed');
    const origin=emitters[side].computeWorldMatrix(true).getTranslation();
    const direction=camera.getForwardRay().direction.normalize();
    const target=camera.position.add(direction.scale(1500));
    const travel=target.subtract(origin).normalize();
    const missile=new TransformNode('photon bolt '+side,scene);missile.position.copyFrom(origin);
    const axis=Vector3.Cross(Vector3.Up(),travel),angle=Math.acos(Math.max(-1,Math.min(1,travel.y)));
    missile.rotationQuaternion=axis.lengthSquared()>1e-8?Quaternion.RotationAxis(axis.normalize(),angle):Quaternion.RotationAxis(Vector3.Right(),angle);
    const body=MeshBuilder.CreateSphere('photon pulse',{diameter:.14,segments:8},scene);body.scaling.y=4;body.parent=missile;body.material=shell;
    const exhaust=MeshBuilder.CreateCylinder('pulse trail',{height:.65,diameterTop:.08,diameterBottom:0,tessellation:8},scene);exhaust.parent=missile;exhaust.position.y=-.55;exhaust.material=flame;
    const glow=effects.exhaust();
    glow.position.copyFrom(origin);
    glow.scaling.setAll(.1);
    missile.scaling.setAll(.06);
    shots.push({mesh:missile,glow,exhaust,velocity:onLaunch(travel),direction:travel,motorTime:0,age:0});
  }
  window.addEventListener('keydown',event=>{
    if(!['KeyF','KeyJ'].includes(event.code)||event.repeat||event.altKey||event.metaKey||event.ctrlKey)return;
    event.preventDefault();launch(event.code==='KeyF'?0:1);
  });
  function clearTransient(){
    shots.splice(0).forEach(s=>{s.mesh.dispose();s.glow.dispose();});
    effects.reset();noticeTime=0;notice.textContent='';
    buttons.forEach(button=>button.classList.remove('pressed'));
  }
  function reset(){
    clearTransient();
    fragments.splice(0).forEach(f=>f.root.dispose());
    planets.forEach(p=>{p.mesh.setEnabled(true);if(p.initialRotation)p.mesh.rotationQuaternion=p.initialRotation.clone();});blasters.forEach((_,side)=>{blasters[side]=new PhotonBlaster();});notice.textContent='';
  }
  scene.onBeforeRenderObservable.add(()=>{
    if(!canFire())return;
    const dt=Math.min(scene.getEngine().getDeltaTime()/1000,.04);
    buttons.forEach((button,side)=>button.classList.toggle('pressed',blasters[side].flashing));
    effects.update(dt);
    if(noticeTime>0){
      noticeTime-=dt;
      if(noticeTime<=0)notice.textContent='';
    }
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i],previous=shot.mesh.position.clone();
      const burn=Math.min(dt,Math.max(0,1.4-shot.motorTime));
      shot.velocity.addInPlace(shot.direction.scale(70*burn));shot.motorTime+=burn;
      const step=shot.velocity.scale(dt);shot.mesh.position.addInPlace(step);shot.age+=dt;
      const luminous=burn>0;
      shot.exhaust.setEnabled(luminous);
      shot.glow.setEnabled(luminous);
      // Grow the trail as the bolt clears the sleeve, keeping its tail in front of the port.
      const size=Math.min(1,shot.age*11);
      shot.mesh.scaling.setAll(size);
      shot.glow.scaling.setAll(size);
      if(luminous)shot.glow.position.copyFrom(shot.mesh.position).subtractInPlace(shot.direction.scale(.32*size));
      // Swept sphere intersection prevents fast rockets passing through the planet.
      const segmentHit=(center:Vector3,radius:number)=>{
        const offset=previous.subtract(center),a=step.lengthSquared(),b=2*Vector3.Dot(offset,step),c=offset.lengthSquared()-radius*radius;
        if(c<=0)return 0;const d=b*b-4*a*c;if(d<0||a<1e-8)return Infinity;
        const t=(-b-Math.sqrt(d))/(2*a);return t>=0&&t<=1?t:Infinity;
      };
      let nearest=Infinity,planetHit:PlanetTarget|undefined,bodyHit:FragmentBody|undefined;
      planets.forEach(p=>{if(!p.mesh.isEnabled())return;const t=segmentHit(p.mesh.position,p.radius);if(t<nearest){nearest=t;planetHit=p;bodyHit=undefined;}});
      const bodies=Array.from(new Set([...getBodies(),...fragments]));
      bodies.forEach(f=>{
        if(f.root.isDisposed()||!f.root.isEnabled())return;
        let t=Infinity;
        if(f.radius>0)t=segmentHit(f.root.position,f.radius);
        else{
          // Intersect actual platform/ring geometry, leaving ring holes open.
          const length=step.length(),ray=new Ray(previous,step.scale(1/Math.max(length,1e-8)),length);
          for(const mesh of f.root.getChildMeshes()){
            mesh.computeWorldMatrix(true);const hit=ray.intersectsMesh(mesh,false);
            if(hit.hit&&hit.distance<=length)t=Math.min(t,hit.distance/length);
          }
        }
        if(t<nearest){nearest=t;bodyHit=f;planetHit=undefined;}
      });
      if(planetHit)explode(planetHit);
      if(bodyHit&&bodyHit.radius===0){
        // Ring platforms absorb the round but cannot be destroyed.
        onPlatformImpulse(bodyHit,shot.velocity.subtract(bodyHit.velocity).scale(.8));
        notify('IMPACT · MOMENTUM TRANSFERRED');
      }else if(bodyHit){
        effects.impact(bodyHit.root.position,Math.max(.5,bodyHit.radius));
        onDestroy(bodyHit);notify('TARGET DESTROYED');
      }
      if(nearest<Infinity||shot.age>15){shot.mesh.dispose();shot.glow.dispose();shots.splice(i,1);}
    }
  });
  return {reset,clearTransient,blasters};
}
