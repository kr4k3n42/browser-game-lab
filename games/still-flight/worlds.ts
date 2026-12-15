import { Color3, Constants, Mesh, MeshBuilder, RawTexture, Scene, ShaderMaterial, Vector3 } from '@babylonjs/core';
import { noiseGLSL } from './surface.ts';

const vertex = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection, world;
varying vec3 local, worldPoint, axis;
void main(){
  local = position;
  worldPoint = (world * vec4(position,1.)).xyz;
  axis = mat3(world) * vec3(0.,1.,0.);
  gl_Position = worldViewProjection * vec4(position,1.);
}`;

const common = `
precision highp float;
uniform vec3 sun, cameraPosition, center, deep, middle, bright, air;
uniform float radius;
varying vec3 local, worldPoint, axis;
${noiseGLSL}
float sat(float x){return clamp(x,0.,1.);}
float rings(float r) {
  float thin = texture2D(atlas,vec2(r*1.3,.43)).g;
  float stria = .51 + .18*sin(119.*r) + .055*sin(231.*r);
  float broad = smoothstep(1.21,1.55,r)*(1.-smoothstep(1.78,2.04,r));
  float gap = smoothstep(.01,.033,abs(r-1.755))*smoothstep(.001,.019,abs(r-1.527));
  return sat(.08+thin*.47+stria*broad) * gap * smoothstep(1.21,1.38,r)*(1.-smoothstep(1.94,2.05,r));
}
`;

const surface = common + `
void main(){
  vec3 n = normalize(worldPoint-center), v = normalize(cameraPosition-worldPoint);
  float light = dot(n,sun), facing = sat(dot(n,v));
  vec3 p = normalize(local);
  vec3 warp = field(p*.52);
  vec3 q = p + .087*warp;
  vec3 f = field(q*1.16);
  vec3 fine = field(q*5. + .12*f);
  #ifdef DETAIL
    fine += .43*field(q*18.+fine*.2) + .17*field(q*59.);
  #endif
  vec3 color;
  #ifdef OCEAN
    float land = .73*warp.r + .48*f.b + .2*fine.r;
    float ice = smoothstep(.82,.91,abs(p.y)+.09*fine.g+.09*f.r);
    vec3 sea = mix(deep, middle, smoothstep(-.02,.14,land));
    vec3 coast = mix(vec3(.16,.28,.24),vec3(.48,.46,.32),sat(.56+warp.g+fine.g));
    color = mix(sea,coast,smoothstep(.129,.15,land));
    color = mix(color,bright,ice);
    // Wind shears a separate cloud field into ribbons over the ocean.
    vec3 wind = p + .23*warp.bgr + .065*f.grb;
    wind.xz += vec2(.13,-.09)*sin(7.*p.y+warp.y);
    float cloud = field(wind*.91).g+.36*field(wind*3.8).b+.15*fine.b;
    float veil = smoothstep(.056,.32,cloud);
    color = mix(color,bright,veil*.85);
  #endif
  #ifdef BANDS
    float swirl = f.g*.018 + warp.g*.045 + .008*fine.r;
    vec2 eye = vec2(p.x+.26,p.y+.19)*vec2(1.,2.3);
    float storm = (1.-smoothstep(.02,.25,length(eye)))*smoothstep(.2,.6,-p.z);
    float latitude = p.y + swirl + eye.x*storm*.68;
    float strata = .42*sin(latitude*39.)+.21*sin(latitude*94.)+.095*sin(latitude*296.);
    float t = sat(.47 + .46*strata + .4*warp.r + .18*fine.r + .17*sin(latitude*17.));
    color = mix(mix(deep,middle,smoothstep(.04,.55,t)),bright,smoothstep(.51,.96,t));
    color = mix(color,vec3(.75,.37,.23),storm*(.73+.22*sin(length(eye)*128.)));
  #endif
  #ifdef ICE
    float cracks = 1.-smoothstep(0.,.017,abs(f.r+.12*fine.r+.47*warp.g));
    color = mix(deep,middle,sat(.76+f.g+warp.r-.45*cracks));
    color = mix(color,bright,smoothstep(.16,.76,abs(p.y)+fine.r*.38+f.r*.36));
  #endif
  #ifdef CRATER
    color = mix(deep,middle,sat(.57+warp.r+f.r+.58*fine.g));
    float relief = 0.;
    for(int j=0;j<9;j++){
      float i = float(j)*7.43;
      vec3 dir = normalize(vec3(sin(i+.43),sin(i*1.74+.1),cos(i)));
      float r = length(p-dir)/(.12+.084*cos(i*1.57)) + .064*fine.g;
      relief += .41*exp(-85.*(r-1.)*(r-1.))-.36*(1.-smoothstep(.58,1.,r));
    }
    color = mix(color,bright,sat(.17+f.g+fine.b*.45))*(1.+relief);
  #endif
  float sunlight = pow(sat((light+.075)/1.075),.63);
  #ifdef RINGED
    float planeDistance = -dot(n,axis)/max(.001,dot(axis,sun));
    if(planeDistance>0.) sunlight *= 1.-.62*rings(length(n+sun*planeDistance));
  #endif
  float rim = pow(1.-facing, 3.);
  float dusk = smoothstep(-.36,.55,light);
  vec3 shade = vec3(.009,.015,.036) + color * (vec3(.052,.076,.123) + vec3(1.09,1.035,.98)*sunlight);
  shade += air*(.04+.96*dusk)*(.44*rim+.22*pow(1.-facing,12.)+.065);
  shade = min(shade,vec3(.78))+.22*(1.-exp(-max(shade-.78,vec3(0.))*4.5));
  gl_FragColor = vec4(shade,1.);
}`;

const atmosphere = common + `
void main(){
  vec3 n=normalize(worldPoint-center), ray=normalize(worldPoint-cameraPosition);
  float b = length(cross(center-cameraPosition,ray))/radius;
  float falloff = exp(-max(0.,b-1.)*51.) * (1.-smoothstep(1.03,1.076,b));
  float light = smoothstep(-.4,.65,dot(n,sun));
  gl_FragColor=vec4(air,falloff*(.032+.53*light));
}`;

const dust = common + `
void main(){
  vec3 p = (worldPoint-center)/radius;
  float r = length(p);
  float lit = smoothstep(.94,1.04,length(p + sun * max(0.,-dot(p,sun))));
  float density = rings(r);
  vec3 color = mix(middle,bright,sat(.35+.47*sin(r*33.)+.12*sin(r*174.)));
  gl_FragColor=vec4(color*(.14+.74*lit),density*.93);
}`;

export function paintWorld(mesh:Mesh, scene:Scene, atlas:RawTexture, sun:Vector3,
    spec:{name:string;radius:number;style:string;colors:string[];ring:boolean},compact:boolean) {
  const {name,radius,style,colors}=spec;
  function material(label:string,fragmentSource:string,blend=false){
    const m=new ShaderMaterial(name+' '+label,scene,{vertexSource:vertex,fragmentSource},{
      attributes:['position'],samplers:['atlas'],needAlphaBlending:blend,
      uniforms:['worldViewProjection','world','center','cameraPosition','radius','sun','deep','middle','bright','air'],
      defines:['#define '+style.toUpperCase(),...(spec.ring?['#define RINGED']:[]),...(compact?[]:['#define DETAIL'])]
    });
    m.setVector3('sun',sun).setVector3('center',mesh.position).setFloat('radius',radius).setTexture('atlas',atlas);
    m.setColor3('air',Color3.FromHexString(style==='ocean'?'#48bcff':style==='crater'?'#e56838':style==='ice'?'#6fceff':'#eda973'));
    ['deep','middle','bright'].forEach((key,i)=>m.setColor3(key,Color3.FromHexString(colors[i])));
    return m;
  }
  mesh.material=material('surface',surface);
  const halo=MeshBuilder.CreateSphere(name+' atmosphere',{diameter:radius*2.16,segments:compact?28:48},scene);
  // Draw distant translucent layers before the local horizon. The shell
  // and belts must disappear behind its opaque shadow just like the planet.
  halo.alphaIndex=0;
  halo.parent=mesh;
  halo.isPickable=false;
  const glow=material('scattering',atmosphere,true);
  glow.alphaMode=Constants.ALPHA_ADD;
  // Only the back of the shell is visible beyond the solid limb.
  glow.backFaceCulling=true;
  glow.cullBackFaces=false;
  glow.disableDepthWrite=true;
  halo.material=glow;
  if(!spec.ring)return [];
  const ring=MeshBuilder.CreateRibbon(name+' dust belts',{
    pathArray:[1.2,2.06].map(r=>Array.from({length:193},(_,i)=>
      new Vector3(Math.cos(i*Math.PI/96)*radius*r,0,Math.sin(i*Math.PI/96)*radius*r)))
  },scene);
  const belt=material('belt',dust,true);
  belt.backFaceCulling=false;
  ring.alphaIndex=0;
  ring.material=belt;
  ring.parent=mesh;
  ring.isPickable=false;
  return [ring];
}
