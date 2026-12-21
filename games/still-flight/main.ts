import { insulation } from './insulation';
import { coating } from './paint';
import { Engine, Scene, FreeCamera, Vector3, Quaternion, Matrix, Color3, Color4, HemisphericLight, DirectionalLight, TransformNode, type ShaderMaterial } from '@babylonjs/core';
import './style.css';
import { SuitSupplies } from './supplies';
import { createVisor } from './visor';
import { createLocker, createHullFragment, lockerStock } from './salvage';
import { createSalvagePanel } from './salvagePanel';
import { createInspection } from './inspection';
import { createFinish, inkSuit, createStation, createBond } from './hardware';
import { createReflections } from './reflections';
import { createGlove } from './gloves';
import { createNoiseAtlas } from './surface';
import { createSky } from './sky';
import { createFlightEffects } from './effects';
import { createAstronautBody, pilotEyeOffset, maxLookDown } from './body';
import { createMobileControls, isMobileFlight } from './mobile';
import { addWristRockets } from './rockets';
import { updatePlanetRotation } from './planets';
import { driftCargo, wakeDrift } from './drift';
import { createCrossroads } from './crossroads';
import { exits, gravityRisk, stabilize, suitAcceleration, type Region } from './passage';
import { launchMomentum } from './recoil';
import { createFlightTutorial } from './tutorial';
import { createSuitCommentary } from './commentary';
import { boxContact, artifactContact, boxesContact, collisionImpulse, deckHalf, deckCenter,
  rimRadius, rimTube, deckLength, stationBounds, launchPositions, pilotStart,
  surfaceGap, gripReach, gripSpeed, hardImpactSpeed, SuitIntegrity } from './collision';
import { createLaunchFeedback } from './launch';
import { RingField, thrustStep, cruise } from './rings';
import { GravitationalTether, pickTether, motionRelativeTo, canMatchTetherSpin, acquisitionRange, breakRange, type TetherEvent } from './tether';
import { createTetherDisplay } from './tetherDisplay';

const canvas=document.querySelector<HTMLCanvasElement>('#flight')!;
const engine=new Engine(canvas,true),scene=new Scene(engine);
scene.clearColor=new Color4(.003,.006,.015,1);
const camera=new FreeCamera('eyes',Vector3.Zero(),scene);camera.inputs.clear();camera.minZ=.03;
let baseLens=1.15;
function fitVisor(){
  // Preserve the horizon and outer exits when the game shares a narrow
  // desktop window with the editor. Wide screens keep the original lens.
  const aspect=engine.getAspectRatio(camera);
  camera.fov=baseLens=Math.max(1.15,Math.min(1.53,2*Math.atan(.88/aspect)));
}
fitVisor();
camera.updateUpVectorFromRotation=true;
new HemisphericLight('ambient',new Vector3(0,1,0),scene).intensity=.18;
const sunDirection=new Vector3(.54,.438,1).normalize();
const sunlight=new DirectionalLight('system-sun',sunDirection.scale(-1),scene);
sunlight.diffuse=new Color3(1,.94,.82);sunlight.intensity=1.4;
const compact=isMobileFlight();
const atlas=createNoiseAtlas(scene,compact);
const finish=createFinish(scene,atlas,sunDirection);

