import { Quaternion, Vector3, type TransformNode } from '@babylonjs/core';
import { aperture, pitch } from './collision.ts';

export type Body={
  root:TransformNode,orientation:Quaternion,spin:Vector3,velocity:Vector3,
  mass:number,radius:number
};
type Flyer={position:Vector3,velocity:Vector3};
type Trace={local:Vector3,armed:boolean};
type Run={last:number,direction:number,stage:number};
const Z=Vector3.Forward();
const axis=(c:Body)=>Z.applyRotationQuaternion(c.orientation);
const dot=Vector3.Dot;
export const gains=[12,22,42];
export const cruise=10;

// The jets lose authority in the direction of travel at cruise speed.
// Counter-thrust and sideways steering still work after a transit.
export function thrustStep(v:Vector3,thrust:Vector3,dv:number){
  const speed=v.length(),limit=Math.max(speed,cruise);
  v.addInPlace(thrust.scale(dv));
  if(v.lengthSquared()>limit*limit)v.scaleInPlace(limit/v.length());
}

export class RingField {
  private rings:Body[];
  private train:number[]=[];
  private traces=new Map<Body|'pilot',Map<number,Trace>>();
  private runs=new Map<Body|'pilot',Run>();
  private lockout=0;
  private separated=false;
  private age=0;
  readonly flash=[0,0,0];
  readonly pull=[0,0,0];
  constructor(rings:Body[]){this.rings=rings.slice(0,3);}
  reset(){
    this.train=[];this.lockout=0;this.separated=false;this.age=0;
    this.flash.fill(0);this.pull.fill(0);this.clearPasses();
  }
  // Starting pose only. Normal docking after a separation still needs alignment.
  startLinked(){
    this.reset();
    this.train=[0,1,2];
  }
  clearPasses(){this.runs.clear();this.traces.clear();}
  get linked():readonly number[]{return this.train;}
  includes(i:number){return this.train.includes(i);}
  paired(i:number,j:number){return this.includes(i)&&this.includes(j);}
  mass(i:number){
    return this.includes(i)?this.train.reduce((m,j)=>m+this.rings[j].mass,0):this.rings[i].mass;
  }
  // Project the linked members onto one rotating axis. Solve around their
  // shared mass center so pushing a single member moves the whole group.
  private constrain(held:number,attaching=false){
    const train=this.train;
    const q=this.rings[train[0]].orientation;
    const step=Z.applyRotationQuaternion(q).scale(pitch);
    const center=Vector3.Zero(),velocity=Vector3.Zero(),spin=Vector3.Zero();
    let total=0,mean=0;
    train.forEach((i,k)=>{
      const c=this.rings[i],m=c.mass+(i===held?100:0);
      center.addInPlace(c.root.position.scale(m));velocity.addInPlace(c.velocity.scale(m));
      spin.addInPlace(c.spin.scale(m));total+=m;mean+=m*k;
    });
    center.scaleInPlace(1/total);velocity.scaleInPlace(1/total);
    spin.scaleInPlace((attaching ? .46 : 1)/total);mean/=total;
    train.forEach((i,k)=>{
      const c=this.rings[i],arm=step.scale(k-mean);
      c.root.position.copyFrom(center).addInPlace(arm);
      c.orientation.copyFrom(q);c.root.rotationQuaternion=c.orientation;
      c.spin.copyFrom(spin);
      c.velocity.copyFrom(velocity).addInPlace(Vector3.Cross(spin,arm));
    });
  }

