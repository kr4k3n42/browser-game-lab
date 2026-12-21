// Run with node --experimental-strip-types games/still-flight/visuals.test.mjs
import assert from 'node:assert/strict';
import { Color4, FreeCamera, Matrix, MeshBuilder, NullEngine, Quaternion, Ray, Scene, TransformNode, Vector3 } from '@babylonjs/core';
import { createNoiseAtlas } from './surface.ts';
import { driftCargo, wakeDrift } from './drift.ts';
import { createLocker, createHullFragment } from './salvage.ts';
import { createSky } from './sky.ts';
import { createAstronautBody, maxLookDown, pilotEyeOffset } from './body.ts';
import { createInspectionScene } from './inspection.ts';
import { createCrossroads } from './crossroads.ts';
import { attraction, entrance, exits, systems, suitAcceleration, balanceRadius, gravityRisk, stabilize } from './passage.ts';
import { createReflections, placeMirrorCamera, halfWidth, halfDepth } from './reflections.ts';
import { rimRadius, deckTop, deckHeight, artifactContact, pilotStart, launchPositions } from './collision.ts';
import { createGlove } from './gloves.ts';
import { createFinish, createStation } from './hardware.ts';
import { createPlanetSystem, updatePlanetRotation } from './planets.ts';
import { createFlightEffects } from './effects.ts';

