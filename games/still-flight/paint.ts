import { ShaderMaterial, type Scene, type RawTexture, type Vector3 } from '@babylonjs/core';

const vertex=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,worldViewProjection;
uniform vec3 cameraPosition;
varying vec3 local,n,eye,deckEye;
varying vec4 paint;
void main(){
  mat3 w=mat3(world);
  n=normal.x*cross(w[1],w[2])+normal.y*cross(w[2],w[0])+normal.z*cross(w[0],w[1]);
  local=position;
  eye=cameraPosition-(world*vec4(position,1.)).xyz;
  deckEye=eye*mat3(normalize(w[0]),normalize(w[1]),normalize(w[2]));
  paint=color;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;

const palette=`
precision highp float;
varying vec3 local,n,eye,deckEye;
varying vec4 paint;
uniform sampler2D atlas;
uniform vec3 sun;
uniform float scale,sweep,mirror;
float cut(float x, float edge){
  float band=.007+fwidth(x)*.62;
  return smoothstep(edge-band,edge+band,x);
}
void main(){
  vec3 N=normalize(n), V=normalize(eye);
  vec2 st=(local.xy+vec2(.84,.53)*local.z)*scale;
  vec4 grain=texture2D(atlas,st*1.05);
  vec2 brush=vec2(st.x,st.y+.27*st.x);
  vec4 streak=texture2D(atlas,brush*vec2(3.,18.));
  float tooth=grain.r-.5;
  float key=dot(N,sun)+.057*tooth;
  float f=clamp(dot(N,V),0.,1.);
  float lip=cut(1.-f,.72);
  float glint=dot(N,normalize(sun+V))+.036*tooth;
  vec3 base=paint.rgb;
  #ifdef GLASS
    vec3 R=reflect(-V,N);
    float curve=dot(R,normalize(vec3(-1.09,-.62,1.)));
    float h=R.y-.24*R.x+.025*tooth;
    vec3 c=mix(vec3(.16,.053,.022),vec3(.45,.172,.036),cut(h,-.41));
    c=mix(c,vec3(.89,.425,.055),cut(h,.02));
    c=mix(c,vec3(1.,.732,.21),cut(h,.43));
    c=mix(c,vec3(.78,.35,.043),cut(curve,.776));
    c+=vec3(.97,.65,.24)*(1.-cut(abs(curve-.776),.019));
    // The station's reflection wraps around the convex faceplate.
    float ring=length(R-normalize(vec3(-.49,.25,-.94)));
    c*=1.-.58*(1.-cut(abs(ring-.306),.023));
    c+=vec3(1.,.71,.29)*(1.-cut(abs(ring-.277),.009));
    vec3 offset=R-sun;
    float d=length(offset);
    float star=exp(-min(abs(offset.x+.23*offset.y),abs(offset.y-.23*offset.x))*99.)*exp(-d*3.);
    c+=(cut(.18-d+tooth*.041,.0)*.85+2.8*star+.66*exp(-d*4.))*vec3(1.,.92,.69);
    c+=vec3(.95,.47,.15)*smoothstep(.48,.61,1.-f)*.55;
    float slash=R.y+.24*R.x-.42;
    c+=vec3(1.,.88,.55)*cut(R.x,-.51)*(1.-cut(R.x,-.16))*(1.-cut(abs(slash+.011*tooth),.025));
    gl_FragColor=vec4(c*(.98+.13*tooth),1.);
  #else
    float alloy=step(.9,paint.a);
    vec3 bounce=normalize(vec3(-.83,-.73,.11));
    float blue=max(0.,dot(N,bounce));
    float wear=cut(grain.b+.23*streak.r,.89)*cut(streak.b,.55);
    float scrape=cut(streak.g,.73)*cut(grain.r,.62);
    float stripe=sin(brush.y*760.)*sin(brush.x*900.);
    float exposed=step(.29,paint.a);
    #ifdef HUMAN
      base=mix(base,vec3(.21,.18,.18),wear*.55*exposed);
      base=mix(base,vec3(.88,.84,.74),scrape*.53*exposed);
      base*=1.+.078*tooth+.055*(grain.a-.5)+stripe*.084*alloy;
    #endif
    vec3 deep=base*vec3(.275,.312,.406)+vec3(.006,.011,.024);
    vec3 cool=base*vec3(.55,.63,.724)+vec3(.012,.023,.04);
    vec3 c=mix(deep,cool,cut(key+.27*blue,-.31));
    c=mix(c,base*vec3(.88,.825,.76),cut(key,.061));
    c=mix(c,base*vec3(1.12,1.055,.973),cut(key,.53));
    c+=vec3(.03,.18,.259)*blue*(.24+.49*cut(blue,.77));
    c+=vec3(1.,.77,.54)*(.16+.28*alloy)*cut(glint,.957);
    float rim=lip*cut(key,.02);
    c+=vec3(1.,.736,.448)*rim*(.26+.56*cut(key,.37));
    c+=vec3(.27,.76,1.)*lip*cut(blue,.31)*.36;
    #ifdef HUMAN
      float redMark=step(.27,paint.r-paint.g);
      c+=redMark*vec3(.29,.05,.01)*(1.-cut(key,.08));
    #else
      c=mix(c,vec3(.05,.072,.126)+.34*base,lip*.74);
      c+=vec3(.04,.072,.11)*cut(key,-.7);
    #endif
    c=mix(vec3(.022,.033,.066),c,cut(f,.038));
    if(mirror>.5 && local.y>-.008 && abs(local.x)<2.29 && abs(local.z)<1.81){
      vec3 pos=local*vec3(3.31,1.,5.294);
      vec3 r=reflect(-normalize(deckEye),vec3(0.,1.,0.));
      vec2 hit=pos.xy-r.xy*pos.z/(abs(r.z)<.001 ? .001 : r.z);
      float arc=abs(length(hit-vec2(0.,9.2))-8.3);
      float amount=(1.-cut(arc,.32))*step(.0,-pos.z*r.z);
      c=vec3(.024,.045,.088)+vec3(.18,.74,.87)*(.69*amount+.18*exp(-arc*2.));
      c+=vec3(.05,.09,.135)*exp(-abs(local.z-.37*local.x-.75)*4.);
      float trim=max(abs(local.x)/2.29,abs(local.z)/1.81);
      c+=vec3(.27,.82,.98)*cut(trim,.985);
    }
    c+=vec3(.21,.74,1.)*sweep*(.19+lip+.58*cut(N.y,.3));
    gl_FragColor=vec4(mix(c,base,step(1.5,paint.a)),1.);
  #endif
}`;

export function coating(scene:Scene,atlas:RawTexture,sun:Vector3,kind:'suit'|'wreck'|'ring'|'visor'|'rock'){
  const material=new ShaderMaterial('ink • '+kind,scene,{vertexSource:vertex,fragmentSource:palette},{
    attributes:['position','normal','color'],samplers:['atlas'],
    uniforms:['world','worldViewProjection','cameraPosition','sun','scale','sweep','mirror'],
    defines:kind==='visor'?['#define GLASS']:kind==='ring'||kind==='rock'?[]:['#define HUMAN']
  });
  return material.setTexture('atlas',atlas).setVector3('sun',sun).setFloat('mirror',0).setFloat('sweep',0).setFloat('scale',kind==='wreck' ? .69 : 4.2);
}
