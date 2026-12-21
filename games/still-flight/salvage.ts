import { Color3, Mesh, MeshBuilder, Quaternion, TransformNode, Vector3, type Scene, type ShaderMaterial } from '@babylonjs/core';
import { inkSuit, Part, alloy, ceramic, graphite, ivory, lamp, navy, red, rubber } from './hardware.ts';
import { pilotStart } from './collision.ts';
import type { LockerStock } from './supplies.ts';

// The open service face points toward the starting visor.
export function createLocker(scene:Scene,finish:ShaderMaterial,backup:boolean){
  const root=new TransformNode('fractured service bay',scene);
  const frame=new Part(scene,finish);
  frame.panel([2.8,1.75,.14],[0,0,.45],graphite,.045);
  frame.panel([2.96,.16,1.15],[0,-.88,.02],alloy,.04);
  for(const x of [-1.37,1.37]){
    frame.panel([.12,1.78,1.02],[x,0,0],ceramic,.03);
    frame.panel([.09,.11,.34],[x,.78,-.44],lamp);
  }
  // Broken hull rib with torn insulation peeled away from the exposed rack.
  frame.panel([1.95,.10,.92],[-.55,.92,.15],ivory,.035).rotation.z=.09;
  frame.panel([1.24,.055,.77],[1.01,1.10,.14],alloy).rotation.z=.39;
  for(const x of [-1.05,-.88,-.67]){
    frame.drum(.055,.62,[x,-1.11,.34],navy,.034,8).rotation.z=x*.24;
  }
  frame.drum(.74,1.18,[-.76,-.12,-.14],ivory,.69);
  frame.drum(.29,.16,[-.76,.56,-.14],alloy);
  for(const y of [-.51,.23])frame.drum(.76,.105,[-.76,y,-.14],navy);
  frame.panel([.48,1.21,.62],[0,-.09,-.08],navy,.07);
  for(let j=0;j<4;j++)frame.panel([.29,.058,.035],[0,.21-j*.19,-.402],lamp);
  frame.panel([.68,.65,.32],[.81,-.35,-.03],rubber,.07);
  const cassette=new Part(scene,finish);
  cassette.panel([.56,.43,.13],[.81,-.35,-.26],ceramic,.035);
  cassette.panel([.38,.08,.03],[.81,-.35,-.337],red);
  cassette.panel([.08,.29,.034],[.81,-.35,-.337],red);
  const patch=cassette.join(root,'seal cassette');
  // Paired red chevrons echo the pilot's helmet-release marking.
  for(const y of [.34,.56])for(const side of [-1,1]){
    frame.panel([.245,.055,.035],[.8+side*.104,y,-.25],red).rotation.z=-side*.48;
  }
  for(const x of [-1,1]){
    frame.panel([.123,1.49,.039],[x*1.37,-.039,-.519],ivory);
    frame.panel([.125,.27,.044],[x*1.37,.47,-.525],red);
    for(let j=0;j<3;j++){
      frame.panel([.042,.053,1.02],[x*1.444,j*.115-.66,0],graphite);
      frame.panel([.108,.033,.04],[x*1.37,.47-j*.062,-.539],ceramic).rotation.z=.35;
    }
    for(const y of [-.72,-.13,.25,.67])frame.drum(.044,.02,[x*1.37,y,-.541],navy,.044,8).rotation.x=Math.PI/2;
    for(let j=0;j<5;j++)frame.panel([.047,.112,.014],[x*(1.03+j*.069),-.88,-.562],rubber).rotation.z=-.41;
  }
  frame.panel([1.89,.156,.054],[-.01,-.882,-.57],ivory);
  frame.panel([.42,.16,.025],[.47,-.882,-.605],red);
  frame.panel([.81,.63,.09],[.803,.426,-.186],ceramic,.023);
  frame.panel([.735,.08,.043],[.803,.741,-.244],graphite);
  frame.panel([.155,.031,.022],[.803,.743,-.266],lamp);
  for(const y of [-.567,-.466,.175,.283])frame.drum(.77,.021,[-.76,y,-.14],alloy);
  frame.drum(.39,.065,[-.76,.636,-.14],red);
  frame.drum(.33,.031,[-.76,.681,-.14],graphite);
  for(const side of [-1,1]){
    frame.panel([.052,1.16,.042],[side*.209,-.095,-.403],alloy);
    frame.panel([.058,.23,.051],[side*.209,.337,-.41],ivory);
  }
  for(let i=0;i<6;i++){
    frame.panel([.11,1.35,.075],[-1.12+.43*i,-.09,.55],navy);
    frame.panel([.397,.9,.075],[-1.08+.43*i,-.035,.61],i===1?red:ceramic);
    frame.panel([.37,.088,.063],[-1.08+.43*i,.51,.61],alloy);
  }
  for(let j=0;j<5;j++){
    const l=.12+j*.11;
    frame.panel([.042,l,.068],[.52+j*.11,.93+l*.54,-.09],j===3?red:graphite).rotation.z=-.32;
  }
  // Embossed stencils are part of the frame, including in reflections.
  function stencil(text:string,x:number,y:number,z:number,unit:number){
    const letters:Record<string,string[]>={
      O:['111','101','101','101','111'], '2':['111','001','111','100','111'],
      E:['111','100','110','100','111'], V:['101','101','101','101','010'],
      A:['010','101','111','101','101'], '0':['111','101','101','101','111'],
      '7':['111','001','010','010','010']
    };
    for(const ch of text){
      letters[ch]?.forEach((row,j)=>{
        for(const run of row.matchAll(/1+/g)){
          const w=run[0].length;
          frame.panel([unit*w,unit,.006],[x+(run.index!+w/2)*unit,y+(2-j)*unit,z],navy,.001);
        }
      });
      x+=unit*4;
    }
  }
  stencil('O2',-.875,-.115,-.518,.033);
  stencil('EVA 07',-.64,-.881,-.602,.021);
  frame.join(root,'salvage rack');
  // Broken umbilicals follow the tumbling body rather than the camera.
  for(let j=0;j<3;j++){
    const points=Array.from({length:19},(_,k)=>{
      const a=k/18;
      return new Vector3(-.66-.18*j-a*(.48+.2*j)+.11*Math.sin(a*7+j),-.98-a*(.41+.13*j)-.21*Math.sin(4*a),.24-.3*a);
    });
    const tube=MeshBuilder.CreateTube('umbilical',{path:points,radius:.022,tessellation:7,cap:Mesh.CAP_ALL},scene);
    tube.parent=root;
    tube.isPickable=false;
    tube.material=finish;
    const rgb=Color3.FromHexString(j===0?red:navy);
    tube.setVerticesData('color',Float32Array.from({length:tube.getTotalVertices()*4},(_,i)=>[rgb.r,rgb.g,rgb.b,.29][i%4]));
  }
  inkSuit(scene,root);
  const stock:LockerStock={patches:1,oxygen:100,battery:100};
  root.metadata={stock,patch};
  // Keep both racks outside the 14 m identification range until approached.
  root.position.copyFrom(pilotStart()).addInPlace(backup?new Vector3(-22,9,26):new Vector3(6.9,.1,13.6));
  return {root,mass:72,radius:1.57,orientation:Quaternion.RotationYawPitchRoll(backup ? .48 : .23,backup ? .09 : .21,backup ? -.18 : .24),
    velocity:new Vector3(backup?-.018:.014,.003,.004),spin:new Vector3(.004,.018,-.006),visited:true};
}
export function lockerStock(root?:TransformNode):LockerStock|undefined{return root?.metadata?.stock;}

