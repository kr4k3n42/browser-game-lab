// Run with node games/still-flight/study/pose.test.mjs
import assert from 'node:assert/strict';
import { NullEngine, Quaternion, Scene, TransformNode, Vector3 } from '@babylonjs/core';
import { createGlove } from '../gloves.ts';
import { createAstronautBody } from '../body.ts';
import { createFinish } from '../hardware.ts';
import { createNoiseAtlas } from '../surface.ts';
import { armPose } from '../pose.ts';

const engine=new NullEngine();
const scene=new Scene(engine);
const suit=new TransformNode('astronaut',scene);
const finish=createFinish(scene,createNoiseAtlas(scene,true),Vector3.Up());
const hands=[-1,1].map(side=>createGlove(scene,suit,finish,side));
const body=createAstronautBody(scene,suit,finish,hands);
for(const pilot of [true,false])for(const width of [.6,1])for(const t of [0,2.1,9,18]){
  suit.rotationQuaternion=Quaternion.RotationYawPitchRoll(.74*t,-.33,t*.58);
  for(const reach of [0,.5,1]){
    hands.forEach(({hand,palm,pose},i)=>{
      pose(.1,Vector3.Zero(),Vector3.Zero(),false,reach>0);
      if(pilot)body.poseArms[i](armPose(i?1:-1,true,t,width,reach));
      else body(t,width,reach,new Vector3(-1,1,reach),new Vector3(1,-1,t%2-1));
      const fore=body.emitters[i].parent;
      const elbow=fore.computeWorldMatrix(true).getTranslation();
      const wrist=Vector3.TransformCoordinates(new Vector3(0,-.311,0),fore.getWorldMatrix());
      const seal=Vector3.TransformCoordinates(new Vector3(0,0,-.133),hand.computeWorldMatrix(true));
      palm.computeWorldMatrix(true);
      const direction=wrist.subtract(elbow).normalize();
      assert.ok(Math.abs(Vector3.Distance(elbow,wrist)-.311)<1e-6,'Forearm length changed');
      assert.ok(Vector3.Distance(wrist,seal)<1e-6,'Cuff detached from sleeve');
      assert.ok(Vector3.Dot(direction,palm.getAbsolutePosition().subtract(wrist).normalize())>.99999,'Palm off wrist centerline');
      assert.ok(Vector3.Dot(direction,palm.getDirection(Vector3.Forward()).normalize())>.99999,'Palm bent at wrist');
      assert.ok(Vector3.Dot(fore.getDirection(Vector3.Forward()).normalize(),palm.getDirection(Vector3.Up()).normalize())>.99999,'Wrist twisted');
    });
  }
}
engine.dispose();
console.log('Flight and study wrist alignment passed');
