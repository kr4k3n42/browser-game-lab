import { TransformNode, type Scene, type ShaderMaterial, type Vector3 } from '@babylonjs/core';
import { Part, alloy, ceramic, graphite, ivory, navy, red } from './hardware.ts';

export function insulation(scene:Scene,finish:ShaderMaterial,count:number,gate?:Vector3){
  // A stream of jagged insulation, then progressively finer shards.
  const cloud=new TransformNode('insulation flakes',scene);
  let seed=7523;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const banks=Array.from({length:3},(_,i)=>{
    const drift=new TransformNode('fracture train',scene);
    drift.parent=cloud;
    const pieces=new Part(scene,finish);
    for(let k=0;k<count;k++){
      const a=rand()*Math.PI*2;
      const z=8+i*14+rand()*11;
      const x=.94*Math.cos(a)+.16*(rand()-.5);
      const y=.31*Math.sin(a)+x*.39+.13+(.28+.2*i)*(rand()-.5);
      const radius=(Math.pow(rand(),4)*.32+.038)*(gate?1:.53);
      const tone=[ivory,graphite,alloy,red,ceramic,navy][Math.floor(rand()*6)];
      // Leave a clear flight path through the rings.
      const dx=gate?x*z-gate.x-.29*(gate.z-z):x*z;
      if(Math.abs(dx)<4.7 && Math.abs(y*z-(gate?.y??0))<5)continue;
      const wedge=pieces.drum(radius,radius*(.4+rand()*2.1),[x*z,y*z,z],tone,radius*.17,3);
      wedge.rotation.set(rand()*5,rand()*6,rand()*5);
    }
    pieces.join(drift,'shards').isPickable=false;
    return drift;
  });
  return {cloud,animate(t:number){
    banks.forEach((b,i)=>b.rotation.z=.075*Math.sin(t*.084+i)+.055*i);
  }};
}
