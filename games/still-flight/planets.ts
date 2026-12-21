import { Scene, Mesh, MeshBuilder, RawTexture, Vector3, Quaternion } from '@babylonjs/core';
import type { Universe } from './passage.ts';
import { paintWorld } from './worlds.ts';

export type PlanetTarget={home?:Universe;mesh:Mesh;radius:number;rings:Mesh[];spinAxis?:Vector3;spinRate?:number;initialRotation?:Quaternion};
export function updatePlanetRotation(planets:PlanetTarget[],dt:number){
  for(const p of planets){
    if(!p.mesh.isEnabled()||!p.spinAxis||!p.spinRate)continue;
    p.mesh.rotationQuaternion=Quaternion.RotationAxis(p.spinAxis,p.spinRate*dt).multiply(p.mesh.rotationQuaternion??Quaternion.Identity()).normalize();
  }
}
export function createPlanetSystem(scene:Scene,original:Mesh,atlas:RawTexture,sun:Vector3,compact:boolean,home:Universe="Pelagic"):PlanetTarget[]{
  const specs=home==='Borealis'?[
    {name:'Rime',radius:50,position:new Vector3(-57,6,144),colors:['#180f43','#659fe0','#ddd8ff'],style:'ice',ring:true},
    {name:'Violet',radius:17,position:new Vector3(23,28,108),colors:['#47315d','#9960b9','#efcfff'],style:'crater',ring:false},
    {name:'Nacre',radius:27,position:new Vector3(148,-78,177),colors:['#074158','#4ec0c9','#f6fefa'],style:'bands',ring:true},
    {name:'Cirrus',radius:36,position:new Vector3(88,71,-170),colors:['#19183f','#436bac','#c5d8ee'],style:'ice',ring:false}
  ]:home==='Ember'?[
    {name:'Ferrum',radius:50,position:new Vector3(-28,-41,112),colors:['#421829','#d04214','#ffb32e'],style:'bands',ring:false},
    {name:'Slate',radius:19,position:new Vector3(-92,65,157),colors:['#241630','#613639','#b59184'],style:'crater',ring:false},
    {name:'Pyre',radius:19,position:new Vector3(92,42,115),colors:['#884125','#e27f39','#ffe9a6'],style:'bands',ring:true},
    {name:'Ochre',radius:37,position:new Vector3(-64,8,-162),colors:['#702a24','#c96432','#e7ac66'],style:'crater',ring:false}
  ]:[
    {name:'Pelagic',radius:50,position:original.position.clone(),colors:['#063465','#12839a','#cad8de'],style:'ocean',ring:false},
    {name:'Cinder',radius:12,position:new Vector3(-48,-13,105),colors:['#512f27','#ae6540','#dba872'],style:'crater',ring:false},
    {name:'Aurora',radius:32,position:new Vector3(-99,60,224),colors:['#533843','#cc8a58','#ffdfb5'],style:'bands',ring:true},
    {name:'Frost',radius:20,position:new Vector3(275,41,-150),colors:['#486c87','#aacdd9','#e7f4ef'],style:'ice',ring:true},
    {name:'Vesper',radius:65,position:new Vector3(-405,85,-236),colors:['#584d76','#927a9d','#d4b7ae'],style:'bands',ring:false}
  ];
  return specs.map((s,index)=>{
    const mesh=index===0?original:MeshBuilder.CreateSphere(s.name,{diameter:s.radius*2,segments:40},scene);
    mesh.position.copyFrom(s.position);mesh.name=s.name;
    const spinAxis=[new Vector3(.2,1,.12),new Vector3(-.3,1,.2),new Vector3(.43,1,-.625),new Vector3(-.45,1,-.3),new Vector3(.15,1,.5)][index].normalize();
    const spinRate=[.055,.08,.065,-.045,.04][index];
    const initialRotation=Quaternion.RotationAxis(Vector3.Cross(Vector3.Up(),spinAxis).normalize(),Math.acos(spinAxis.y));
    mesh.rotationQuaternion=initialRotation.clone();
    const rings=paintWorld(mesh,scene,atlas,sun,s,compact);
    mesh.setEnabled(home==='Pelagic');
    return {home,mesh,radius:s.radius,rings,spinAxis,spinRate,initialRotation};
  });
}
