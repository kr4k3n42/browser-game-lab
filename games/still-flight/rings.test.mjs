// node --experimental-strip-types games/still-flight/rings.test.mjs
import assert from 'node:assert/strict';
import {Vector3 as V,Quaternion as Q} from '@babylonjs/core';
import {RingField,cruise,thrustStep} from './rings.ts';
import {pitch,aperture} from './collision.ts';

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
const momentum=bodies=>bodies.reduce((v,c)=>v.add(c.velocity.scale(c.mass)),V.Zero());
{
  const {bodies,field,tick}=setup();
  bodies[2].root.position.x=3;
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
      for(let i=0;i<=120;i++){
        f.position.z=(direction>0?-1:2*pitch+1)+direction*.1*i;
        const stage=field.pass(id,f,rad,on);
        if(stage)stages.push(stage);
      }
      assert.deepEqual(stages,[1,2,3]);near(v.z,18.5*direction);
      thrustStep(v,new V(0,0,direction),2);
      near(v.z,18.5*direction);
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
  near(f.velocity.z,3.5);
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
  near(V.Dot(f.velocity,axis),3.5);
  const v=V.Zero();
  for(let i=0;i<100;i++)thrustStep(v,V.Forward(),.13);
  near(v.length(),cruise);
}
console.log('Ring fields: docking, momentum, release, two-way boosts, clearance and cruise checks passed.');
