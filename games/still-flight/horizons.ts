import { MeshBuilder, ShaderMaterial, Vector3, type Scene, type RawTexture } from '@babylonjs/core';
import { entrance, localEntrance, routes, exits, type Region, type Gate } from './passage.ts';

// Draw on the far wall of a bounded sphere. Rays use the current camera,
// so the disk can turn edge-on, even in the mirror and rear displays.
const vertex=`
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection,world;
uniform vec3 cameraPosition;
varying vec3 ray;
void main(){
  ray=(world*vec4(position,1.)).xyz-cameraPosition;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;

const fragment=`
precision highp float;
varying vec3 ray;
uniform vec3 cameraPosition,center,pole,tint;
uniform sampler2D atlas;
uniform float radius,clock,white;

float profile(float x,float k){return exp(-abs(x)*k);}
// Narrow luminous streams. Differential rotation makes the inner
// threads travel faster than the outer, cooler gas.
float streams(float r,float a){
  float phase=a-clock*.56/(.29+r*r);
  vec2 t=vec2(sin(phase)*.26,r*.67+cos(phase)*.065);
  vec3 f=texture2D(atlas,t).rgb-.5;
  float w=texture2D(atlas,t*vec2(1.7,3.)).r-.5;
  float s=(sin(r*134.+w*2.+f.r*5.)*.14+sin(r*243.+f.g*4.)*.11)*(1.-smoothstep(.009,.036,fwidth(r)));
  return max(.06,1.+s+f.g*.95+f.r*1.1+w*.91);
}
void main(){
  vec3 to=center-cameraPosition;
  float d=max(length(to),.001);
  vec3 view=to/d,rd=normalize(ray);
  float forward=dot(rd,view);
  float inc=dot(view,pole);
  vec3 x=normalize(cross(pole,view)+vec3(.00001,0.,0.));
  vec3 y=cross(view,x);
  vec2 q=vec2(dot(rd,x),dot(rd,y))*d/radius;
  if(white>.5)q.y=-q.y;
  if(inc>0.)q.y=-q.y;
  float r=length(q);
  if(forward<0.||r>3.62)discard;
  float mu=abs(inc);
  float angle=atan(q.y,q.x+.000001);
  float b=.15+.85*mu;
  // Direct light from the near side and two progressively compressed
  // images of the far side wrapping over and under the central shadow.
  float warp=.067/(.63+q.x*q.x);
  float y0=q.y-warp*(1.-b);
  float disk=length(vec2(q.x,y0/b));
  float diskA=atan(y0/b,q.x+.000001);
  float band=smoothstep(1.14,1.42,disk)*(1.-smoothstep(1.61,3.42,disk));
  float nearSide=1.-smoothstep(-.03,.16,y0);
  float layer=band*mix(smoothstep(1.04,1.75,r),1.,nearSide);
  float brightness=layer*streams(disk,diskA)*pow(1.35/max(1.35,disk),2.6);
  float blur=profile(y0,5./sqrt(b))*(1.-smoothstep(1.7,3.61,abs(q.x)));
  float arch=length(vec2(q.x,q.y+.145*(1.-mu)));
  float farR=(arch-1.29)*2.74+1.2;
  float top=smoothstep(-.15,.34,q.y)*(1.-mu);
  float curved=top*streams(max(.1,farR),angle)*smoothstep(1.25,1.36,arch)*profile(arch-1.37,5.9);
  float rim=r-1.;
  float lower=(1.-smoothstep(-.46,.08,q.y))*(1.-mu);
  curved+=.40*lower*profile(r-1.115,22.)*streams(r*4.,-angle);
  float edge=profile(rim-.013,63.);
  float corona=profile(rim,6.7);
  float light=brightness*1.04+blur*.19+curved*1.12;
  float doppler=1.-.37*clamp(q.x,-1.,1.)*(1.-mu);
  light*=doppler;
  vec3 heat=mix(vec3(1.,.34,.084),vec3(1.,.76,.47),smoothstep(.07,.98,light));
  heat=mix(heat,tint,white);
  vec3 c=heat*(light+.31*corona)+vec3(1.,.942,.81)*(edge*1.35+light*light*.32);
  c+=tint*(.105*profile(rim,1.49)+.33*profile(rim-.07,23.));
  // The front stream passes between the observer and the shadow.
  float inky=1.-smoothstep(.976,1.004,r);
  float foreground=layer*nearSide*smoothstep(1.17,1.43,disk)*mix(.78,.56,white);
  vec3 dark=vec3(.0008,.0009,.002)+.032*tint*profile(rim,18.);
  vec3 ivory=vec3(.99,1.,1.)+tint*.13;
  vec3 core=mix(dark,ivory,white);
  if(white>.5)c+=tint*(.28*profile(rim,2.)+.16*profile(q.y,.9)*profile(r,1.));
  c=mix(c,core,inky*(1.-foreground));
  c=vec3(1.)-exp(-c*1.32);
  if(white>.5){
    // Invert the shadow into a white-hot center with a cool caustic rim.
    vec3 heart=mix(vec3(1.),mix(tint,vec3(1.),.57),pow(min(1.,r),4.));
    c=mix(c,heart*(1.-.29*foreground)+.075*edge,inky);
    c+=tint*.34*corona*(1.-inky);
  }
  c+=vec3(.07)*edge;
  float alpha=max(inky,max(layer*.91,clamp(max(c.r,max(c.g,c.b))*1.4,0.,1.)));
  float falloff=1.-smoothstep(3.15,3.6,r);
  gl_FragColor=vec4(c/max(alpha,.001),alpha*falloff);
}`;

const colors=[new Vector3(1,.57,.22),new Vector3(.43,.8,1),new Vector3(.65,.48,1),new Vector3(1,.52,.27)];
export function createHorizons(scene:Scene,atlas:RawTexture){
  function horizon(gate:Gate,i:number){
    const mesh=MeshBuilder.CreateSphere('horizon · '+gate.destination,{diameter:gate.radius*7.4,segments:28},scene);
    mesh.position.copyFrom(gate.center);
    mesh.isPickable=false;
    const m=new ShaderMaterial('accretion · '+gate.destination,scene,{vertexSource:vertex,fragmentSource:fragment},{
      attributes:['position'],uniforms:['worldViewProjection','world','center','pole','clock','radius','tint','white','cameraPosition'],
      samplers:['atlas'],needAlphaBlending:true
    });
    m.setTexture('atlas',atlas).setVector3('center',gate.center).setVector3('tint',colors[i])
      .setFloat('radius',gate.radius).setFloat('clock',0).setFloat('white',Number(gate.white))
      .setVector3('pole',new Vector3([-.14,.24,-.08,-.29][i],1,-.095).normalize());
    m.cullBackFaces=false;
    m.disableDepthWrite=true;
    mesh.material=m;
    mesh.alphaIndex=4;
    return {mesh,m,gate};
  }
  const surfaces=[entrance,...exits].map(horizon);
  surfaces.push(horizon(localEntrance,0));
  function show(region:Region){
    const gates=routes(region);
    for(const {mesh,gate} of surfaces)mesh.setEnabled(gates.includes(gate));
  }
  show('Pelagic');
  let clock=0;
  function advance(dt:number){
    clock+=dt;
    for(const {mesh,m} of surfaces)if(mesh.isEnabled())m.setFloat('clock',clock);
  }
  return {show,advance,surfaces};
}