const wreckFinish=coating(scene,atlas,sunDirection,'wreck');
const ringFinish=coating(scene,atlas,sunDirection,'ring');
const minerals=coating(scene,atlas,sunDirection,'rock');
const flakes=insulation(scene,wreckFinish,compact?34:90);
flakes.cloud.position.copyFrom(pilotStart());
const starShell=createSky(scene,sunDirection,atlas,compact);
const crossroads=createCrossroads(scene,starShell,atlas,sunDirection,compact,minerals);
const {transit,planets:planetSystem}=crossroads;
const positions=launchPositions();
const anchors=positions.map((position,i)=>createStation(scene,ringFinish,position,i));
const cargo=anchors.map((ring,i)=>({root:ring.parent as TransformNode, mass:180+i*100,radius:0, velocity:Vector3.Zero(), spin:Vector3.Zero(), orientation:Quaternion.Identity(), visited:false}));
const field=new RingField(cargo);
const available=(i:number)=>cargo[i].root.isEnabled()&&!transit.falling(cargo[i]);
const bonds=[createBond(scene,ringFinish),createBond(scene,ringFinish)];
function illuminate(){
  bonds.forEach(({root,shader},k)=>{
    const i=field.linked[k],j=field.linked[k+1];
    const on=j!==undefined&&available(i)&&available(j);
    root.setEnabled(on);
    if(on){
      root.position.copyFrom(cargo[i].root.position);
      root.rotationQuaternion=cargo[i].orientation;
      shader.setFloat('phase',field.time);
    }
  });
  anchors.forEach((ring,i)=>{
    (ring.material as ShaderMaterial).setFloat('held',Number(held===i))
      .setFloat('joined',field.includes(i)?1:field.pull[i])
      .setFloat('pulse',field.flash[i]).setFloat('time',field.time);
  });
}
function cargoHighlight(index:number,gripped:boolean){
  if(index<3)return;
  const mesh=cargo[index].root;
  const pieces='renderOutline' in mesh?[mesh]:mesh.getChildMeshes();
  for(const piece of pieces){
    const fragment=piece as import('@babylonjs/core').Mesh;
    fragment.renderOutline=gripped;
    fragment.outlineColor=Color3.FromHexString('#efb75d');
    fragment.outlineWidth=.035;
  }
}
const astronautMass=100;
const helmet=document.querySelector<HTMLElement>('#helmet')!;
const {updateVisor,updateVision}=createVisor(helmet);
// Shots follow the camera's center ray even during a head glance.
const reticle=document.querySelector('.cross')!;
helmet.append(reticle);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let displayTime=0;
function handReadings(){return wristRockets.blasters.map(b=>b.display);}
const gloveLight=new Color4(0,0,0,0);
function updateGloveDisplays(hazard:boolean){
  const leftGlass=hands[0].tablet.screen.material as ShaderMaterial;
  const transfer=salvage.transferring;
  const airStatus=integrity.percent<100?1:supplies.oxygen<=25?.75:0;
  leftGlass.setFloat('airLevel',supplies[transfer??'oxygen']/100)
    .setFloat('leaking',transfer==='battery'?3:transfer==='oxygen'?2:airStatus);
  // Sample the visor once for both hands, including reduced-motion styles.
  // Ordinary flight needs no style reads.
  const waking=helmet.dataset.wake==='awake';
  const power=!active?0:waking?Number(getComputedStyle(reticle).opacity):1;
  gloveLight.a=0;
  if(hazard||helmet.dataset.wake){
    const light=getComputedStyle(helmet,hazard?'::after':'::before');
    gloveLight.fromHexString(light.getPropertyValue('--light').trim());
    gloveLight.a*=Number(light.opacity);
  }
  optics.update(velocity.length(),angular.length(),power,gloveLight,handReadings(),displayTime);
}
let impactFlash=0;
let integrity=new SuitIntegrity();
const supplies=new SuitSupplies();
let wakeTime=0,initialLeakPending=true;
function suitImpact(target:object,closing:number){
  if(closing<hardImpactSpeed)return;
  impactFlash=.9;
  integrity.hit(target,closing);
}
function updateCollisionWarning(dt:number){
  impactFlash=Math.max(0,impactFlash-dt);
  let imminent=false;
  const danger=cargo.map((c,i)=>{
    if(held===i||field.paired(i,held)||!available(i))return false;
    const relative=velocity.subtract(c.velocity),offset=c.root.position.subtract(position);
    const speedSquared=relative.lengthSquared();
    if(speedSquared<1)return false;
    const distance=offset.length(),closing=Vector3.Dot(relative,offset)/Math.max(distance,.001);
    const time=Vector3.Dot(offset,relative)/speedSquared;
    // Predict a near pass in the next five seconds, rather than warning on speed alone.
    if(closing<=1||time<=0||time>=5)return false;
    const near=offset.subtract(relative.scale(time));
    const risk=c.radius>0?near.length()<c.radius+.5:suitContacts.some(pt=>{
      const local=rotate(rotate(pt,body).subtract(near),c.orientation.conjugate());
      return !!artifactContact(local,i,.34);
    });
    if(risk&&(distance<2.5||time<1.2))imminent=true;
    return risk;
  }).some(Boolean);
  helmet.classList.toggle('collision-warning',danger&&impactFlash===0);
  helmet.classList.toggle('hard-impact',impactFlash>0);
  helmet.style.setProperty('--impact-opacity',String(Math.min(1,impactFlash/.3)));
  const stable=attached?velocity.subtract(cargo[held].velocity).length()<.02:velocity.length()<.02&&angular.length()<.005;
  const state=imminent||impactFlash>0?'imminent':danger?'warning':stable?'stable':'drifting';
  flightStatus.dataset.state=state;flightStatus.textContent='';
  flightStatus.setAttribute('aria-label',state==='imminent'?'Collision imminent or hard impact':state==='warning'?'Impact warning':state==='stable'?'Stable':'Drifting');
  flightStatus.title=flightStatus.getAttribute('aria-label')!;
  return danger||impactFlash>0;
}
// Navigation stays on the helmet, independent of the head-glance HUD offset.
const navigation=document.createElement('div');navigation.id='edge-navigation';
navigation.setAttribute('aria-hidden','true');document.body.append(navigation);
function formatMass(kg:number){
  if(!Number.isFinite(kg)||kg<=0)return 'MASS UNRESOLVED';
  const units:[[number,string],[number,string],[number,string],[number,string]]=[[1e12,'billion tonnes'],[1e9,'million tonnes'],[1e3,'tonnes'],[1,'kg']];
  const [scale,unit]=units.find(([scale])=>kg>=scale)??units[3];
  return `≈${(kg/scale).toLocaleString('en-US',{maximumFractionDigits:1})} ${unit}`;
}
const makeBeacon=(c:typeof cargo[number])=>{const marker=document.createElement('div');marker.className='edge-beacon';marker.innerHTML='<span class="beacon-chevron">›</span><span class="beacon-label"><span class="beacon-name"></span><br><span class="beacon-distance"></span><br><span class="beacon-rate"></span></span>';marker.querySelector('.beacon-name')!.textContent=formatMass(c.mass);navigation.append(marker);marker.title='Estimated mass: '+formatMass(c.mass);return marker;};
const beacons=cargo.map(makeBeacon);
function addCargo(c:typeof cargo[number]){
  cargo.push(c);beacons.push(makeBeacon(c));
}
const gateMarkers=exits.map(()=>{
  const marker=document.createElement('div');
  marker.className='edge-beacon route';
  marker.innerHTML='<span class="beacon-chevron">›</span><span class="route-tag"></span>';
  navigation.append(marker);return marker;
});
const launchFX=createLaunchFeedback(scene,camera,compact);
const crossingVeil=document.createElement('div');
crossingVeil.id='crossing-veil';crossingVeil.hidden=true;
const arrivalLabel=document.createElement('div');
arrivalLabel.id='arrival';arrivalLabel.hidden=true;arrivalLabel.setAttribute('role','status');
document.body.append(crossingVeil,arrivalLabel);
let arrivalTime=0;
function updateNavigation(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const border=parseFloat(getComputedStyle(document.querySelector('#helmet')!).borderTopWidth);
  const inset=border+20,halfW=w/2-inset,halfH=h/2-inset;
  if(halfW<=0||halfH<=0)return;
  const rx=Math.max(1,w*.2-inset),ry=Math.max(1,h*.2-inset);
  const inside=(x:number,y:number)=>{
    if(Math.abs(x)>halfW||Math.abs(y)>halfH)return false;
    const cx=Math.max(0,Math.abs(x)-(halfW-rx))/rx,cy=Math.max(0,Math.abs(y)-(halfH-ry))/ry;
    return cx*cx+cy*cy<=1;
  };
  const inverse=camera.rotationQuaternion!.conjugate(),tan=Math.tan(camera.fov/2),aspect=engine.getAspectRatio(camera);
  gateMarkers.forEach((marker,i)=>{
    const gate=transit.gates[i];
    marker.hidden=!gate||transit.inTransit;
    if(marker.hidden)return;
    const rel=rotate(gate.center.subtract(camera.position),inverse);
    const depth=Math.max(.001,Math.abs(rel.z)),dist=rel.length();
    const x=rel.x/depth/tan/aspect*w/2,y=-rel.y/depth/tan*h/2;
    const shown=rel.z>0&&inside(x,y);
    if(shown&&!gate.white&&velocity.length()>cruise&&Math.hypot(x,y)<.18*h){
      marker.hidden=true;return;
    }
    const arrow=marker.querySelector<HTMLElement>('.beacon-chevron')!;
    arrow.hidden=shown;
    let px=x,py=y;
    const tag=marker.querySelector<HTMLElement>('.route-tag')!;
    if(shown){
      const size=gate.radius*h/(2*tan*depth);
      py+=size+18;
      if(py>halfH-15)py=y-size-18;
      if(Math.abs(py)>halfH-8){marker.hidden=true;return;}
      px=Math.max(66-halfW,Math.min(halfW-66,px));
    }else{
      const angle=Math.hypot(x,y)<.01?Math.PI/2:Math.atan2(y,x);
      const dx=Math.cos(angle),dy=Math.sin(angle);
      let lo=0,hi=Math.hypot(w,h);
      for(let j=0;j<16;j++){
        const r=(lo+hi)/2;
        if(inside(dx*r,dy*r))lo=r;else hi=r;
      }
      px=dx*lo;py=dy*lo;
      arrow.style.transform='rotate('+angle+'rad)';
    }
    marker.style.left=w/2+px+'px';marker.style.top=h/2+py+'px';
    marker.style.color=gate.white?['#a9edff','#d9c8ff','#ffd7aa'][i]:'#ffcb98';
    tag.hidden=!shown&&gate.white&&i!==1;
    tag.style.left=shown?'0px':-Math.sign(px)*Math.min(80,Math.abs(px))+'px';
    tag.style.top=shown?'0px':-Math.sign(py)*Math.min(21,Math.abs(py))+'px';
    tag.textContent=dist.toFixed(1)+' m';
  });
  // Mark the nearest linked ring still ahead, from either end of the lane.
  const group=field.linked;
  let lead=-1;
  if(group.length){
    const forward=Vector3.Forward().applyRotationQuaternion(camera.rotationQuaternion!);
    let closest=Infinity;
    for(const j of group){
      const offset=cargo[j].root.position.subtract(camera.position);
      const score=offset.lengthSquared()+(Vector3.Dot(offset,forward)>0?0:1e9);
      if(score<closest){lead=j;closest=score;}
    }
    if(field.includes(held))lead=held;
    if(field.includes(tether.index))lead=tether.index;
  }
  cargo.forEach((c,i)=>{
    const contact = i===tether.index ? tether.point(camera.position) : undefined;
    const delta=(contact?.point??c.root.position).subtract(camera.position),local=rotate(delta,inverse);
    const depth=Math.max(Math.abs(local.z),.001);
    const x=local.x/depth/tan/aspect*w/2,y=-local.y/depth/tan*h/2;
    const marker=beacons[i];
    const distance=delta.length(),visible=local.z>0&&inside(x,y);
    marker.hidden=!available(i)||distance<.1||field.includes(i)&&i!==lead||!!contact&&tetherDisplay.marked();
    if((i<3||lockerStock(c.root))&&!marker.hidden){
      const name=marker.querySelector<HTMLElement>('.beacon-name')!;
      const stock=lockerStock(c.root);
      if(stock&&distance<14)c.root.metadata.identified=true;
      let label=formatMass(field.includes(i)?field.mass(i):c.mass);
      if(stock&&c.root.metadata.identified){
        label=stock.oxygen+stock.battery+stock.patches>0?'SALVAGE':'EMPTY LOCKER';
        marker.classList.add('known-locker');
      }
      if(name.textContent!==label)name.textContent=label;
    }
    if(marker.hidden)return;
    // Behind the astronaut, choose the shortest turn; exactly aft uses the lower edge.
    const length=Math.hypot(x,y);
    // At the reticle, keep the readout to the right, clear of the lesson and rim.
    const centered=visible&&length<46;
    let dx=centered?-1:length>.001?x/length:0,dy=centered?0:length>.001?y/length:1;
    // Stagger markers where the apertures line up in projection.
    if(i<3&&visible&&length<.17*h){
      const a=[2.7,.36,-2.5][i];
      dx=Math.cos(a);dy=Math.sin(a);
    }
    let markerX:number,markerY:number;
    if(visible){
      // Keep the ring clear: the chevron tip points toward its projected center.
      const projectedRadius=(c.radius||rimRadius+rimTube)*h/(2*depth*tan);
      const clearance=(centered||i<3&&length<.17*h)?Math.max(32,Math.min(halfW-96,projectedRadius+12)):28;
      markerX=x-dx*clearance;markerY=y-dy*clearance;
    }else{
      let lo=0,hi=Math.hypot(w,h);
      for(let step=0;step<20;step++){const mid=(lo+hi)/2;if(inside(dx*mid,dy*mid))lo=mid;else hi=mid;}
      markerX=dx*lo;markerY=dy*lo;
    }
    marker.style.left=`${w/2+markerX}px`;marker.style.top=`${h/2+markerY}px`;
    marker.classList.toggle('attached-beacon',held===i);
    marker.querySelector<HTMLElement>('.beacon-chevron')!.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;
    const label=marker.querySelector<HTMLElement>('.beacon-label')!;
    const pointVelocity=contact?c.velocity.add(Vector3.Cross(c.spin,contact.point.subtract(c.root.position))):c.velocity;
    const closing=Vector3.Dot(velocity.subtract(pointVelocity),delta.scale(1/distance));
    const rate=Math.abs(closing)<.005?0:closing;
    label.querySelector<HTMLElement>('.beacon-distance')!.textContent=`${distance.toFixed(1)} m`;
    const speedLabel=label.querySelector<HTMLElement>('.beacon-rate')!;
    speedLabel.textContent=`${rate>0?'+':''}${rate.toFixed(2)} m/s`;
    speedLabel.dataset.motion=rate>0?'closing':rate<0?'receding':'neutral';
    label.style.transform=`translate(${-dx*76}px,${-dy*42}px)`;
  });
}
let held=-1;
let latched=false;
let gripOffset=Vector3.Zero(),gripOrientation=Quaternion.Identity();
function rotate(v:Vector3,q:Quaternion){return Vector3.TransformNormal(v,Matrix.FromQuaternionToRef(q,Matrix.Identity()));}
function releaseGrip(){
  if(held<0)return;
  salvage.disconnect();
  const c=cargo[held],offset=rotate(gripOffset,c.orientation);
  velocity=c.velocity.add(Vector3.Cross(c.spin,offset));
  angular=rotate(c.spin,body.conjugate());
  cargoHighlight(held,false);
  held=-1;attached=false;latched=false;
  message.textContent='Released. Cargo and astronaut retain momentum.';
}
function gripTarget(){
  let index=-1,nearest=Infinity,tooFast=false;
  if(held>=0||transit.inTransit)return {index,tooFast};
  cargo.forEach((c,i)=>{
    if(tether.connected && i!==tether.index)return;
    if(!available(i)||Vector3.DistanceSquared(position,c.root.position)>((c.radius||stationBounds)+gripReach)**2)return;
    const offset=position.subtract(c.root.position);
    const distance=surfaceGap(rotate(offset,c.orientation.conjugate()),i,c.radius);
    if(distance>gripReach)return;
    // Match the motion at the attachment point, including a spinning deck.
    const relative=motionRelativeTo({position,velocity,angular,body},c);
    if(relative.velocity.lengthSquared()>=gripSpeed**2){tooFast=true;return;}
    if(distance<nearest){nearest=distance;index=i;}
  });
  return {index,tooFast};
}
let gripHintUntil=0;
function grab(){
  if(held>=0)return;
  const {index}=gripTarget();
  if(index<0){gripHintUntil=performance.now()+850;return;}
  tether.disconnect();
  gripHintUntil=0;
  const c=cargo[index],total=astronautMass+c.mass;
  field.forget('pilot');field.forget(c);
  c.spin=c.spin.scale(c.mass/total).add(rotate(angular,body).scale(astronautMass/total));
  const offset=position.subtract(c.root.position);
  // The grip solver adds the tangential velocity back at the pilot's position.
  // Subtract it here or a synchronized grab gives both bodies a second kick.
  const atCenter=velocity.subtract(Vector3.Cross(c.spin,offset));
  c.velocity=c.velocity.scale(c.mass/total).add(atCenter.scale(astronautMass/total));
  gripOffset=rotate(offset,c.orientation.conjugate());
  gripOrientation=c.orientation.conjugate().multiply(body);
  held=index;attached=true;
  if(lockerStock(c.root))c.root.metadata.identified=true;
  cargoHighlight(index,true);
  message.textContent='Grip secured. Thrusters now move the combined mass. Release Space to let go; Enter secures the anchor.';
}
const suitContacts=[new Vector3(),new Vector3(0,-.4,0),new Vector3(0,-.8,0),
  ...[-1,1].flatMap(s=>[new Vector3(s*.21,-1.22,.41),new Vector3(s*.28,-1.76,.47)])];