for (const compact of [false,true]) {
  const engine=new NullEngine();
  const scene=new Scene(engine);
  new FreeCamera('eyes',Vector3.Zero(),scene);
  const sun=new Vector3(.54,.438,1).normalize();
  const atlas=createNoiseAtlas(scene,compact);
  assert.equal(atlas.getSize().width,compact?256:512);
  const sky=createSky(scene,sun,atlas,compact);
  assert.equal(sky.getChildMeshes().length,2);
  const stars=scene.getMeshByName('stellar landmarks');
  assert.equal(stars.getTotalVertices(),(compact?4612:10212)*4);

  const worlds=createPlanetSystem(scene,MeshBuilder.CreateSphere('ocean',{diameter:100},scene),atlas,sun,compact);
  assert.equal(worlds.length,5);
  assert.equal(worlds.filter(p=>p.rings.length>0).length,2);
  const ringed=worlds.find(p=>p.rings.length);
  ringed.mesh.setEnabled(false);
  updatePlanetRotation(worlds,.04);
  assert.ok(ringed.mesh.rotationQuaternion.equals(ringed.initialRotation));
  assert.ok(ringed.mesh.getChildMeshes().every(m=>!m.isEnabled()));
  assert.ok(!worlds[0].mesh.rotationQuaternion.equals(worlds[0].initialRotation));
  ringed.mesh.setEnabled(true);
  assert.ok(ringed.mesh.getChildMeshes().every(m=>m.isEnabled()));

  const finish=createFinish(scene,atlas,sun);
  const platforms=[];
  for(let i=0;i<3;i++){
    const ring=createStation(scene,finish,launchPositions()[i],i);
    platforms.push(ring.parent);
    const pieces=ring.parent.getChildMeshes();
    assert.equal(pieces.length,3);
    for(const piece of pieces)piece.computeWorldMatrix(true);
    function hits(x,y){
      const ray=new Ray(new Vector3(x,y,0),Vector3.Forward(),120);
      return pieces.some(mesh=>ray.intersectsMesh(mesh).hit);
    }
    assert.ok(!hits(0,0),'The center of the ring stays open');
    assert.ok(!artifactContact(new Vector3(0,-1.78,0),i,.32));
    assert.ok(!artifactContact(Vector3.Zero(),i,7.95));
    assert.ok(!hits(7.95,0));
    assert.ok(artifactContact(new Vector3(0,deckTop+.09,.7),i,.15));
    assert.ok(artifactContact(new Vector3(rimRadius,0,0),i,.1));
    assert.ok(hits(rimRadius-.11,0),'The illuminated rim remains solid');
    assert.ok(hits(0,deckTop-.18),'The deck remains solid');
    assert.ok(!hits(0,deckTop-deckHeight(i)-.05),'Clear space below the deck');
  }

  const suit=new TransformNode('suit',scene);
  const gloves=[-1,1].map(side=>createGlove(scene,suit,finish,side));
  for(const {hand,pose,tablet} of gloves){
    const plate=hand.getChildMeshes().find(m=>m.name==='metacarpal guards');
    const screen=tablet.screen;
    assert.equal(screen.parent,plate.parent,'Glass and armor move together');
    const bounds=screen.getBoundingInfo().boundingBox;
    assert.ok(bounds.extendSize.x>.05&&bounds.extendSize.x===bounds.extendSize.z);
    assert.equal(bounds.extendSize.y,0);
    assert.equal(screen.rotation.lengthSquared(),0);
    // Every edge of the glass meets the plate. No floating or tilted mounts.
    const glass=screen.getVerticesData('position'),armor=plate.getVerticesData('position');
    for(let i=0;i<glass.length;i+=3){
      const edge=Vector3.FromArray(glass,i).add(screen.position);
      let distance=Infinity;
      for(let j=0;j<armor.length;j+=3)
        distance=Math.min(distance,Vector3.DistanceSquared(edge,Vector3.FromArray(armor,j)));
      assert.ok(distance<1e-12);
    }
    const joint=hand.getDescendants().find(n=>n.name==='knuckle');
    const neutral=joint.rotation.x;
    pose(.3,Vector3.Zero(),Vector3.Zero(),false,true);
    assert.ok(joint.rotation.x>neutral+.9);
    pose(.3,Vector3.Zero(),Vector3.Zero(),false,false);
    assert.ok(Math.abs(joint.rotation.x-neutral)<.01);
  }

  const updateBody=createAstronautBody(scene,suit,finish,gloves);
  updateBody();
  for(const {indicator,pose} of gloves){
    assert.equal(indicator.parent.name,'gauntlet');
    assert.ok(indicator.position.y>-.24&&indicator.position.y<-.15,'Gesture lights sit behind the cuff');
    pose(.3,Vector3.Zero(),Vector3.Zero(),true,false);
    assert.ok(indicator.isEnabled());
    pose(.3,Vector3.Zero(),Vector3.Zero(),false,false);
    assert.ok(!indicator.isEnabled());
  }
  const chest=scene.getMeshByName('release and orientation marks');
  chest.computeWorldMatrix(true);
  assert.equal(chest.parent,updateBody.torso);
  const sightline=new Ray(pilotEyeOffset(maxLookDown),new Vector3(0,-.31,-.105).normalize(),1);
  assert.ok(sightline.intersectsMesh(chest).hit,'The pilot can look down at the release');
  const boots=scene.meshes.filter(m=>m.name==='pressure boot');
  assert.equal(boots.length,2);
  const eye=pilotEyeOffset(maxLookDown);
  const down=Vector3.Forward().applyRotationQuaternion(Quaternion.RotationYawPitchRoll(0,maxLookDown,0));
  for(const boot of boots){
    boot.computeWorldMatrix(true);
    const line=boot.getBoundingInfo().boundingBox.centerWorld.subtract(eye).normalize();
    assert.ok(Vector3.Dot(down,line)>.92,'Boot inside the downward field of view');
    assert.ok(!new Ray(eye,line,2).intersectsMesh(chest).hit,'The release does not hide either boot');
  }
  const before=scene.meshes.length;
  const inspection=createInspectionScene(engine,atlas);
  const display=inspection.scene;
  const palms=display.transformNodes.filter(n=>n.name==='glove');
  assert.equal(palms.length,2);
  for(const palm of palms){
    palm.computeWorldMatrix(true);
    const fore=display.meshes.find(m=>m.name==='gauntlet'&&m.position.x*palm.getAbsolutePosition().x>0);
    fore.computeWorldMatrix(true);
    const axis=fore.getDirection(Vector3.Down()).normalize();
    const reach=palm.getAbsolutePosition().subtract(fore.getAbsolutePosition()).normalize();
    assert.ok(Vector3.Dot(axis,reach)>.9999,'Palm center continues the forearm');
    assert.ok(Vector3.Dot(axis,palm.getDirection(Vector3.Forward()).normalize())>.9999,'Wrist stays straight');
    assert.ok(Vector3.Dot(fore.getDirection(Vector3.Forward()).normalize(),palm.getDirection(Vector3.Up()).normalize())>.9999,'Display and sleeve have the same roll');
  }
  const mirror=display.getMeshByName('mirrored faceplate');
  assert.ok(mirror&&!mirror.material.needAlphaBlending());
  assert.equal(scene.getMeshByName('mirrored faceplate'),null);
  const redPixels=mesh=>{
    const colors=mesh.getVerticesData('color');
    for(let i=0;i<colors.length;i+=4){
      if(colors[i]>.5&&colors[i+1]<.3)return Array.from(colors.slice(i,i+3));
    }
    assert.fail('Missing alignment paint on '+mesh.name);
  };
  const stripe=redPixels(display.getMeshByName('helmet and alignment stripe'));
  assert.deepEqual(stripe,redPixels(chest));
  assert.deepEqual(stripe,redPixels(display.getMeshByName('release and orientation marks')));
  for(const angle of [0,.66,Math.PI/2,Math.PI]){
    inspection.render(angle,false);
    const markers=['visor','telemetry','nozzles','launchers','seal','gloves'].map(key=>
      inspection.project(key,['visor','launchers','seal'].includes(key),1280,720));
    for(const {x,y,z} of markers){
      assert.ok(x>0&&x<1280&&y>0&&y<720&&z>0&&z<1,'Diagnostic marker stays on screen');
    }
    if(angle===0){
      const [visor,radio,nozzles,launcher,seal,glove]=markers;
      assert.ok(visor.y<seal.y&&radio.y<glove.y&&nozzles.y<seal.y);
      assert.ok(launcher.x>visor.x&&glove.x<visor.x,'Wrist callouts point to opposite arms');
    }
    inspection.render(angle,true);
    for(const part of ['visor','telemetry']){
      const {x,y}=inspection.project(part,part==='visor',1280,720);
      assert.ok(x>0&&x<1280&&y>0&&y<720,'Helmet markers stay inside the close view');
    }
  }
  assert.equal(scene.meshes.length,before);
  assert.equal(scene.activeCamera.name,'eyes');
  for(const mesh of display.meshes){
    assert.ok(mesh.getVerticesData('position').every(Number.isFinite),mesh.name);
    assert.ok(mesh.getVerticesData('normal')?.every(Number.isFinite)??true,mesh.name);
    assert.ok(mesh.getWorldMatrix().asArray().every(Number.isFinite),mesh.name);
  }
  const eyes=scene.activeCamera;
  eyes.rotationQuaternion=Quaternion.Identity();
  eyes.fov=1.15;
  eyes.minZ=.03;
  suit.rotationQuaternion=Quaternion.Identity();
  const optics=createReflections(scene,eyes,suit,gloves,atlas,finish,sun,compact,platforms);
  const {mirrors,screens}=optics;
  const faces=mirrors.map(m=>m.face);
  assert.equal(mirrors.length,3);
  for(const {root,camera} of mirrors){
    const turn=Quaternion.RotationYawPitchRoll(-.34,.51,1.2);
    root.rotationQuaternion=turn;
    const eye=root.position.add(new Vector3(.71,.55,3).applyRotationQuaternion(turn));
    assert.ok(placeMirrorCamera(camera,eye,root));
    const vp=camera.getViewMatrix(true).multiply(camera.getProjectionMatrix());
    for(const x of [-1,1])for(const z of [-1,1]){
      const world=root.position.add(new Vector3(x*halfWidth,deckTop,z*halfDepth).applyRotationQuaternion(turn));
      const ndc=Vector3.TransformCoordinates(world,vp);
      assert.ok(Math.abs(ndc.x-x)<.001&&Math.abs(ndc.y+z)<.001,'Reflection stays pinned to rotating glass');
    }
    root.rotationQuaternion=Quaternion.Identity();
    assert.ok(!placeMirrorCamera(camera,new Vector3(0,deckTop-1,0),root));
  }
  function checkGlasses(power,light){
    for(const {tablet} of screens){
      const {floats,colors4}=tablet.screen.material.serialize();
      assert.equal(floats.power,power);
      assert.deepEqual(colors4.rimLight,light.asArray());
    }
  }
  const alarm=Color4.FromHexString('#d32108db'),awake=Color4.FromHexString('#4be596c9');
  optics.update(1.5,.21,0,alarm);
  checkGlasses(0,alarm);
  assert.ok(screens.every(s=>!scene.customRenderTargets.includes(s.target)),'Sleeping displays skip both cameras');
  optics.update(1.5,.21,.4,awake);
  checkGlasses(.4,awake);
  assert.ok(screens.every(s=>scene.customRenderTargets.includes(s.target)),'Both feeds resume during fade-in');
  optics.update(1.5,.21);
  checkGlasses(1,new Color4(0,0,0,0));
  scene.render();
  assert.equal(scene.activeCamera,eyes);
  assert.deepEqual(scene.customRenderTargets.map(t=>t.name),['aft left','aft right','deck reflection 0','deck reflection 1','deck reflection 2']);
  const glass=mirrors[0];
  const faceplate=scene.getMeshByName('mirrored faceplate');
  assert.equal(faceplate.layerMask&eyes.layerMask,0);
  assert.ok(glass.target.renderList.includes(faceplate));
  assert.ok(glass.target.renderList.includes(chest));
  assert.ok(boots.every(boot=>glass.target.renderList.includes(boot)));
  assert.ok(!faces.some(face=>glass.target.renderList.includes(face)));
  for(const {tablet,camera,target} of screens){
    assert.ok(camera.getForwardRay().direction.z<-.7);
    assert.ok(camera.getForwardRay().direction.x*tablet.side>.35);
    assert.equal(target.renderList.some(mesh=>mesh.isDescendantOf(suit)),false);
    assert.ok(Vector3.Distance(tablet.screen.getAbsolutePosition(),camera.position)<.001);
    const point=Vector3.Project(camera.position,Matrix.Identity(),scene.getTransformMatrix(),eyes.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight()));
    assert.equal(scene.pick(point.x,point.y,m=>m===tablet.screen,false,eyes)?.pickedMesh===tablet.screen,true);
  }
  const caution=Color4.FromHexString('#c6aa55aa');
  optics.toggle(0);optics.update(0,0,1,caution);
  checkGlasses(1,caution);
  assert.equal(scene.customRenderTargets.length,4);
  assert.equal(screens[0].mode,'Instruments');
  assert.equal(screens[1].mode,'Rear cameras');
  optics.toggle();optics.update(0,0);
  assert.equal(scene.customRenderTargets.length,5);
  assert.equal(scene.customRenderTargets.at(-1),mirrors[2].target);
  optics.toggle();optics.update(0,0,1,alarm);
  checkGlasses(1,alarm);
  assert.equal(scene.customRenderTargets.length,3);
  const tools=[{remaining:1,capacity:6,cooldown:.5,preview:true},{remaining:4,capacity:8,cooldown:0,preview:false}];
  const glassState=i=>screens[i].tablet.screen.material.serialize().floats;
  optics.update(0,0,1,alarm,tools,2);
  assert.equal(glassState(0).capacity,6);
  assert.equal(glassState(0).remaining,1);
  assert.equal(glassState(0).cooldown,.5);
  assert.equal(glassState(1).capacity,0);
  tools[0].preview=false;
  optics.update(0,0,1,alarm,tools,3);
  assert.equal(glassState(0).capacity,0);
  optics.toggle();
  optics.update(0,0,1,alarm,tools,4);
  assert.equal(glassState(1).capacity,8);
  assert.equal(screens[0].mode,'Charge');
  optics.toggle();
  optics.update(0,0,1,alarm,tools,5);
  assert.equal(glassState(0).cameraMode,1);
  optics.toggle();
  eyes.rotationQuaternion=Quaternion.RotationYawPitchRoll(Math.PI,0,0);
  optics.update(0,0);
  assert.equal(scene.customRenderTargets.length,0,'No unused camera passes');
  const effects=createFlightEffects(scene,atlas,compact);
  const live=()=>scene.meshes.filter(m=>m.name==='impact'&&m.isEnabled()).length;
  const baseline=scene.meshes.length;
  effects.impact(Vector3.Forward(),32);
  effects.impact(Vector3.Right(),1);
  assert.equal(live(),2);
  effects.update(.8);
  assert.equal(live(),1);
  effects.reset();
  assert.equal(live(),0);
  assert.equal(scene.meshes.length,baseline);
  const wreckage=[createHullFragment(scene,finish),createLocker(scene,finish,false),createLocker(scene,finish,true)];
  for(const piece of wreckage){
    const offset=piece.root.position.subtract(pilotStart());
    assert.ok(Math.hypot(offset.x,offset.y)>piece.radius+1,'Opening lane obstructed');
    if(piece.root.metadata?.stock){
      assert.ok(offset.length()>14,'Locker is already identified at wake-up');
      assert.ok(piece.root.metadata.patch.isEnabled());
    }
  }
  for(const mesh of scene.meshes) {
    assert.ok(mesh.getVerticesData('position').every(Number.isFinite),mesh.name);
    assert.ok(mesh.getVerticesData('normal')?.every(Number.isFinite)??true,mesh.name);
  }
  // The opening uses normal drift and spin, even before suit activation.
  const idle=wakeDrift(wreckage);
  const locker=wreckage[1],dock=locker.root.position.clone();
  const speed=locker.velocity.length(),rotation=locker.orientation.clone();
  for(let i=0;i<60;i++)idle(1/60);
  assert.ok(Vector3.Distance(dock.add(locker.velocity),locker.root.position)<1e-6);
  assert.ok(!locker.orientation.equals(rotation));
  // A long unattended opening must leave the supplies close to the pilot.
  for(let i=0;i<60*60*5;i++){
    idle(1/60);
    assert.ok(Vector3.Distance(dock,locker.root.position)<1.5);
  }
  const last=locker.root.position.clone(),incoming=locker.velocity.clone();
  driftCargo(wreckage,1/60);
  assert.ok(Math.abs(locker.velocity.length()-speed)<1e-8);
  assert.ok(Vector3.Distance(last.add(incoming.scale(1/60)),locker.root.position)<1e-6);
  const network=createCrossroads(scene,sky,atlas,sun,compact,finish);
  const {transit,planets,portals}=network;
  const pilot={position:Vector3.Zero(),velocity:Vector3.Zero()};
  const body={root:new TransformNode('passenger',scene),velocity:Vector3.Zero(),spin:Vector3.Zero(),orientation:Quaternion.Identity()};
  const dt=1/120;
  const tick=(held=false)=>{
    pilot.position.addInPlace(pilot.velocity.scale(dt));
    if(body.root.isEnabled())body.root.position.addInPlace(body.velocity.scale(dt));
    const destination=transit.step(dt,pilot,held?body:undefined);
    if(destination)network.show(destination);
    return destination;
  };
  function travel(gate){
    const target=gate.destination;
    const aim=gate.center.subtract(pilot.position).normalize();
    for(let k=0;k<5500;k++){
      pilot.velocity.addInPlace(aim.scale(1.2*dt));
      if(tick())break;
    }
    assert.equal(transit.region,target);
    assert.ok(pilot.position.length()<.01&&pilot.velocity.length()<.001);
    assert.ok(planets.every(p=>!p.mesh.isEnabled()||p.home===target));
    assert.equal(portals.surfaces.filter(s=>s.mesh.isEnabled()).length,target==='Interstice'?3:1);
    network.advance(.1);scene.render();
  }
  transit.reset([body]);
  const locals=network.seed();
  assert.equal(locals.filter(o=>o.root.isEnabled()).length,1);
  // Gravity acts identically on loose cargo and the pilot. Test both sides
  // of the point where a stationary astronaut can no longer escape.
  assert.equal(attraction(balanceRadius),suitAcceleration);
  assert.ok(balanceRadius>3.62,'Thrust runs out beyond the disk glow');
  assert.equal(attraction(12)*4,attraction(6));
  assert.equal(attraction(6)*4,attraction(3));
  const atRange=distance=>{
    pilot.position.copyFrom(entrance.center).addInPlaceFromFloats(0,0,-distance);
    pilot.velocity.setAll(0);
  };
  const limit=balanceRadius*entrance.radius;
  atRange(limit+10);
  assert.equal(gravityRisk(entrance,pilot),'pull');
  body.root.position.copyFrom(pilot.position);
  assert.equal(gravityRisk(entrance,pilot,body,.45),'loaded');
  tick();
  assert.equal(pilot.velocity.z,body.velocity.z);
  body.root.position.setAll(0);body.velocity.setAll(0);
  for(let k=0;k<120;k++){pilot.velocity.z-=suitAcceleration*dt;tick();}
  assert.ok(pilot.velocity.z<0);
  assert.equal(gravityRisk(entrance,pilot),'clear');
  atRange(limit-10);
  assert.equal(gravityRisk(entrance,pilot),'overload');
  for(let k=0;k<120;k++){pilot.velocity.z-=suitAcceleration*dt;tick();}
  assert.ok(pilot.velocity.z>0);
  const beforeBraking=pilot.velocity.z;
  for(let k=0;k<120;k++){stabilize(entrance,pilot,undefined,1,dt);tick();}
  assert.ok(pilot.velocity.z>beforeBraking,'Stabilization cannot overpower gravity');
  atRange(limit+300);
  pilot.velocity.set(80,0,60);
  assert.equal(gravityRisk(entrance,pilot),'clear','A passing flight is safe');
  pilot.velocity.set(0,0,-90);
  assert.equal(gravityRisk(entrance,pilot),'clear','No alarm while retreating');
  pilot.position.setAll(0);pilot.velocity.setAll(0);
  body.root.position.copyFrom(entrance.center).addInPlaceFromFloats(0,0,-1.25*entrance.radius);
  body.velocity.copyFrom(entrance.center.normalizeToNew().scale(1.7));
  let contracting=false;
  for(let k=0;k<850&&body.root.isEnabled();k++){
    tick();
    if(body.root.scaling.x<.9)contracting=true;
  }
  assert.ok(contracting);
  assert.equal(body.root.scaling.x,1);
  assert.equal(transit.location(body),'Interstice');
  assert.ok(!body.root.isEnabled()&&pilot.velocity.length()===0);
  planets[0].mesh.setEnabled(false);
  for(const exit of [exits[1],exits[2],exits[0]]){
    travel(transit.gates[0]);
    assert.ok(body.root.isEnabled()&&locals[0].root.isEnabled(),'The same collected objects reappear');
    travel(exit);
    assert.ok(!body.root.isEnabled());
    assert.ok(!planets[0].mesh.isEnabled(),'A destroyed planet stays destroyed on return');
  }
  assert.equal(transit.region,systems[0]);
  transit.reset([body]);
  network.show('Pelagic',true);
  assert.ok(planets[0].mesh.isEnabled());
  // A fast grazing entry must commit to the crossing.
  pilot.position.copyFrom(entrance.center).addInPlaceFromFloats(0,.95*entrance.radius,0);
  pilot.velocity.set(24,0,0);
  for(let k=0;k<480&&transit.region==='Pelagic';k++)tick();
  assert.equal(transit.region,'Interstice');
  transit.reset([body]);
  body.root.position.copyFrom(entrance.center);
  pilot.position.copyFrom(entrance.center).addInPlaceFromFloats(0,1.5,0);
  assert.equal(tick(true),'Interstice');
  assert.equal(transit.location(body),transit.region);
  assert.ok(body.root.isEnabled());
  // A loose object can take a white exit independently of the player.
  body.root.position.copyFrom(exits[2].center);
  body.velocity.setAll(0);
  tick();
  assert.equal(transit.location(body),'Ember');
  assert.ok(!body.root.isEnabled());
  travel(exits[2]);
  assert.ok(body.root.isEnabled());
  transit.remove(body);
  assert.equal(transit.location(body),undefined);
  engine.dispose();
}
console.log('Still desktop and compact scene checks passed.');
