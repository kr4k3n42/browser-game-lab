import { Quaternion, Vector3 } from '@babylonjs/core';
import type { Body } from './rings.ts';

// The alarm and manual flight share the same positions, spin and momentum.
export function driftCargo(cargo:Body[],dt:number){
  for(const c of cargo){
    if(!c.root.isEnabled())continue;
    c.root.position.addInPlace(c.velocity.scale(dt));
    const speed=c.spin.length();
    if(speed>0)c.orientation=Quaternion.RotationAxis(c.spin.scale(1/speed),speed*dt).multiply(c.orientation).normalize();
    c.root.rotationQuaternion=c.orientation;
  }
}

// Only an extended wait needs special handling. After 30 seconds gently
// curve each loose object's path into a small orbit so it stays in reach.
// Engaging releases it along its current tangent at its normal speed.
export function wakeDrift(cargo:Body[]){
  const moving=cargo.filter(c=>c.root.isEnabled()&&c.velocity.lengthSquared()>0).map(c=>{
    const axis=Vector3.Cross(c.velocity,Vector3.Up());
    if(axis.lengthSquared()===0)axis.copyFromFloats(1,0,0);
    return {c,axis:axis.normalize()};
  });
  let elapsed=0;
  return (dt:number)=>{
    elapsed+=dt;
    const turn=Math.min(dt,elapsed-30)/30;
    if(turn>0){
      for(const {c,axis} of moving){
        c.velocity.applyRotationQuaternionInPlace(Quaternion.RotationAxis(axis,turn));
      }
    }
    driftCargo(cargo,dt);
  };
}