export function createHullFragment(scene:Scene,finish:ShaderMaterial){
  const root=new TransformNode('broken pressure hull',scene);
  const hull=new Part(scene,finish);
  // Three canted skin panels still share one curved structural rib.
  for(let i=-1;i<=1;i++){
    const panel=hull.panel([1.32,.095,2.1-Math.abs(i)*.28],[i*1.22,.18*Math.abs(i),i*.16],ceramic,.035);
    panel.rotation.z=i*.29;
    const rib=hull.panel([1.34,.19,.14],[i*1.22,.10+.19*Math.abs(i),-.67],graphite);
    rib.rotation.z=panel.rotation.z;
    hull.panel([.90,.018,.12],[i*1.22,.238*Math.abs(i)+.056,.28],red).rotation.z=panel.rotation.z;
  }
  hull.panel([.14,.13,2.7],[-.72,.14,-.34],alloy).rotation.x=-.16;
  hull.panel([.14,.14,2.3],[.72,.13,-.2],alloy).rotation.x=.10;
  const mesh=hull.join(root,'buckled hull skin');
  mesh.parent=null;
  root.dispose();
  mesh.position.copyFrom(pilotStart()).addInPlaceFromFloats(13,5.1,17.7);
  return {root:mesh,mass:126,radius:2.05,orientation:Quaternion.RotationYawPitchRoll(.45,-1.08,.31),
    velocity:new Vector3(.008,.003,-.012),spin:new Vector3(.021,-.014,.031),visited:true};
}