  // Called after integration, before collisions. Two open ends accept a
  // new member. A field cannot pull through the middle of a linked pair.
  dock(dt:number,held:number,available:(i:number)=>boolean){
    this.age+=dt;
    for(let i=0;i<3;i++){
      this.flash[i]=Math.max(0,this.flash[i]-dt*2.8);
      this.pull[i]=0;
    }
    this.lockout=Math.max(0,this.lockout-dt);
    if(this.train.length&&!this.train.some(available))return;
    if(this.train.some(i=>!available(i)))this.unlink();
    if(this.train.length){
      this.constrain(held);
      if(this.train.length===3)return;
    }
    if(this.lockout>0)return;
    let waiting=false;
    for(let a=0;a<3;a++)for(let b=a+1;b<3;b++){
      if(!available(a)||!available(b)||this.paired(a,b))continue;
      const i=this.includes(b)?b:a,j=i===a?b:a;
      const first=this.rings[i],second=this.rings[j];
      const z=axis(first),offset=second.root.position.subtract(first.root.position);
      const along=dot(z,offset),gap=Math.abs(along)-pitch;
      const sign=Math.sign(along);
      if(gap< -3.5||gap>4)continue;
      if(this.train.length&&this.train[sign>0?this.train.length-1:0]!==i)continue;
      const lateral=offset.subtract(z.scale(along));
      if(lateral.length()>3.2||dot(z,axis(second))<.94||
        Math.abs(Quaternion.Dot(first.orientation,second.orientation))<.96)continue;
      const rel=second.velocity.subtract(first.velocity);
      if(this.separated&&sign*dot(z,rel)>=0){waiting=true;continue;}
      if(rel.length()>4.5)continue;
      const k=1-Math.exp(-6*dt);
      this.pull[i]=this.pull[j]=.8;
      const m1=this.mass(i)+(held===i||this.paired(held,i)?100:0);
      const m2=second.mass+(held===j?100:0);
      const offsetFix=lateral.add(z.scale(sign*gap)).scale(k);
      for(const index of this.train.length?this.train:[i]){
        this.rings[index].root.position.addInPlace(offsetFix.scale(m2/(m1+m2)));
        this.rings[index].velocity.addInPlace(rel.scale(k*m2/(m1+m2)));
      }
      second.root.position.subtractInPlace(offsetFix.scale(m1/(m1+m2)));
      second.velocity.subtractInPlace(rel.scale(k*m1/(m1+m2)));
      second.orientation=Quaternion.Slerp(second.orientation,first.orientation,k);
      second.root.rotationQuaternion=second.orientation;
      if(Math.abs(gap)<.185&&lateral.length()<.23){
        if(!this.train.length)this.train=[i];
        if(sign>0)this.train.push(j);else this.train.unshift(j);
        this.constrain(held,true);
        this.separated=false;
        this.runs.clear();
        for(const id of this.train)this.flash[id]=.8;
      }
      return;
    }
    if(!waiting)this.separated=false;
  }

  unlink(){
    this.train=[];this.lockout=1.2;this.runs.clear();
  }
  // Spread linked platforms in both directions while preserving the
  // group's net momentum. The individual contact impulse is applied outside.
  separate(hit:number,held:number){
    if(!this.includes(hit))return false;
    const direction=axis(this.rings[hit]);
    const masses=this.train.map(i=>this.rings[i].mass+(i===held?100:0));
    const center=masses.reduce((s,m,k)=>s+k*m,0)/masses.reduce((a,b)=>a+b,0);
    this.train.forEach((i,k)=>{
      const c=this.rings[i];
      c.velocity.addInPlace(direction.scale((k-center)*1.65));
      c.spin.addInPlace(Vector3.Up().applyRotationQuaternion(c.orientation).scale(.052*(k-center)));
      this.flash[i]=1;
    });
    this.unlink();this.separated=true;
    return true;
  }
  // Swept local plane crossing works in either direction, including moving
  // rings. A traveler has to leave the rim before a return trip can fire.
  pass(id:Body|'pilot',flyer:Flyer,radius:number,available:(i:number)=>boolean){
    let traces=this.traces.get(id);
    if(!traces){traces=new Map();this.traces.set(id,traces);}
    let boosted=0;
    for(let i=0;i<this.rings.length;i++){
      if(!available(i)){traces.delete(i);continue;}
      const c=this.rings[i];
      const local=flyer.position.subtract(c.root.position).applyRotationQuaternion(c.orientation.conjugate());
      const pre=traces.get(i);
      const armed=pre ? pre.armed||Math.abs(local.z)>.48 : Math.abs(local.z)>.001;
      traces.set(i,{local,armed});
      if(!pre?.armed||!((pre.local.z<0&&local.z>=0)||(pre.local.z>0&&local.z<=0)))continue;
      const fraction=pre.local.z/(pre.local.z-local.z);
      const point=Vector3.Lerp(pre.local,local,fraction);
      const along=axis(c),dir=Math.sign(local.z-pre.local.z);
      if(Math.hypot(point.x,point.y)+radius>aperture||
        dir*dot(flyer.velocity.subtract(c.velocity),along)<=.005)continue;
      const run=this.runs.get(id);
      const adjacent=run&&run.direction===dir&&this.paired(i,run.last)
        &&this.train.indexOf(i)-this.train.indexOf(run.last)===dir;
      const stage=adjacent?Math.min(2,run.stage+1):0;
      this.runs.set(id,{last:i,direction:dir,stage});
      traces.set(i,{local,armed:false});
      flyer.velocity.addInPlace(along.scale(dir*gains[stage]));
      this.flash[i]=1;boosted=stage+1;
    }
    return boosted;
  }
  forget(id:Body|'pilot'){this.runs.delete(id);this.traces.delete(id);}
  get time(){return this.age;}
}