function bumpStations(){
  // Suit-local contact samples include the two flexed legs.
  for(let i=0;i<cargo.length;i++){
    const c=cargo[i];
    if(i===held||field.paired(i,held)||!available(i))continue;
    if(Vector3.DistanceSquared(c.root.position,position)>((c.radius||stationBounds)+2.3)**2)continue;
    for(const localPoint of suitContacts){
      const sample=position.add(rotate(localPoint,body));
      const local=rotate(sample.subtract(c.root.position),c.orientation.conjugate());
      const distance=local.length();
      const hit=c.radius>0?(distance<c.radius+.32?{normal:distance>1e-6?local.scale(1/distance):Vector3.Up(),depth:c.radius+.32-distance}:null):artifactContact(local,i,.32);
      if(!hit)continue;
      const normal=rotate(hit.normal,c.orientation),invA=1/(astronautMass+(cargo[held]?.mass??0)),invB=1/c.mass,total=invA+invB;
      position.addInPlace(normal.scale((hit.depth+.001)*invA/total));
      c.root.position.subtractInPlace(normal.scale((hit.depth+.001)*invB/total));
      const closing=Vector3.Dot(velocity.subtract(c.velocity),normal);
      if(closing<0){
        suitImpact(c,-closing);
        const impulse=-(1+.12)*closing/total;
        velocity.addInPlace(normal.scale(impulse*invA));
        c.velocity.subtractInPlace(normal.scale(impulse*invB));
        message.textContent='Suit contact. Momentum transferred.';
      }
    }
  }
}
function bumpPlanets(){
  for(const planet of planetSystem){
    const {mesh,radius}=planet;
    if(!mesh.isEnabled()||Vector3.DistanceSquared(position,mesh.position)>(radius+2.3)**2)continue;
    for(const pt of suitContacts){
      const delta=position.add(rotate(pt,body)).subtractInPlace(mesh.position);
      const depth=radius+.32-delta.length();
      if(depth<=0)continue;
      const normal=delta.normalize();
      position.addInPlace(normal.scale(depth+.001));
      const closing=-Vector3.Dot(velocity,normal);
      if(closing<=0)continue;
      suitImpact(planet,closing);
      velocity.addInPlace(normal.scale(1.12*closing));
    }
  }
}
function resolveSuitContacts(){
  if(held<0){
    bumpStations();
    bumpPlanets();
    return;
  }
  // A latched pilot can still be struck by a third body. Carry the
  // separation and impulse back to the attachment without breaking it.
  const c=cargo[held],offset=rotate(gripOffset,c.orientation);
  const tangent=Vector3.Cross(c.spin,offset);
  position=c.root.position.add(offset);body=c.orientation.multiply(gripOrientation);
  velocity=c.velocity.add(tangent);angular=rotate(c.spin,body.conjugate());
  bumpStations();
  bumpPlanets();
  c.root.position.copyFrom(position).subtractInPlace(offset);
  c.velocity.copyFrom(velocity).subtractInPlace(tangent);
}
function collideCargo(){
  function resolve(a:number,b:number,normal:Vector3,ma:number,mb:number){
    const ca=cargo[a],cb=cargo[b];
    const closing=Vector3.Dot(ca.velocity.subtract(cb.velocity),normal);
    const impulse=collisionImpulse(ca.velocity,cb.velocity,normal,ma,mb);
    if(impulse>0&&(held===a||held===b))suitImpact(held===a?cb:ca,closing);
    return impulse;
  }
  const box=(i:number)=>({center:cargo[i].root.position.add(rotate(deckCenter(i),cargo[i].orientation)),half:deckHalf(i),orientation:cargo[i].orientation});
  for(let a=0;a<cargo.length;a++)for(let b=a+1;b<cargo.length;b++){
    const ca=cargo[a],cb=cargo[b];
    if(!available(a)||!available(b)||field.paired(a,b))continue;
    if(!ca.radius&&cb.radius){
      // A loose fragment can pass through the opening. Resolve contact
      // against the actual rim or deck instead of a solid bounding ball.
      const delta=cb.root.position.subtract(ca.root.position);
      if(delta.lengthSquared()>(stationBounds+cb.radius)**2)continue;
      const hit=artifactContact(rotate(delta,ca.orientation.conjugate()),a,cb.radius);
      if(hit){
        const normal=rotate(hit.normal,ca.orientation);
        const ma=ca.mass+(a===held?astronautMass:0),mb=cb.mass+(b===held?astronautMass:0);
        ca.root.position.subtractInPlace(normal.scale(hit.depth*mb/(ma+mb)));
        cb.root.position.addInPlace(normal.scale(hit.depth*ma/(ma+mb)));
        resolve(a,b,normal,ma,mb);
      }
      continue;
    }
    if(ca.radius>0||cb.radius>0){
      const delta=cb.root.position.subtract(ca.root.position),distance=delta.length(),radius=ca.radius+cb.radius;
      if(distance<radius){
        const normal=distance>1e-6?delta.scale(1/distance):Vector3.Right(),ma=ca.mass+(held===a?astronautMass:0),mb=cb.mass+(held===b?astronautMass:0);
        const depth=radius-distance+.001;
        ca.root.position.subtractInPlace(normal.scale(depth*mb/(ma+mb)));cb.root.position.addInPlace(normal.scale(depth*ma/(ma+mb)));
          resolve(a,b,normal,ma,mb);
      }
      continue;
    }
    if(Vector3.DistanceSquared(ca.root.position,cb.root.position)>(2*stationBounds)**2)continue;
    const separation=cb.root.position.subtract(ca.root.position);
    if(Math.abs(Vector3.Dot(separation,rotate(Vector3.Forward(),ca.orientation)))>deckLength*2+.15
      &&Math.abs(Quaternion.Dot(ca.orientation,cb.orientation))>.999999)continue;
    let hit=boxesContact(box(a),box(b));
    // Ring rims use small spheres against the other base; their holes stay open.
    if(!hit)for(const [source,target] of [[a,b],[b,a]]){
      for(let k=0;k<32;k++){
        const angle=k*Math.PI/16;
        const point=cargo[source].root.position.add(rotate(new Vector3(Math.cos(angle)*rimRadius,Math.sin(angle)*rimRadius,0),cargo[source].orientation));
        const targetBox=box(target);
        const local=rotate(point.subtract(targetBox.center),cargo[target].orientation.conjugate());
        const contact=boxContact(local,Vector3.Zero(),targetBox.half,rimTube);
        if(contact){const n=rotate(contact.normal,cargo[target].orientation);hit={normal:source===a?n.scale(-1):n,depth:contact.depth};break;}
      }
      if(hit)break;
    }
    if(!hit)for(let k=0;k<48&&!hit;k++){
      const theta=k*Math.PI/24;
      const pt=rotate(new Vector3(Math.cos(theta)*rimRadius,Math.sin(theta)*rimRadius,0),ca.orientation);
      const local=rotate(pt.subtract(separation),cb.orientation.conjugate());
      const overlap=artifactContact(local,b,rimTube);
      if(overlap)hit={normal:rotate(overlap.normal,cb.orientation).negate(),depth:overlap.depth};
    }
    if(!hit)continue;
    const ma=ca.mass+(held===a?astronautMass:0),mb=cb.mass+(held===b?astronautMass:0),invA=1/ma,invB=1/mb;
    ca.root.position.subtractInPlace(hit.normal.scale((hit.depth+.001)*invA/(invA+invB)));
    cb.root.position.addInPlace(hit.normal.scale((hit.depth+.001)*invB/(invA+invB)));
    if(resolve(a,b,hit.normal,ma,mb)>0){
      message.textContent='Contact. Momentum exchanged between objects.';
    }
  }
}
const suit=new TransformNode('suit',scene);
const hands=[-1,1].map(side=>createGlove(scene,suit,finish,side));
let reach=0;
const poseThrust=Vector3.Zero(),poseTurn=Vector3.Zero();
const updateBody=createAstronautBody(scene,suit,finish,hands);
inkSuit(scene,suit);
const optics=createReflections(scene,camera,suit,hands,atlas,finish,sunDirection,compact,cargo.map(c=>c.root));
const reassurance=document.createElement('div');reassurance.id='suit-reassurance';reassurance.hidden=true;
reassurance.setAttribute('role','status');reassurance.setAttribute('aria-live','polite');document.body.append(reassurance);
const calmMessages=[
  'Take a breath. Then another. The stars can wait.',
  'There is no up here. You have not been holding the universe upside down.',
  'Feeling a little spaced out? That is technically correct.',
  'Small inputs. Slow corrections. You are flying a suit, not arguing with it.',
  'Hold S to stabilize. Panic remains an unsupported propulsion system.',
  'Coasting is not failure. It is physics doing its very specific job.',
  'Check your closing speed. That object is not expecting a hug at six metres per second.',
  'One thing at a time: breathe, orient, then make a small correction.',
  'Your suit believes in you. Its confidence is not a substitute for braking.',
  'You do not need to solve all of space right now. Just the next few metres.'
];
let calmIndex=-1;
window.addEventListener('keydown',event=>{
  if(event.code==='Tab'&&!event.repeat&&active&&!paused){
    calmIndex=(calmIndex+1)%calmMessages.length;reassurance.textContent=calmMessages[calmIndex];
  }
});
let position=pilotStart(),velocity=Vector3.Zero(),angular=Vector3.Zero(),body=Quaternion.Identity();
let headX=0,headY=0,looking=false,active=false,paused=false,diagnostics=false,attached=false;
const mouseButtons=new Set<number>();
const keys=new Set<string>();const telemetry=document.querySelector('#telemetry')!,message=document.querySelector('#message')!,hud=document.querySelector<HTMLElement>('#hud')!,button=document.querySelector<HTMLButtonElement>('#start')!;
const actionLabels:Record<string,string>={KeyQ:'Roll left',KeyW:'Forward',KeyE:'Roll right',KeyA:'Strafe left',KeyS:'Stabilize',KeyD:'Strafe right',KeyZ:'Headward',KeyX:'Reverse',KeyC:'Footward',Space:'Grab',Enter:'Anchor',NumpadEnter:'Anchor',ArrowUp:'Pitch up',ArrowDown:'Pitch down',ArrowLeft:'Yaw left',ArrowRight:'Yaw right',Tab:'Palm diagnostics',MouseLeft:'Head glance',MouseRight:'Head glance',ShiftLeft:'Headward',ShiftRight:'Headward'};
document.querySelector('#left-keys')!.innerHTML=['Q','W','E','A','S','D','Z','X','C'].map(letter=>'<kbd data-code="Key'+letter+'">'+letter+'</kbd>').join('');
const keyTiles=Array.from(document.querySelectorAll<HTMLElement>('[data-code]'));
let advancedTelemetry=false;
const ctrlTile=document.createElement('kbd');ctrlTile.className='ctrl-key';ctrlTile.textContent='CTRL';
document.querySelector('.left-cluster')!.append(ctrlTile);
window.addEventListener('keydown',event=>{
  if(active&&(event.code==='ControlLeft'||event.code==='ControlRight')&&!event.repeat){
    advancedTelemetry=!advancedTelemetry;ctrlTile.classList.toggle('pressed',advancedTelemetry);
    ctrlTile.setAttribute('aria-label','Advanced telemetry '+(advancedTelemetry?'on':'off'));
  }
});
const actionName=document.querySelector<HTMLElement>('#action-name')!;
const gameTitle=document.createElement('div');gameTitle.id='game-title';gameTitle.textContent='STILL';document.body.append(gameTitle);
const flightStatus=document.createElement('div');flightStatus.id='flight-status';document.body.append(flightStatus);
const motionReadout=document.createElement('div');motionReadout.id='motion-readout';document.body.append(motionReadout);
const driftInstrument=document.createElement('div');driftInstrument.id='drift-instrument';
driftInstrument.innerHTML='<div class="drift-dial" aria-label="Suit-relative lateral drift"><span class="dial-up">+Y</span><span class="dial-right">+X</span><span class="drift-dot"></span></div><div class="axial-gauge"><span>FWD</span><div class="axial-track"><span class="axial-fill"></span></div><span>REV</span></div>';
document.body.append(driftInstrument);
driftInstrument.querySelectorAll('.axial-gauge>span').forEach(label=>label.remove());
const rotationInstrument=document.createElement('div');rotationInstrument.className='rotation-instrument';
rotationInstrument.innerHTML='<div class="rotation-heading">ROTATION</div><div class="drift-dial rotation-dial" aria-label="Pitch and yaw rotation rates"><span class="dial-up">P</span><span class="dial-right">Y</span><span class="rotation-dot"></span></div><div class="roll-gauge"><span>R</span><div class="axis-track"><span class="roll-fill"></span></div></div>';
driftInstrument.append(rotationInstrument);
rotationInstrument.querySelector('.rotation-heading')!.remove();
const rollGauge=rotationInstrument.querySelector<HTMLElement>('.roll-gauge')!;
rollGauge.querySelector('span')!.remove();
driftInstrument.querySelector('.axial-gauge')!.append(rollGauge);
driftInstrument.querySelector<HTMLElement>('.dial-up')!.textContent='Y';
const xLabel=driftInstrument.querySelector<HTMLElement>('.dial-right')!;
xLabel.textContent='◀';xLabel.className='dial-left';
driftInstrument.querySelector<HTMLElement>('.dial-up')!.textContent='▲';
rotationInstrument.querySelector<HTMLElement>('.dial-up')!.textContent='▲';
rotationInstrument.querySelector<HTMLElement>('.dial-right')!.textContent='▶';
const rotationDot=rotationInstrument.querySelector<HTMLElement>('.rotation-dot')!,rollFill=rollGauge.querySelector<HTMLElement>('.roll-fill')!;
const driftDot=driftInstrument.querySelector<HTMLElement>('.drift-dot')!,axialFill=driftInstrument.querySelector<HTMLElement>('.axial-fill')!;
const instruments=[{title:'VELOCITY · m/s',axes:['X','Y','Z'],scale:2},{title:'ROTATION · °/s',axes:['P','Y','R'],scale:30}];
const motionTiles=instruments.flatMap(instrument=>{
  const group=document.createElement('section');group.className='motion-group';
  const heading=document.createElement('div');heading.className='motion-heading';heading.textContent=instrument.title;group.append(heading);
  const row=document.createElement('div');row.className='motion-axes';group.append(row);motionReadout.append(group);
  return instrument.axes.map(axis=>{
    const tile=document.createElement('div');tile.className='motion-axis';
    tile.innerHTML='<span class="axis-label">'+axis+'</span><span class="axis-value">0.00</span><div class="axis-track"><span class="axis-fill"></span></div>';
    tile.title=instrument.title+' · '+axis+' · bar full scale ±'+instrument.scale;
    row.append(tile);return {tile,value:tile.querySelector<HTMLElement>('.axis-value')!,fill:tile.querySelector<HTMLElement>('.axis-fill')!,scale:instrument.scale};
  });
});
function updateMotionReadout(){
  motionReadout.hidden=!advancedTelemetry;
  const local=rotate(velocity,body.conjugate());
  // Fixed ±2 m/s scale, clamped at the rim; numbers retain the full readings.
  let dialX=Math.abs(local.x)<.01?0:local.x/2,dialY=Math.abs(local.y)<.01?0:local.y/2;
  const radius=Math.hypot(dialX,dialY);
  if(radius>1){dialX/=radius;dialY/=radius;}
  driftDot.style.transform=`translate(${dialX*36}px,${-dialY*36}px)`;
  const axial=Math.abs(local.z)<.01?0:Math.max(-1,Math.min(1,local.z/2));
  axialFill.style.top=`${axial>0?50-axial*50:50}%`;
  axialFill.style.height=`${Math.abs(axial)*50}%`;
  driftInstrument.querySelector('.drift-dial')!.classList.toggle('gauge-moving',Math.hypot(local.x,local.y)>=.02);
  driftInstrument.querySelector('.axial-track')!.classList.toggle('gauge-moving',Math.abs(local.z)>=.02);
  const degrees=180/Math.PI;
  let yaw=angular.y*degrees/30,pitch=angular.x*degrees/30;
  if(Math.abs(angular.y*degrees)<.05)yaw=0;
  if(Math.abs(angular.x*degrees)<.05)pitch=0;
  const rotationRadius=Math.hypot(yaw,pitch);
  if(rotationRadius>1){yaw/=rotationRadius;pitch/=rotationRadius;}
  rotationDot.style.transform=`translate(${yaw*36}px,${pitch*36}px)`;
  const roll=Math.abs(angular.z*degrees)<.05?0:Math.max(-1,Math.min(1,angular.z*degrees/30));
  rollFill.style.left=`${roll<0?50-Math.abs(roll)*50:50}%`;
  rollFill.style.width=`${Math.abs(roll)*50}%`;
  rotationInstrument.querySelector('.rotation-dial')!.classList.toggle('gauge-moving',Math.hypot(angular.x,angular.y)*degrees>=.1);
  rollGauge.querySelector('.axis-track')!.classList.toggle('gauge-moving',Math.abs(angular.z)*degrees>=.1);
  const values=[local.x,local.y,local.z,angular.x*degrees,angular.y*degrees,angular.z*degrees];
  motionTiles.forEach((instrument,i)=>{
    const raw=values[i],value=Math.abs(raw)<(i<3?.01:.05)?0:raw;
    instrument.value.textContent=(value>0?'+':'')+value.toFixed(2);
    const extent=Math.min(1,Math.abs(value)/instrument.scale)*50;
    instrument.fill.style.left=`${value<0?50-extent:50}%`;
    instrument.fill.style.width=`${extent}%`;
    instrument.tile.classList.toggle('motion-active',value!==0);
  });
}
actionLabels.Tab='Suit reassurance';
actionLabels.KeyF='Left blaster';
actionLabels.KeyJ='Right blaster';
const grabKey=document.querySelector<HTMLElement>('.space-key')!;
const pressTimes=new Map<string,number>();
let latestAction='';
window.addEventListener('keydown',event=>{if(!active||paused||event.repeat||!actionLabels[event.code])return;pressTimes.set(event.code,performance.now());latestAction=event.code;});
function shiftThrust(){
  // Let a short Shift + / chord finish before engaging the jets.
  return ['ShiftLeft','ShiftRight'].some(code=>keys.has(code)&&performance.now()-(pressTimes.get(code)??0)>180);
}
function updateKeyboard(tetherAvailable:boolean){
  const now=performance.now();
  modeKey.classList.toggle('pressed',keys.has('Slash')||now-(pressTimes.get('Slash')??-Infinity)<140);
  const aliases:Record<string,string[]>={KeyZ:['ShiftLeft','ShiftRight'],Enter:['NumpadEnter']};
  keyTiles.forEach(tile=>{const code=tile.dataset.code!;tile.classList.toggle('pressed',[code,...(aliases[code]??[])].some(k=>keys.has(k)||now-(pressTimes.get(k)??-Infinity)<140)||(code==='MouseRight'&&mouseButtons.has(2))||(code==='MouseLeft'&&mouseButtons.has(0)));});
  const heldActions=Array.from(keys).filter(k=>actionLabels[k]);
  const current=keys.has('KeyS')?'KeyS':heldActions.at(-1)??(looking?'MouseRight':now-(pressTimes.get(latestAction)??-Infinity)<350?latestAction:'');
  const {index,tooFast}=gripTarget();
  const mobile=mobileControls.state;
  const ready=active&&!paused&&index>=0;
  grabKey.classList.toggle('ready',ready);
  const attempting=keys.has('Space')||mobile.grab||now<gripHintUntil;
  const blocked=attempting&&held<0&&!ready;
  const hint=tooFast?'Slow below 1 m/s':'Move within 2.5 m';
  let label=mobile.mobile?'':actionLabels[current]??'';
  if(current==='Enter'||current==='NumpadEnter')label=latched?'Anchored':'Detached';
  if(current==='Space'||mobile.grab)label=latched?'Anchored':held>=0?'Grabbing':'';
  if(ready&&!label)label=mobile.mobile?'Grab ready':'Space · Grab';
  if(tetherAvailable&&!ready&&(!label||looking))label=mobile.mobile?'Tether ready':'K · Tether';
  if(blocked)label=hint;
  if(tether.connected){
    if(ready)label=mobile.mobile?'Grab ready':'Space · Grab';
    else if(keys.has('KeyS')||mobile.brake)label='Matching drift';
    else if(tether.reeling)label='Reeling in';
    else label=mobile.mobile?'Hold to reel · Tap to release':'Hold K to reel · Tap K to release';
  }
  if(now<tetherHintUntil && !tether.connected)label=tetherHint;
  if(impactFlash>0)label=(integrity.cracked?'Visor cracked · Suit ':'Suit integrity · ')+integrity.percent+'%';
  if(!active||paused)label='';
  actionName.dataset.tone=impactFlash>0?'impact':blocked||now<tetherHintUntil?'caution':'normal';
  if(actionName.textContent!==label)actionName.textContent=label;
  return ready;
}
const axis=(positive:string,negative:string)=>Number(keys.has(positive))-Number(keys.has(negative));
function clearPlanetDebris(){
  cargo.slice(0,3).forEach(c=>c.root.setEnabled(true));
  if(held>=3)releaseGrip();
  cargo.splice(3).forEach(c=>c.root.dispose());beacons.splice(3).forEach(marker=>marker.remove());
}

