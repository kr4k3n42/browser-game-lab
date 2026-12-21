import { MeshBuilder, VertexData, Quaternion, Vector3, type RawTexture, type Scene, type ShaderMaterial, type TransformNode } from '@babylonjs/core';
import { createHorizons } from './horizons.ts';
import { pilotStart } from './collision.ts';
import { Transit, systems, type Region } from './passage.ts';
import { createPlanetSystem } from './planets.ts';
import type { createSky } from './sky.ts';

export function createCrossroads(scene:Scene,sky:ReturnType<typeof createSky>,atlas:RawTexture,
  sun:Vector3,compact:boolean,finish:ShaderMaterial){
  const portals=createHorizons(scene,atlas);
  const transit=new Transit();
  const planets=systems.flatMap(home=>{
    const main=MeshBuilder.CreateSphere(home,{diameter:100,segments:compact?40:64},scene);
    // Frame the approach with Pelagic’s sunlit limb, clear of the ring axis.
    if(home==='Pelagic')main.position.set(-64,-34,pilotStart().z+49);
    return createPlanetSystem(scene,main,atlas,sun,compact,home);
  });
  const destroyed=new Set<TransformNode>();
  let region:Region='Pelagic';
  // Planets, their moons and atmospheres stay in their own sky. Save the
  // actual destruction state before hiding a sky, including the last visit.
  function show(next:Region,reset=false){
    if(reset)destroyed.clear();
    else for(const p of planets)if(p.home===region&&!p.mesh.isEnabled())destroyed.add(p.mesh);
    region=next;
    for(const p of planets)p.mesh.setEnabled(p.home===region&&!destroyed.has(p.mesh));
    portals.show(region);
    sky.district(region);
  }
  function losses(){
    const local=planets.filter(p=>p.home===region);
    return {destroyed:destroyed.size+local.filter(p=>!p.mesh.isEnabled()&&!destroyed.has(p.mesh)).length,
      empty:local.length>0&&local.every(p=>!p.mesh.isEnabled())};
  }
  // A small number of already stranded rocks hint at the nature of the
  // midpoint. Like planet fragments these can be bumped, grabbed and taken out.
  function looseRock(where:Region,i:number,x:number,y:number,z:number,radius:number){
    const rock=MeshBuilder.CreateIcoSphere('drifter · '+where,{radius:1,subdivisions:compact?4:7,flat:true},scene);
    const vertices=rock.getVerticesData('position')!;
    const pigment=where==='Ember'?[.45,.23,.17]:where==='Borealis'?[.42,.57,.72]:[.36,.35,.47];
    const colors=new Float32Array(rock.getTotalVertices()*4);
    for(let v=0;v<vertices.length;v+=3){
      const x=vertices[v],y=vertices[v+1],z=vertices[v+2];
      const grain=Math.sin(x*7+y*8+i)*Math.cos(y*6+z*5)+.48*Math.sin(x*19-y*11+z*16);
      const amount=radius*(.88+.105*grain+.091*Math.cos(x*3+z*2+i));
      vertices[v]*=amount;vertices[v+1]*=amount*.84;vertices[v+2]*=amount;
      const vein=Math.pow(Math.abs(Math.sin(6*y+4*x+grain*.55)),14);
      const tone=.88+.21*grain+.4*vein;
      colors.set([pigment[0]*tone,pigment[1]*tone,pigment[2]*tone,.21],v/3*4);
    }
    const normals:number[]=[];
    VertexData.ComputeNormals(vertices,rock.getIndices()!,normals);
    rock.setVerticesData('normal',normals);
    rock.setVerticesData('position',vertices);
    rock.setVerticesData('color',colors);rock.material=finish;
    rock.position.set(x,y,z);rock.isPickable=false;
    const body={root:rock as TransformNode,radius,mass:Math.round(90+radius**3*120),
      velocity:new Vector3(0,.004,-.006),spin:new Vector3(.018,.041,-.023),
      orientation:Quaternion.Identity(),visited:true};
    transit.add(body,where);
    return body;
  }
  function seed(){
    return [
      looseRock('Interstice',0,-5.6,2.7,11,.75),
      looseRock('Interstice',1,6.2,-3.8,13,.86),
      looseRock('Interstice',2,1.77,-1.65,7,.36),
      looseRock('Borealis',0,-2.9,.84,12,.95),
      looseRock('Borealis',1,5.1,-2.4,15,.54),
      looseRock('Ember',0,3.5,1.8,11,.74),
      looseRock('Ember',1,-4.2,-2,13,1.02),
      looseRock('Pelagic',2,-4.92,-.82,pilotStart().z+7.3,.54)
    ];
  }
  function advance(dt:number){sky.advance(dt);portals.advance(dt);}
  return {transit,show,seed,planets,advance,losses,portals};
}
