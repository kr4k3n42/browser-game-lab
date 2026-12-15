import { Color3, Constants, Mesh, MeshBuilder, RawTexture, Scene, ShaderMaterial, Vector3 } from '@babylonjs/core';

const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 point;
void main(){
  point = uv*2.-1.;
  gl_Position = worldViewProjection * vec4(position,1.);
}`;

const flare=`
precision highp float;
varying vec2 point;
void main(){
  float r = length(point);
  float cold = exp(-r*6.);
  vec3 color = mix(vec3(1.,.36,.08),vec3(1.,.95,.79),smoothstep(.05,.43,cold));
  gl_FragColor=vec4(color,(cold*1.7+exp(-abs(point.y)*75.)*.16)*(1.-smoothstep(.55,1.,r)));
}`;

const burst=`
precision highp float;
varying vec2 point;
uniform float age;
uniform sampler2D atlas;
void main(){
  float r=length(point),t=age;
  vec2 warp=texture2D(atlas,.62*point+.41).rg-.5;
  vec3 dust=texture2D(atlas,point*(1.6-t*.9)+warp*.16).rgb;
  float wave=length(point+warp*.075);
  float edge=.32+.49*t;
  float rim=exp(-abs(wave-edge)*64.)*(1.-t);
  float core=1.-smoothstep(.0,.62+.08*t,r);
  float eddy=core*(.65+dust.r+warp.g*.38);
  float haze=mix(core*1.6,eddy,smoothstep(.0,.27,t));
  float hot=haze*(1.-t)*1.58;
  vec3 color=mix(vec3(.86,.14,.025),vec3(1.,.59,.12),smoothstep(.14,.63,hot));
  color=mix(color,vec3(1.,.96,.82),smoothstep(.56,1.3,hot));
  float glint=exp(-abs(point.y)*75.)*(1.-smoothstep(.16,.96,r))*exp(-t*6.);
  float sparks=smoothstep(.67,.79,dust.g)*(1.-smoothstep(.017,.17,abs(wave-edge)));
  float a=haze+rim+glint+sparks;
  gl_FragColor=vec4(color+vec3(.25,.43,.56)*(glint+rim),clamp(a,0.,1.)*(1.-smoothstep(.14,1.,t)));
}`;

export function createFlightEffects(scene:Scene,atlas:RawTexture,reduceMotion:boolean){
  function light(name:string,source:string){
    const m=new ShaderMaterial(name,scene,{vertexSource,fragmentSource:source},{
      attributes:['position','uv'],uniforms:['worldViewProjection','age'],
      samplers:source===burst?['atlas']:[],needAlphaBlending:true
    });
    if(source===burst)m.setTexture('atlas',atlas);
    m.alphaMode=Constants.ALPHA_ADD;
    m.backFaceCulling=false;
    m.disableDepthWrite=true;
    return m;
  }
  function sprite(name:string,size:number,material:ShaderMaterial){
    const mesh=MeshBuilder.CreatePlane(name,{size},scene);
    mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;
    mesh.material=material;
    mesh.isPickable=false;
    return mesh;
  }
  const trail=light('engine glow',flare);
  // Reuse a small pool so a second impact never cuts off the first flash.
  const flashes=Array.from({length:4},()=>{
    const material=light('vapor',burst);
    const mesh=sprite('impact',1,material);
    mesh.setEnabled(false);
    return {mesh,material,age:1,duration:1};
  });
  let index=0;
  function impact(position:Vector3,radius:number){
    const f=flashes[index++%flashes.length];
    f.age=0;
    f.duration=radius>5?1.8:.68;
    f.mesh.position.copyFrom(position);
    f.mesh.scaling.setAll(radius*(reduceMotion?3.3:5.4));
    f.material.setFloat('age',reduceMotion ? .44 : 0);
    f.mesh.setEnabled(true);
  }
  function update(dt:number){
    for(const f of flashes){
      if(f.age>=1)continue;
      f.age+=dt/f.duration;
      if(f.age>=1)f.mesh.setEnabled(false);
      else f.material.setFloat('age',reduceMotion ? .44+.56*f.age : f.age);
    }
  }
  function exhaust(){
    return sprite('ion trail',reduceMotion ? .52 : 1.3,trail);
  }
  function reset(){
    for(const f of flashes){f.age=1;f.mesh.setEnabled(false);}
  }
  return {impact,update,exhaust,reset};
}

export const mineralColors:Record<string,Color3>={
  Pelagic:Color3.FromHexString('#628596'), Cinder:Color3.FromHexString('#ae6040'),
  Aurora:Color3.FromHexString('#be9476'), Frost:Color3.FromHexString('#abccd7'),
  Vesper:Color3.FromHexString('#9c809d')
};