function clear(){tether.cancelInput();if(held>=0&&!latched)releaseGrip();keys.clear();mouseButtons.clear();touchGlance=undefined;looking=false;diagnostics=false;}
function reset(){position=pilotStart();velocity=Vector3.Zero();angular=Vector3.Zero();body=Quaternion.Identity();headX=headY=0;attached=false;held=-1;latched=false;diagnostics=false;cargo.forEach((c,i)=>{c.root.position.copyFrom(positions[i]);c.velocity.setAll(0);c.spin.setAll(0);c.orientation=Quaternion.Identity();c.root.rotationQuaternion=c.orientation;c.visited=false;});clear();message.textContent='';}
let touchGlance:number|undefined;
const inspection=createInspection(engine,atlas,canvas,()=>{
  // Stop command inputs while the turntable owns the keyboard. Releasing
  // Space still ends a temporary grip, and a latched anchor stays latched.
  tether.cancelInput();
  keys.clear();
  mouseButtons.clear();
  touchGlance=undefined;
  looking=false;
  diagnostics=false;
},(action)=>{
  if(!active)return;
  if(action==='patch')supplies.patch(integrity);
  else if(action==='oxygen'||action==='battery')supplies.useSpare(action);
  else for(const blaster of wristRockets.blasters)blaster.recharge(supplies);
});
const salvage=createSalvagePanel(supplies,()=>integrity,()=>active&&!paused&&!inspection.open&&held>=0?lockerStock(cargo[held].root):undefined);
// Physics caps long frames for collision stability. Keep the breathing
// clock in real seconds, excluding pauses and time before manual control.
let breathingSince=0;
function setPaused(value:boolean){
  if(!value&&supplies.unconscious)return;
  if(!value&&paused)breathingSince=performance.now();
  paused=value;
  button.textContent=paused?'RESUME':'RESET';
}
// The scene is already present behind the wake alarm. Space hands the
// existing wreckage over to the simulation without popping it into view.
function placeWreckage(){
  transit.reset(cargo);
  crossroads.show('Pelagic',true);
  flakes.cloud.setEnabled(true);
  crossroads.seed().forEach(addCargo);
  const wreckage=[createHullFragment(scene,wreckFinish),createLocker(scene,wreckFinish,false),createLocker(scene,wreckFinish,true)];
  for(const piece of wreckage){
    piece.root.rotationQuaternion=piece.orientation;
    transit.add(piece);
    addCargo(piece);
  }
  field.startLinked();
}
function startPractice(){
  salvage.disconnect();
  initialLeakPending=true;
  wakeTime=0;
  recovery.hidden=true;
  document.body.classList.remove('reserve-exhausted');
  tether.disconnect();
  tetherHintUntil=0;
  if(active){
    clearPlanetDebris();
    reset();
    wristRockets.reset();
    placeWreckage();
    displayTime=0;
  }
  openingDrift=undefined;
  reach=0;
  poseThrust.setAll(0);poseTurn.setAll(0);
  integrity=new SuitIntegrity();
  Object.assign(supplies,new SuitSupplies());
  gripHintUntil=0;
  active=true;
  breathingSince=performance.now();
  setPaused(false);
  document.body.classList.add('running');
  flightTutorial.start();
  suitCommentary.reset();
  launchFX.enableAudio();launchFX.reset();
  arrivalTime=0;impactFlash=0;
  arrivalLabel.hidden=true;crossingVeil.hidden=true;
}
const engage=document.querySelector<HTMLButtonElement>('#engage')!;
const recovery=document.createElement('button');
recovery.id='recovery-restart';recovery.hidden=true;
recovery.textContent='Restart flight';
recovery.setAttribute('aria-describedby','hypoxia');
recovery.onclick=()=>{
  startPractice();
  canvas.focus({preventScroll:true});
};
document.body.append(recovery);
function engageManualControl(){
  if(active||inspection.open||mobileControls.state.portrait)return;
  startPractice();
  canvas.focus({preventScroll:true});
  void mobileControls.enableTilt?.();
}
engage.onclick=engageManualControl;
button.onclick=()=>{
  if(!active)return;
  if(!paused){startPractice();return;}
  if(mobileControls.state.portrait)return;
  setPaused(false);
  void mobileControls.enableTilt?.();
};
function flightKey(e:KeyboardEvent){
  // Embedded browsers can report a Space character without a physical key code.
  return e.key===' '||e.key==='Spacebar'||e.key==='Space'||e.keyCode===32?'Space':e.code;
}
window.addEventListener('keydown',e=>{
  const code=flightKey(e);
  if(!recovery.hidden){
    if(code==='Space'||code==='Enter'||code==='NumpadEnter'){
      e.preventDefault();
      if(!e.repeat&&!mobileControls.state.portrait)recovery.click();
    }
    return;
  }
  if(!active){
    if(code!=='Space'||inspection.open||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if(e.target instanceof HTMLElement&&(e.target.isContentEditable||e.target.closest('input,textarea,select')))return;
    // Space belongs to startup even when the Diagnostics button still has focus.
    e.preventDefault();
    e.stopImmediatePropagation();
    if(!e.repeat)engageManualControl();
    return;
  }
  if(['Space','Enter','NumpadEnter','ControlLeft','ControlRight','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))e.preventDefault();
  // A held wake-up press must not become a grab when the keyboard repeats.
  if(code==='Space'&&e.repeat)return;
  if(code==='Escape'&&!e.repeat){setPaused(!paused);clear();}
  if(paused)return;
  if(/^Digit[1-4]$/.test(code)&&held>=0&&lockerStock(cargo[held].root)){
    if(!e.repeat)salvage.action(code);
    e.preventDefault();
    return;
  }
  if(code==='KeyK'){
    if(inspection.open||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    e.preventDefault();
    if(!e.repeat)pressTether();
    return;
  }
  if(code==='Tab')diagnostics=true;
  if(code==='Space')grab();
  if((code==='Enter'||code==='NumpadEnter')&&!e.repeat){
    if(latched)releaseGrip();
    else{
      if(held<0)grab();
      if(held>=0){latched=true;message.textContent='Anchor latched. Enter detaches; Space can be released.';}
    }
  }
  keys.add(code);
},true);
window.addEventListener('keyup',e=>{
  const code=flightKey(e);
  keys.delete(code);
  if(code==='KeyK')tether.release();
  if(code==='Tab')diagnostics=false;
  if(code==='Space'&&held>=0&&!latched)releaseGrip();
});
function suspendFlight(){
  if(!active)return;
  clear();setPaused(true);
}
window.addEventListener('blur',suspendFlight);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendFlight();});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
let fingerX=0,fingerY=0;
canvas.addEventListener('pointerdown',event=>{
  if(!active||paused||inspection.open)return;
  if(event.pointerType==='touch'){
    if(touchGlance!==undefined)return;
    touchGlance=event.pointerId;
    fingerX=event.clientX;fingerY=event.clientY;
  }else if(event.button===0||event.button===2)mouseButtons.add(event.button);
  else return;
  looking=true;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(!looking)return;
  const touch=event.pointerType==='touch';
  if(touch&&touchGlance!==event.pointerId)return;
  const x=touch?(event.clientX-fingerX)*4/canvas.clientHeight:event.movementX*.004;
  const y=touch?(event.clientY-fingerY)*4/canvas.clientHeight:event.movementY*.0055;
  fingerX=event.clientX;fingerY=event.clientY;
  headY=Math.max(-1.05,Math.min(1.05,headY+x));
  headX=Math.max(-.61,Math.min(maxLookDown,headX+y));
});
function finishGlance(event:PointerEvent){
  if(event.pointerType==='touch'){
    if(event.pointerId===touchGlance)touchGlance=undefined;
  }else if(event.type==='pointerup')mouseButtons.delete(event.button);
  else mouseButtons.clear();
  looking=mouseButtons.size>0||touchGlance!==undefined;
}
window.addEventListener('pointerup',finishGlance);
canvas.addEventListener('pointercancel',finishGlance);
canvas.addEventListener('lostpointercapture',finishGlance);
const modeKey=document.createElement('button');
modeKey.id='tablet-mode';
modeKey.textContent='?';
modeKey.title='Cycle glove displays · rear cameras, instruments, charge';
modeKey.setAttribute('aria-label',modeKey.title);
modeKey.setAttribute('aria-keyshortcuts','/ Shift+/');
document.querySelector('.right-keys')!.append(modeKey);
function switchTablet(index?:number){
  optics.toggle(index,handReadings());
  const [left,right]=optics.screens;
  const mode=left.mode===right.mode?left.mode:'Split view';
  actionLabels.Slash=mode;
  pressTimes.set('Slash',performance.now());
  latestAction='Slash';
  modeKey.dataset.view=mode;
}
modeKey.onclick=()=>switchTablet();
window.addEventListener('keydown',event=>{
  if(!active||paused||inspection.open||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.key!=='?'&&event.code!=='Slash')return;
  event.preventDefault();
  // A shifted question mark uses the same key as the optional upward thrust shortcut.
  for(const code of ['ShiftLeft','ShiftRight']){
    keys.delete(code);
    pressTimes.delete(code);
  }
  if(!event.repeat)switchTablet();
});
// Target the actual moving displays. Leave the rest of the canvas free for head glances.
canvas.addEventListener('pointerdown',event=>{
  if(!active||inspection.open||event.button!==0)return;
  const hit=scene.pick(event.offsetX,event.offsetY,mesh=>hands.some(h=>h.tablet.screen===mesh),false,camera);
  if(!hit?.pickedMesh)return;
  const index=hands.findIndex(h=>h.tablet.screen===hit.pickedMesh);
  if(index<0)return;
  event.stopImmediatePropagation();
  event.preventDefault();
  switchTablet(index);
},true);
const mobileControls=createMobileControls({
  resume:()=>{if(active)setPaused(false);},
  anchor:()=>{if(!active||paused)return;if(latched)releaseGrip();else{if(held<0)grab();if(held>=0)latched=true;}},
  release:()=>{if(held>=0&&!latched)releaseGrip();}
});
if(mobileControls.state.mobile){
  // Touch layouts hide the entire keyboard, including the Space slot.
  document.body.append(engage);
  document.querySelector('#mobile-controls')!.prepend(actionName);
}else{
  const focusStartup = () => {
    if (active || inspection.open || document.hidden) return;
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused !== document.documentElement && focused !== engage) return;
    // The document and its host can become visible at different times in a preview.
    if (!document.hasFocus()) window.focus();
    engage.focus({ preventScroll: true });
  };
  focusStartup();
  window.addEventListener('pageshow', focusStartup);
  document.addEventListener('visibilitychange', focusStartup);
}
const flightTutorial=createFlightTutorial(mobileControls.state.mobile,()=>{
  // Leave the linked launcher in place. Bring the lesson's loose rock
  // within reach only after a deliberate stop, off the central flight path.
  if(tether.connected||held>=0)return;
  const target=cargo.slice(3).find((c,i)=>available(i+3)&&!lockerStock(c.root));
  if(!target||transit.inTransit){flightTutorial.skipLesson();return;}
  field.forget(target);
  target.root.position.copyFrom(position.add(rotate(new Vector3(-1.58,0,1.85),body)));
  target.velocity.setAll(0);target.spin.setAll(0);
  velocity.setAll(0);angular.setAll(0);
},startPractice);
const suitCommentary=createSuitCommentary();
const tether = new GravitationalTether(cargo,field,astronautMass,tetherFeedback);
const tetherDisplay = createTetherDisplay(scene,camera,compact);
let tetherHint = '';
let tetherHintUntil = 0;
function tetherFeedback(event:TetherEvent){
  suitCommentary.tetherRemark(event);
  if(event==='unsafe'||event==='lost'){
    tetherHint = event==='unsafe' ? 'Spin exceeds tether limit' : 'Tether out of range';
    tetherHintUntil = performance.now()+1800;
  }
}

function aimTether(){
  if(!active || paused || held>=0 || transit.inTransit || tether.connected)return;
  const direction = Vector3.Forward().applyRotationQuaternion(camera.rotationQuaternion!);
  const hit = pickTether(camera.position,direction,cargo,available);
  if(!hit)return;
  // A planet can occlude a loose rock, but is not a movable grip target.
  for(const {mesh,radius} of planetSystem){
    if(!mesh.isEnabled())continue;
    const delta=mesh.position.subtract(camera.position);
    const projection=Vector3.Dot(delta,direction);
    const chord2=radius*radius-delta.lengthSquared()+projection*projection;
    if(projection>0 && chord2>=0 && projection-Math.sqrt(chord2)<hit.distance)return;
  }
  return hit;
}

function pressTether(){
  if(!active||paused||inspection.open||transit.inTransit)return;
  tetherHintUntil=0;
  const hit=aimTether();
  if(!hit&&!tether.connected){
    tetherHint=held>=0?'Release grip first':`Aim at a surface within ${acquisitionRange} m`;
    tetherHintUntil=performance.now()+1400;
    return;
  }
  if(hit&&!canMatchTetherSpin(cargo[hit.index],position)){tetherFeedback('unsafe');return;}
  tether.press(hit);
}
const tetherButton=tetherDisplay.key;
let tetherPointer:number|undefined;
tetherButton.onpointerdown=event=>{
  // The other thumb may already be aiming the visor.
  if(event.button!==0||tetherPointer!==undefined)return;
  event.preventDefault();
  tetherPointer=event.pointerId;
  tetherButton.setPointerCapture(event.pointerId);
  pressTether();
};
tetherButton.onpointerup=event=>{
  if(event.pointerId!==tetherPointer)return;
  tetherPointer=undefined;
  tether.release();
};
tetherButton.onpointercancel=tetherButton.onlostpointercapture=event=>{
  if(event.pointerId!==tetherPointer)return;
  tetherPointer=undefined;
  tether.cancelInput();
};
tetherButton.onclick=event=>{
  if(event.detail===0){pressTether();tether.release();}
};
const effects=createFlightEffects(scene,atlas,matchMedia('(prefers-reduced-motion: reduce)').matches);
const wristRockets=addWristRockets(scene,camera,updateBody.emitters,planetSystem,effects,minerals,()=>active&&!paused&&!inspection.open&&supplies.oxygen>0,fragment=>{
  transit.add(fragment);addCargo(fragment);
},direction=>{
  flightTutorial.recordShot();
  suitCommentary.recordShot();
  if(held<0){
    const launch=launchMomentum(velocity,direction,astronautMass);
    velocity.copyFrom(launch.carrierVelocity);return launch.rocketVelocity;
  }
  const c=cargo[held],launch=launchMomentum(c.velocity,direction,astronautMass+c.mass);
  const pointVelocity=velocity.subtract(c.velocity);
  c.velocity.copyFrom(launch.carrierVelocity);
  velocity=c.velocity.add(pointVelocity);
  return launch.rocketVelocity.add(pointVelocity);
},()=>cargo,target=>{
  const index=cargo.indexOf(target);
  if(index>=0&&index===tether.index)tether.disconnect();
  if(index===held)releaseGrip();
  field.forget(target);transit.remove(target);target.velocity.setAll(0);target.spin.setAll(0);
  if(index>=0)beacons[index].hidden=true;
},(target,impulse)=>{
  const hit=cargo.indexOf(target);
  const linked=field.linked;
  const attachedToTarget=held>=0&&cargo[held]===target;
  if(field.separate(hit,held)){
    for(const i of linked){
      const c=cargo[i];
      effects.impact(c.root.position.add(rotate(new Vector3(0,-rimRadius,0),c.orientation)),.71);
    }
  }
  const delta=impulse.scale(1/(target.mass+(attachedToTarget?astronautMass:0)));
  target.velocity.addInPlace(delta);
  if(attachedToTarget)velocity.addInPlace(delta);
});
window.addEventListener('keydown',event=>{
  if(!active||event.code!=='KeyR'||event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.target instanceof HTMLElement&&event.target.closest('input,textarea,[contenteditable="true"]'))return;
  event.preventDefault();navigation.hidden=!navigation.hidden;
});
function arrive(where:Region){
  tether.disconnect();
  if(held>=0){
    // Rebase the pair together so the grip has no jump on the next tick.
    const c=cargo[held];
    c.orientation=gripOrientation.conjugate();
    c.root.rotationQuaternion=c.orientation;
    c.root.position.copyFrom(rotate(gripOffset,c.orientation).negate());
  }
  body=Quaternion.Identity();angular.setAll(0);
  headX=headY=impactFlash=0;
  wristRockets.clearTransient();
  crossroads.show(where);
  flakes.cloud.setEnabled(where==='Pelagic');
  field.clearPasses();
  flightTutorial.skipLesson();
  launchFX.reset();arrivalTime=5;
  arrivalLabel.textContent=where==='Interstice'?'SIGNAL RESTORED   /   NO POSITION FIX':'STAR FIELD CHANGED   /   NO CATALOG MATCH';
  arrivalLabel.hidden=false;
}

placeWreckage();
let openingDrift:ReturnType<typeof wakeDrift>|undefined=wakeDrift(cargo);
engine.runRenderLoop(()=>{
const dt=Math.min(engine.getDeltaTime()/1000,.04);
if(active&&!paused&&!document.hidden){
  if(!inspection.open){
    wakeTime+=dt;
    if(initialLeakPending&&integrity.percent<100)initialLeakPending=false;
    if(initialLeakPending&&wakeTime>=45){
      initialLeakPending=false;
      integrity.percent=90;
    }
  }
  const now=performance.now();
  const elapsed=(now-breathingSince)/1000;
  breathingSince=now;
  salvage.update(elapsed);
  if(held>=0&&lockerStock(cargo[held].root)){
    const rack=cargo[held].root.metadata;
    rack.patch.setEnabled(rack.stock.patches>0);
  }
  supplies.advance(elapsed,integrity.percent);
  for(const blaster of wristRockets.blasters)blaster.advance(dt);
}
if(paused||inspection.open)salvage.disconnect();
if(active&&supplies.unconscious){
  if(recovery.hidden){
    if(inspection.open)inspection.close();
    clear();setPaused(true);
    salvage.disconnect();
    document.body.classList.add('reserve-exhausted');
    recovery.hidden=false;
    recovery.focus({preventScroll:true});
  }
  return;
}
updateVision(supplies.bloodOxygen);
suitCommentary.setOxygen(integrity.percent,supplies.oxygen,supplies.reserve,dt,active&&!paused,supplies.spare.oxygen,supplies.bloodOxygen);
const needsService=integrity.percent<100||supplies.battery<100||supplies.oxygen<100||supplies.patches>0||
  supplies.spare.oxygen>0||supplies.spare.battery>0||wristRockets.blasters.some(b=>b.shots<6);
inspection.render(!active||paused||needsService,active,optics.screens,integrity.percent,supplies,wristRockets.blasters,integrity.cracked);
if(inspection.open)return;
let thrust=Vector3.Zero(),turn=Vector3.Zero();
mobileControls.update();
const mobile=mobileControls.state;
if(mobile.portrait&&active&&!paused)suspendFlight();
// The pilot can wake at any point in the same moving scene.
const worldDt=paused||document.hidden?0:dt;
if(worldDt>0){
  if(!reducedMotion.matches)displayTime+=worldDt;
  if(openingDrift){
    openingDrift(worldDt);
    field.dock(worldDt,held,available);
  }
}
const braking=active&&!paused&&(keys.has('KeyS')||mobile.brake);
if(active&&worldDt>0){
  if((keys.has('Space')||mobile.grab)&&held<0)grab();
  if(!looking){headX*=Math.exp(-dt*7);headY*=Math.exp(-dt*7);}
  if(!diagnostics&&!braking){
    thrust=new Vector3(axis('KeyD','KeyA')+mobile.x,Number(keys.has('KeyZ')||shiftThrust())-Number(keys.has('KeyC'))+mobile.up-mobile.down,axis('KeyW','KeyX')+mobile.z);
    if(thrust.length()>1)thrust.normalize();
    turn=new Vector3(axis('ArrowDown','ArrowUp'),axis('ArrowRight','ArrowLeft'),axis('KeyQ','KeyE')+mobile.roll);
  }
  const fastest=cargo.reduce((speed,c)=>c.root.isEnabled()?Math.max(speed,c.velocity.length()):speed,velocity.length());
  const steps=Math.max(1,Math.ceil(dt*fastest/.08));
  const step=dt/steps;
  for(let substep=0;substep<steps;substep++){
  integrity.advance(step);
  const worldThrust=rotate(thrust,body);
  if(held<0){
    thrustStep(velocity,worldThrust,step*suitAcceleration);angular.addInPlace(turn.scale(step*.6));
    if(tether.connected){
      tether.step(step,{position,velocity,angular,body},braking,turn.lengthSquared()>0);
    }else if(braking){
      stabilize(transit.gates[0],{position,velocity},undefined,1,step);
      angular.scaleInPlace(Math.exp(-step*2.8));
    }
    body=body.multiply(Quaternion.RotationYawPitchRoll(angular.y*step,angular.x*step,angular.z*step)).normalize();
    position.addInPlace(velocity.scale(step));
  }else{
    const c=cargo[held],response=astronautMass/(astronautMass+c.mass);
    thrustStep(c.velocity,worldThrust,step*suitAcceleration*response);
    c.spin.addInPlace(rotate(turn,body).scale(step*.6*response));
    if(braking){
      stabilize(transit.gates[0],{position,velocity},c,response,step);
      c.spin.scaleInPlace(Math.exp(-step*2.8*response));
    }
  }
  driftCargo(cargo,step);
  field.dock(step,held,available);
  collideCargo();
  resolveSuitContacts();
  if(held<0&&!transit.inTransit){
    const stage=field.pass('pilot',{position,velocity},.32,available);
    if(stage){
      launchFX.launch(stage);
      flightTutorial.skipLesson();
    }
  }
  for(let i=3;i<cargo.length;i++){
    const c=cargo[i];
    if(available(i)){
      const stage=field.pass(c,{position:c.root.position,velocity:c.velocity},c.radius,available);
      if(stage&&held===i)launchFX.launch(stage);
    }
  }
  const destination=transit.step(step,{position,velocity},held<0?undefined:cargo[held]);
  if(tether.connected){
    if(transit.inTransit||!available(tether.index))tether.disconnect();
    else if(tether.point(position)!.distance>breakRange)tether.disconnect('lost');
  }
  if(field.linked.some(i=>transit.falling(cargo[i])||transit.location(cargo[i])!==transit.location(cargo[field.linked[0]])))field.unlink();
  if(destination){arrive(destination);break;}
  }
  arrivalTime=Math.max(0,arrivalTime-dt);
}
finish.setFloat('sweep',launchFX.update(active&&!paused?dt:0,velocity,baseLens,!navigation.hidden));
crossroads.advance(worldDt);
if(flakes.cloud.isEnabled())flakes.animate(displayTime);
crossingVeil.hidden=transit.fade<=0;
if(!crossingVeil.hidden)crossingVeil.style.opacity=String(transit.fade);
arrivalLabel.hidden=arrivalTime<=0;
if(arrivalTime>0)arrivalLabel.style.opacity=String(Math.min(1,arrivalTime)*Math.min(1,(5-arrivalTime)*1.8));
flightStatus.textContent=attached?'ANCHORED':velocity.length()<.02&&angular.length()<.005?'STABLE':'DRIFTING';
updateMotionReadout();
if(!active)impactFlash=0;
const collisionWarning=updateCollisionWarning(paused?0:dt);
const grip=held<0?undefined:cargo[held];
const load=grip?(field.includes(held)?field.mass(held):grip.mass):0;
const risk=active?gravityRisk(transit.gates[0],{position,velocity},grip,astronautMass/(astronautMass+load)):'clear';
suitCommentary.setGravity(risk);
starShell.position.copyFrom(position);
suit.position.copyFrom(position);suit.rotationQuaternion=body;camera.position.copyFrom(position).addInPlace(pilotEyeOffset(headX).applyRotationQuaternion(body));camera.rotationQuaternion=body.multiply(Quaternion.RotationYawPitchRoll(headY,headX,0));hud.style.transform=`translate(${-headY*350}px,${headX*350}px)`;
document.body.classList.toggle('looking-down',headX>.43);
hands.forEach(h=>h.pose(dt,thrust,turn,braking,held>=0));
reassurance.hidden=!diagnostics||risk!=='clear';
const easing=paused?0:reducedMotion.matches?1:1-Math.exp(-dt*14);
reach+=(Number(held>=0)-reach)*easing;
Vector3.LerpToRef(poseThrust,thrust,easing,poseThrust);
Vector3.LerpToRef(poseTurn,turn,easing,poseTurn);
updateBody(displayTime,Math.min(1,engine.getAspectRatio(camera)/1.38),reach,poseThrust,poseTurn);
illuminate();
const airAlarm=supplies.airAlarm;
if(helmet.dataset.air!==airAlarm)helmet.dataset.air=airAlarm;
updateGloveDisplays(collisionWarning||risk!=='clear'||!!airAlarm);
updateVisor(supplies.frost,integrity.cracked,gloveLight);
const aimedSurface = aimTether();
const tetherHit = tether.point(position) ?? (aimedSurface && canMatchTetherSpin(cargo[aimedSurface.index],position) ? aimedSurface : undefined);
const canGrab = updateKeyboard(!!tetherHit&&!tether.connected);
const emitter = position.add(rotate(new Vector3(0,-.385,.21),body));
tetherDisplay.update(tetherHit,emitter,tether.connected,tether.reeling&&!braking,
  tether.connected&&canGrab,displayTime,reducedMotion.matches);
updateNavigation();
const trainingMotion = tether.connected ? motionRelativeTo({position,velocity,angular,body},cargo[tether.index]) : {velocity,angular};
flightTutorial.update(dt,{active,paused:paused||risk!=='clear',speed:trainingMotion.velocity.length(),spin:trainingMotion.angular.length(),
  thrust:thrust.length(),braking,held:held>=0,tethered:tether.connected});
const losses=crossroads.losses();
suitCommentary.update(dt,{active,paused,thrust:thrust.length(),turn:turn.length(),speed:velocity.length(),spin:angular.length(),distance:position.length(),outwardSpeed:Vector3.Dot(position,velocity)/Math.max(position.length(),.001),destroyed:losses.destroyed+cargo.filter(c=>!transit.location(c)).length,allPlanetsDestroyed:losses.empty});
if(worldDt>0)updatePlanetRotation(planetSystem,worldDt);
telemetry.textContent=`${paused?'PAUSED · ESC TO RESUME':attached?`${latched?'ANCHORED':'GRIPPING'} · ${cargo[held].mass+astronautMass} kg`:'FREE DRIFT'} | ${velocity.length().toFixed(2)} m/s | ${(angular.length()*180/Math.PI).toFixed(1)} °/s`;
scene.render();});
window.addEventListener('resize',()=>{engine.resize();fitVisor();});
