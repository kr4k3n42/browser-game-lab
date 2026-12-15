import { Scene, FreeCamera, TransformNode, Mesh, MeshBuilder, Vector3, Quaternion, StandardMaterial, Color3, Ray } from '@babylonjs/core';
import { createFlightEffects, mineralColors } from './effects.ts';
import type { PlanetTarget } from './planets';
export type FragmentBody={root:TransformNode;mass:number;radius:number;velocity:Vector3;spin:Vector3;orientation:Quaternion;visited:boolean};

export function addWristRockets(scene:Scene,camera:FreeCamera,hands:TransformNode[],planets:PlanetTarget[],effects:ReturnType<typeof createFlightEffects>,canFire:()=>boolean,onFragment:(fragment:FragmentBody)=>void,onLaunch:(direction:Vector3)=>Vector3,getBodies:()=>FragmentBody[]=()=>[],onDestroy:(body:FragmentBody)=>void=body=>body.root.setEnabled(false),onPlatformImpulse:(body:FragmentBody,impulse:Vector3)=>void=(body,impulse)=>body.velocity.addInPlace(impulse.scale(1/body.mass))){
  const material=(name:string,color:string,emissive=false)=>{
    const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.FromHexString(color);m.specularColor=new Color3(.08,.08,.08);
    if(emissive){m.disableLighting=true;m.emissiveColor=m.diffuseColor;}return m;
  };
  const shell=material('rocket shell','#b5c9cc');
  const flame=material('rocket flame','#ffb75b',true);
  const rocks=planets.map(p=>{
    const rock=material(p.mesh.name+' minerals','#536172');
    rock.diffuseColor=mineralColors[p.mesh.name]??rock.diffuseColor;
    rock.emissiveColor=rock.diffuseColor.scale(.13);
    return rock;
  });
  const mounts=hands.map((hand,i)=>{
    const mount=new TransformNode('wrist launcher '+i,scene);mount.parent=hand;mount.position.set(0,.09,-.04);
    // The glove's integrated wrist module replaces the old exposed cylinder.
    return mount;
  });
  const shots:{mesh:TransformNode;glow:Mesh;exhaust:Mesh;velocity:Vector3;direction:Vector3;motorTime:number;age:number}[]=[];
  const fragments:FragmentBody[]=[];
  let cooldown=0,side=0,noticeTime=0;
  const mobile=document.querySelector('.mobile-holds');
  const fireButton=document.createElement('button');
  fireButton.id='fire-rockets';
  fireButton.type='button';
  fireButton.textContent=mobile?'FIRE':'F';
  fireButton.title='Fire photon launcher (F)';
  fireButton.setAttribute('aria-label',fireButton.title);
  (mobile??document.querySelector('#left-keys')!).append(fireButton);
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
  function launch(){
    if(!canFire()||cooldown>0)return;
    cooldown=.4;
    fireButton.classList.add('pressed');
    const mount=mounts[side++%mounts.length];mount.computeWorldMatrix(true);
    const origin=Vector3.TransformCoordinates(new Vector3(0,0,.22),mount.getWorldMatrix());
    const direction=camera.getForwardRay().direction.normalize();
    const target=camera.position.add(direction.scale(1500));
    const travel=target.subtract(origin).normalize();
    const missile=new TransformNode('fired rocket',scene);missile.position.copyFrom(origin);
    const axis=Vector3.Cross(Vector3.Up(),travel),angle=Math.acos(Math.max(-1,Math.min(1,travel.y)));
    missile.rotationQuaternion=axis.lengthSquared()>1e-8?Quaternion.RotationAxis(axis.normalize(),angle):Quaternion.RotationAxis(Vector3.Right(),angle);
    const body=MeshBuilder.CreateCylinder('rocket',{height:.5,diameter:.09,tessellation:8},scene);body.parent=missile;body.material=shell;
    const nose=MeshBuilder.CreateCylinder('rocket nose',{height:.17,diameterTop:0,diameterBottom:.09,tessellation:8},scene);nose.parent=missile;nose.position.y=.335;nose.material=shell;
    const exhaust=MeshBuilder.CreateCylinder('rocket exhaust',{height:.65,diameterTop:.08,diameterBottom:0,tessellation:8},scene);exhaust.parent=missile;exhaust.position.y=-.55;exhaust.material=flame;
    const glow=effects.exhaust();
    glow.position.copyFrom(origin);
    shots.push({mesh:missile,glow,exhaust,velocity:onLaunch(travel),direction:travel,motorTime:0,age:0});
  }
  fireButton.onclick=launch;
  window.addEventListener('keydown',event=>{if(event.code==='KeyF'&&!event.repeat&&!event.ctrlKey&&!event.metaKey){event.preventDefault();launch();}});
  function clearTransient(){
    shots.splice(0).forEach(s=>{s.mesh.dispose();s.glow.dispose();});
    effects.reset();noticeTime=0;notice.textContent='';
    fireButton.classList.remove('pressed');
  }
  function reset(){
    clearTransient();
    fragments.splice(0).forEach(f=>f.root.dispose());
    planets.forEach(p=>{p.mesh.setEnabled(true);if(p.initialRotation)p.mesh.rotationQuaternion=p.initialRotation.clone();});cooldown=0;notice.textContent='';
  }
  scene.onBeforeRenderObservable.add(()=>{
    if(!canFire())return;
    const dt=Math.min(scene.getEngine().getDeltaTime()/1000,.04);cooldown=Math.max(0,cooldown-dt);
    if(cooldown<=.25)fireButton.classList.remove('pressed');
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
      if(luminous)shot.glow.position.copyFrom(shot.mesh.position).subtractInPlace(shot.direction.scale(.32));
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
  return {reset,clearTransient,get charging(){return cooldown>0;}};
}
