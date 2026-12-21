// node --experimental-strip-types games/still-flight/rings.test.mjs
import assert from 'node:assert/strict';
import {Vector3 as V,Quaternion as Q} from '@babylonjs/core';
import {RingField,cruise,thrustStep,gains} from './rings.ts';
import {GravitationalTether,pickTether,acquisitionRange,breakRange} from './tether.ts';
import {Transit,entrance,attraction,gravityRisk} from './passage.ts';
import {pitch,aperture,launchPositions,pilotStart,rimRadius,deckTop,surfaceGap,gripReach,SuitIntegrity} from './collision.ts';

const on=()=>true;
function setup(){
  const bodies=[180,280,380].map((mass,i)=>({
    root:{position:new V(0,0,pitch*i)},orientation:Q.Identity(),
    velocity:V.Zero(),spin:V.Zero(),mass,radius:0
  }));
  const field=new RingField(bodies);
  const tick=(n=1,visible=on)=>{
    for(let i=0;i<n;i++)field.dock(.016,-1,visible);
  };
  return {bodies,field,tick};
}
const near=(v,w)=>assert.ok(Math.abs(v-w)<.0001,v+' vs '+w);
{
  const gap=p=>surfaceGap(p,0,0);
  near(gap(new V(5,deckTop+2.1,-4)),2.1);
  near(gap(new V(rimRadius,0,-2.1)),1.5);
  assert.ok(gap(new V(rimRadius,0,-3.1))<=gripReach);
  assert.ok(gap(new V(rimRadius,0,-3.11))>gripReach);
  near(gap(V.Zero()),aperture);
  near(surfaceGap(new V(0,0,3),3,.75),2.25);
}
{
  const suit=new SuitIntegrity(),deck={},rock={};
  for(const speed of [-6,0,1.99])suit.hit(deck,speed);
  assert.equal(suit.percent,100);
  suit.hit(deck,2);
  assert.equal(suit.percent,98);
  suit.advance(.01);
  suit.hit(deck,5);
  suit.hit(deck,3);
  assert.equal(suit.percent,89);
  suit.hit(rock,2);
  assert.equal(suit.percent,87);
  suit.advance(.4);
  suit.hit(deck,5);
  assert.equal(suit.percent,76);
  suit.hit(rock,86);
  assert.equal(suit.percent,0);
  assert.equal(new SuitIntegrity().percent,100);
  assert.equal(suit.cracked,false); // Dropping below half is only the first blow.
  suit.hit({},2);
  assert.equal(suit.cracked,true);
}
{
  const suit=new SuitIntegrity(),hull={};
  suit.hit(hull,18);
  assert.equal(suit.percent,50);
  suit.advance(.02);
  suit.hit(hull,18);
  suit.hit({},1.99);
  assert.equal(suit.cracked,false);
  suit.advance(.31);
  suit.hit(hull,2);
  assert.equal(suit.cracked,true);
  assert.equal(new SuitIntegrity().cracked,false);
}
const momentum=bodies=>bodies.reduce((v,c)=>v.add(c.velocity.scale(c.mass)),V.Zero());
{
  const {bodies,field}=setup();
  field.startLinked();
  const pilot={position:new V(rimRadius,0,-19),velocity:V.Zero(),angular:V.Zero(),body:Q.Identity()};
  const ray=origin=>pickTether(origin,V.Forward(),bodies,on);
  assert.equal(ray(new V(0,0,-12)),undefined,'The open bore cannot catch the beam');
  assert.equal(ray(new V(rimRadius,0,-acquisitionRange-1)),undefined);
  const events=[],link=new GravitationalTether(bodies,field,100,event=>events.push(event));
  const step=()=>{
    link.step(1/60,pilot,false,false);
    pilot.position.addInPlace(pilot.velocity.scale(1/60));
    for(const c of bodies)c.root.position.addInPlace(c.velocity.scale(1/60));
  };
  link.press(ray(pilot.position));
  link.release();
  assert.equal(link.index,0);
  link.press();
  for(let i=0;i<80;i++)step();
  link.release();
  const coast=pilot.velocity.z;
  assert.ok(coast>0&&bodies.every(c=>c.velocity.z<0));
  step();
  near(coast,pilot.velocity.z);
  near(momentum(bodies).z+100*coast,0);
  link.press();
  for(let i=0;i<720;i++)step();
  link.release();
  near(link.point(pilot.position).distance,2);
  near(pilot.velocity.z-bodies[0].velocity.z,0);
  link.press();link.release();
  assert.equal(link.connected,false);
  link.press(ray(pilot.position));
  pilot.position.z-=breakRange;
  step();
  assert.equal(link.connected,false);
  assert.equal(events.at(-1),'lost');
}
{
  const {bodies,field}=setup();
  const pilot={position:new V(rimRadius,0,-9),velocity:V.Zero(),angular:V.Zero(),body:Q.Identity()};
  const link=new GravitationalTether(bodies,field,100,()=>{});
  link.press(pickTether(pilot.position,V.Forward(),bodies,on));
  bodies[0].orientation=Q.RotationAxis(V.Forward(),Math.PI/2);
  near(link.point(pilot.position).point.y,rimRadius);
  bodies[0].spin.z=.05;
  link.step(1/60,pilot,false,false);
  assert.ok(pilot.angular.z>0&&pilot.angular.z<.05,'Spin synchronizes gradually');
  bodies[0].spin.z=1;
  link.step(1/60,pilot,false,false);
  assert.equal(link.connected,false);
}
{
  const {bodies,field,tick}=setup();
  bodies[2].root.position.x=5;
  bodies[1].root.position.addInPlaceFromFloats(1,.32,1);
  bodies[1].velocity.z=.1;
  const start=momentum(bodies);
  tick(1);
  assert.ok(field.pull[0]&&bodies[1].root.position.x<1);
  tick(60);
  assert.deepEqual(field.linked,[0,1]);
  near(momentum(bodies).z,start.z);
  near(V.Distance(bodies[0].root.position,bodies[1].root.position),pitch);
  assert.equal(field.separate(2,-1),false);
  assert.equal(field.separate(1,-1),true);
  near(momentum(bodies).z,start.z);
  tick(150);
  assert.equal(field.linked.length,0);
  assert.ok(bodies[0].velocity.z<bodies[1].velocity.z);
}
{
  const {bodies,field,tick}=setup();
  bodies[1].orientation=Q.RotationYawPitchRoll(1,0,0);
  tick(120);
  assert.equal(field.linked.length,0);
  bodies[1].orientation=Q.Identity();
  tick(60,i=>i!==1);
  assert.equal(field.linked.length,0);
  tick(2);
  assert.deepEqual(field.linked,[0,1,2]);
  assert.equal(field.mass(2),840);
  bodies[1].velocity.x=3;tick();
  for(const b of bodies)near(b.velocity.x,1);
  for(const b of bodies)b.velocity.setAll(0);
  for(const direction of [-1,1]){
    for(const id of ['pilot',{}]){
      field.forget(id);
      const v=new V(0,0,direction*2);
      const f={position:new V(0,0,0),velocity:v};
      const rad=id==='pilot'?.32:.9;
      const stages=[];
      for(let i=0;i<=Math.ceil((2*pitch+2)*10);i++){
        f.position.z=(direction>0?-1:2*pitch+1)+direction*.1*i;
        const stage=field.pass(id,f,rad,on);
        if(stage)stages.push(stage);
      }
      assert.deepEqual(stages,[1,2,3]);near(v.z,78*direction);
      thrustStep(v,new V(0,0,direction),2);
      near(v.z,78*direction);
    }
  }
  const before=momentum(bodies);
  assert.ok(field.separate(1,-1));
  assert.equal(field.linked.length,0);
  near(momentum(bodies).z,before.z);
  assert.ok(bodies[0].velocity.z<bodies[1].velocity.z&&bodies[1].velocity.z<bodies[2].velocity.z);
  tick(100);
  assert.equal(field.linked.length,0);
}
{
  const {field,bodies}=setup();
  const f={position:new V(0,0,-.18),velocity:V.Forward()};
  field.pass('pilot',f,.32,on);
  f.position.z=.03;
  assert.equal(field.pass('pilot',f,.32,on),1);
  near(f.velocity.z,13);
  f.position.z=-.02;f.velocity.z=-1;
  assert.equal(field.pass('pilot',f,.32,on),0,'No chatter inside the field');
  f.position.set(aperture-.2,0,-1);f.velocity.z=1;
  field.pass('pilot',f,.32,on);f.position.z=1;
  assert.equal(field.pass('pilot',f,.32,on),0,'The rim is solid');
  const q=Q.RotationYawPitchRoll(Math.PI/2,.4,.2);
  const axis=V.Forward().applyRotationQuaternion(q);
  bodies[0].orientation=q;
  f.position=axis.negate();f.velocity=axis.clone();
  field.forget('pilot');
  field.pass('pilot',f,.32,on);f.position=axis.clone();
  assert.equal(field.pass('pilot',f,.32,on),1);
  near(V.Dot(f.velocity,axis),13);
  const v=V.Zero();
  for(let i=0;i<100;i++)thrustStep(v,V.Forward(),.13);
  near(v.length(),cruise);
}
// Actual starting lane, both thrust and coast. No targeting assist.
for(const hz of [25,60,144]){
  const dt=1/hz;
  const {field,bodies}=setup();
  launchPositions().forEach((p,i)=>{
    bodies[i].root.position.copyFrom(p);
    bodies[i].root.setEnabled=()=>{};
    bodies[i].root.scaling=V.One();
  });
  field.startLinked();
  const transit=new Transit();
  transit.reset(bodies);
  const pilot={position:pilotStart(),velocity:V.Zero()},passes=[];
  near(V.Distance(pilot.position,bodies[0].root.position),100);
  assert.ok(aperture>=8&&pitch>=30);
  assert.equal(attraction((entrance.center.z-bodies[2].root.position.z)/entrance.radius),0);
  const alerts=[];
  for(let t=0;t<30&&transit.region==='Pelagic';t+=dt){
    field.dock(dt,-1,on);
    if(hz!==60||passes.length===0)thrustStep(pilot.velocity,V.Forward(),1.2*dt);
    pilot.position.addInPlace(pilot.velocity.scale(dt));
    const stage=field.pass('pilot',pilot,.32,on);
    if(stage)passes.push({stage,t,v:pilot.velocity.z});
    const risk=gravityRisk(entrance,pilot);
    if(alerts.at(-1)!==risk)alerts.push(risk);
    transit.step(dt,pilot);
  }
  assert.equal(transit.region,'Interstice');
  assert.deepEqual(alerts,['clear','approach','closing','overload']);
  assert.equal(gravityRisk(transit.gates[0],pilot),'clear');
  assert.deepEqual(passes.map(x=>x.stage),[1,2,3]);
  near(passes[0].v,cruise+gains[0]);
  assert.ok(passes[2].v>cruise*8);
  for(let i=1;i<3;i++){
    near(passes[i].v-passes[i-1].v,gains[i]);
    assert.ok(Math.abs(passes[i].t-passes[i-1].t-pitch/passes[i-1].v)<=dt+.001);
  }
  assert.deepEqual(field.linked,[0,1,2]);
}
console.log('Tether, docking, momentum, release, two-way boosts, clearance and cruise checks passed.');
