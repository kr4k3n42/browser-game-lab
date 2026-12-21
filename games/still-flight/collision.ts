import { Vector3, Quaternion, Matrix } from '@babylonjs/core';

export type CollisionBox={center:Vector3;half:Vector3;orientation:Quaternion};
export function boxesContact(a:CollisionBox,b:CollisionBox){
  const axes=(q:Quaternion)=>{const m=Matrix.FromQuaternionToRef(q,Matrix.Identity());return [Vector3.Right(),Vector3.Up(),Vector3.Forward()].map(v=>Vector3.TransformNormal(v,m));};
  const aa=axes(a.orientation),bb=axes(b.orientation),delta=b.center.subtract(a.center);
  let depth=Infinity,normal=Vector3.Right();
  for(const candidate of [...aa,...bb,...aa.flatMap(x=>bb.map(y=>Vector3.Cross(x,y)))]){
    if(candidate.lengthSquared()<1e-10)continue;
    const n=candidate.normalize();
    const extent=(box:CollisionBox,axis:Vector3[])=>[box.half.x,box.half.y,box.half.z].reduce((sum,h,i)=>sum+h*Math.abs(Vector3.Dot(axis[i],n)),0);
    const overlap=extent(a,aa)+extent(b,bb)-Math.abs(Vector3.Dot(delta,n));
    if(overlap<=0)return;
    if(overlap<depth){depth=overlap;normal=Vector3.Dot(delta,n)>=0?n:n.scale(-1);}
  }
  return {normal,depth};
}

export function collisionImpulse(a:Vector3,b:Vector3,normal:Vector3,massA:number,massB:number){
  const closing=Vector3.Dot(b.subtract(a),normal);
  if(closing>=0)return 0;
  const impulse=-(1+.12)*closing/(1/massA+1/massB);
  a.subtractInPlace(normal.scale(impulse/massA));
  b.addInPlace(normal.scale(impulse/massB));
  return impulse;
}

// Sphere against a box in station-local coordinates, including embedded centers.
export function boxContact(point:Vector3,center:Vector3,half:Vector3,radius:number){
  const p=point.subtract(center);
  const closest=new Vector3(Math.max(-half.x,Math.min(half.x,p.x)),Math.max(-half.y,Math.min(half.y,p.y)),Math.max(-half.z,Math.min(half.z,p.z)));
  const delta=p.subtract(closest),distance=delta.length();
  if(distance>=radius)return;
  if(distance>1e-8)return {normal:delta.scale(1/distance),depth:radius-distance};
  const gaps=[half.x-Math.abs(p.x),half.y-Math.abs(p.y),half.z-Math.abs(p.z)];
  const axis=gaps.indexOf(Math.min(...gaps));
  const normal=Vector3.Zero();normal[['x','y','z'][axis] as 'x'|'y'|'z']=([p.x,p.y,p.z][axis]<0?-1:1);
  return {normal,depth:radius+gaps[axis]};
}

// Shared scale for the artifact, mirror, contact solver and transit field.
export const rimRadius=8.6, rimTube=.6;
export const aperture=rimRadius-rimTube;
export const deckTop=-(rimRadius+rimTube);
export const deckWidth=9.5,deckLength=10.8;
export const deckHeight=(index:number)=>1.55+.62*index;
export const pitch=30;
export const stationBounds=Math.hypot(deckWidth,deckLength,deckHeight(2)-deckTop);
const firstRingZ=19.2;
export const launchPositions=()=>[0,1,2].map(i=>new Vector3(0,0,firstRingZ+i*pitch));
export const pilotStart=()=>new Vector3(0,0,firstRingZ-100);
export const deckCenter=(i:number)=>new Vector3(0,deckTop-deckHeight(i)*.5,0);
export const deckHalf=(i:number)=>new Vector3(deckWidth,deckHeight(i)*.5,deckLength);

// Visible ring lies in the local XY plane. The hole remains open.
export function ringContact(point:Vector3,radius:number){
  const radial=Math.hypot(point.x,point.y);
  const closest=radial>1e-8?new Vector3(point.x*rimRadius/radial,point.y*rimRadius/radial,0):new Vector3(rimRadius,0,0);
  const delta=point.subtract(closest),distance=delta.length(),reach=radius+rimTube;
  if(distance>=reach)return;
  return {normal:distance>1e-8?delta.scale(1/distance):new Vector3(0,0,1),depth:reach-distance};
}

export function artifactContact(point:Vector3,index:number,radius:number){
  return ringContact(point,radius)??boxContact(point,deckCenter(index),deckHalf(index),radius);
}

// A grip attaches to the closest solid surface, never the empty bore.
export const gripReach=2.5, gripSpeed=1;
export function surfaceGap(local:Vector3,index:number,radius:number){
  if(radius>0)return Math.max(0,local.length()-radius);
  const rim=Math.hypot(Math.hypot(local.x,local.y)-rimRadius,local.z)-rimTube;
  const d=local.subtract(deckCenter(index)),half=deckHalf(index);
  const deck=Math.hypot(Math.max(0,Math.abs(d.x)-half.x),
    Math.max(0,Math.abs(d.y)-half.y),Math.max(0,Math.abs(d.z)-half.z));
  return Math.max(0,Math.min(rim,deck));
}

export const hardImpactSpeed=2;
export class SuitIntegrity {
  percent=100;
  cracked=false;
  private time=0;
  private contacts=new WeakMap<object,{until:number,loss:number}>();
  advance(dt:number){this.time+=dt;}
  hit(target:object,closing:number){
    if(closing<hardImpactSpeed)return;
    // Coalesce helmet, torso and leg contacts. Only the strongest normal
    // speed in a single strike counts, even across physics substeps.
    const prior=this.contacts.get(target);
    const loss=Math.min(100,Math.round(2+3*(closing-hardImpactSpeed)));
    if(prior&&prior.until>this.time){
      this.percent=Math.max(0,this.percent-Math.max(0,loss-prior.loss));
      prior.loss=Math.max(prior.loss,loss);
    }else{
      // A strike can weaken the glass or break already weakened glass.
      if(this.percent<=50)this.cracked=true;
      this.contacts.set(target,{until:this.time+.3,loss});
      this.percent=Math.max(0,this.percent-loss);
    }
  }
}
