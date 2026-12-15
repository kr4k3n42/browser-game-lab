import { Constants, Mesh, MeshBuilder, RawTexture, Scene, ShaderMaterial, TransformNode, Vector2, Vector3, VertexData } from '@babylonjs/core';
import type { Region } from './passage.ts';
import { noiseGLSL } from './surface.ts';

const backdrop = `
precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
varying vec3 ray;
void main(){
  ray = position;
  gl_Position = viewProjection * vec4(position, 0.);
  gl_Position.z = gl_Position.w * .999999;
}`;

const space = `
precision highp float;
varying vec3 ray;
uniform vec3 sun;
uniform float district,epoch;
${noiseGLSL}
void main(){
  vec3 d = normalize(ray);
  if(district>2.5){
    // The shared space is a vaulted volume of long refracted star trails.
    vec3 s=d.xzy;
    float a=atan(s.y,s.x);
    vec3 t=field(s*.49+vec3(0.,0.,epoch*.002));
    float h=s.z+.15*t.g+.09*sin(3.*a);
    float radial=sqrt(max(0.,1.-s.z*s.z));
    float lane=sin(14.*a+.82*t.r+2.*s.z);
    float tracer=pow(max(0.,1.-abs(lane)),34.)*radial*radial;
    float vault=.3+.7*pow(abs(cos(a*7.+.45*t.b)),4.);
    float g=exp(-abs(h)*5.);
    vec3 dust=field(s*1.46+vec3(0.,0.,t.b));
    vec3 color=vec3(.009,.012,.037);
    color+=mix(vec3(.22,.093,.39),vec3(.045,.34,.42),smoothstep(-.65,.76,s.x+s.z+t.r))*
      (.16+.32*g+.43*vault*radial+.22*tracer)*(.92+1.12*t.b+.57*dust.g);
    for(int i=0;i<6;i++){
      float k=float(i);
      float f=abs(h)-(.35+k*.132+.05*t.b);
      color+=vec3(.098,.136,.21)*(.24+.76*vault)*exp(-abs(f)*(i==0?55.:280.));
    }
    color+=vec3(.135,.24,.34)*(tracer*.38+.22*g);
    color+=vec3(.28,.34,.48)*pow(abs(s.z),19.);
    gl_FragColor=vec4(color,1.);
    return;
  }
  vec3 solar=d;
  if(district>.5)d=district<1.5?d.yzx*vec3(-1.,1.,1.):d.zxy*vec3(1.,-1.,1.);
  vec3 f = field(d * .68);
  vec3 p = d + f * .11;
  vec3 n = field(p * 1.7);
  vec3 detail = field(p * 5. + n * .07);
  float altitude = dot(d, normalize(vec3(-.39, 1., -.12))) + .09*f.r + .055*n.g;
  float bed = exp(-abs(altitude) * 5.);
  float spine = exp(-abs(altitude + .032*detail.g) * 21.);
  float dust = smoothstep(-.34, .42, .55*f.g + n.b + .55*detail.r);
  float folds = smoothstep(-.4, .38, f.r + n.r*.8 + detail.g*.45);
  vec3 cloud = mix(vec3(.046,.137,.205), vec3(.27,.163,.145), smoothstep(-.24,.53,f.b + d.x*.32));
  vec3 sky = vec3(.006,.013,.032) + vec3(.009,.019,.031)*(f.r+.52);
  sky += cloud*(bed*(.13+.65*folds) + spine*(.22+.68*folds))*(1.-.86*dust);
  sky += vec3(.08,.18,.24) * pow(max(0., .5+n.g+detail.b*.52), 3.) * bed * .38;
  if(district>.5){
    float veil=.5+.5*sin(d.x*9.+d.y*3.+f.b*3.);
    float cloudlight=.014+.035*veil+length(sky)*1.68;
    sky=district<1.5?vec3(.16,.61,.84)*cloudlight+vec3(.034,.008,.075)*veil:
      vec3(1.,.295,.114)*cloudlight+vec3(.055,.004,.014)*veil;
  }
  float r = length(solar-sun);
  sky += vec3(1.,.69,.4) * (.31*exp(-9.*r) + .68*exp(-44.*r) + .72*exp(-135.*r));
  sky += vec3(1.,.99,.88)*(1. - smoothstep(.0065,.008,r));
  gl_FragColor = vec4(sky,1.);
}`;

const starVertex = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform vec2 pixelSize;
varying vec2 point;
varying vec3 tint;
void main(){
  point = uv;
  tint = color.rgb;
  vec4 c = viewProjection * vec4(position,0.);
  c.xy += uv * pixelSize * color.a * c.w;
  gl_Position = vec4(c.xy, c.w * .999998, c.w);
}`;
const starFragment = `
precision highp float;
varying vec2 point;
varying vec3 tint;
void main(){
  float r = length(point);
  float core = exp(-r*r*29.);
  float haze = exp(-r*4.) * .42;
  vec2 p = abs(point);
  float spike = exp(-min(p.x,p.y)*42.) * max(0.,1.-r) * .24;
  gl_FragColor = vec4(tint * (core + haze + spike) * (1. - smoothstep(.73,1.,r)), 1.);
}`;

export function createSky(scene: Scene, sun: Vector3, atlas: RawTexture, compact: boolean) {
  const shell = new TransformNode('celestial sphere',scene);
  const sky = MeshBuilder.CreateSphere('interstellar dust',{diameter:4,segments:28},scene);
  sky.parent = shell;
  const nebula = new ShaderMaterial('sky',scene,{vertexSource:backdrop,fragmentSource:space},{
    attributes:['position'], uniforms:['viewProjection','sun','district','epoch'],samplers:['atlas']
  });
  nebula.backFaceCulling = false;
  nebula.setVector3('sun',sun).setTexture('atlas',atlas);
  sky.material = nebula;
  sky.isPickable = false;

  // Project every star at infinity, with a fixed size in pixels regardless of FOV.
  // One mesh for the whole sky keeps the scene traversal cost independent of density.
  const positions:number[]=[], indices:number[]=[], uvs:number[]=[], colors:number[]=[];
  let seed = 73;
  function rand(){ seed = (seed*16807)%2147483647; return seed/2147483647; }
  function star(x:number,y:number,z:number, size:number, brightness:number){
    const v = positions.length/3;
    const c = rand(), tint = c<.18?[1,.77,.52]:c<.58?[.58,.79,1]:[.9,.94,1];
    for(let j=0;j<4;j++){
      positions.push(x,y,z);
      colors.push(tint[0]*brightness,tint[1]*brightness,tint[2]*brightness,size);
    }
    uvs.push(-1,-1,1,-1,1,1,-1,1);
    indices.push(v,v+1,v+2,v,v+2,v+3);
  }
  for(let i=0;i<(compact?4600:10200);i++){
    const y=rand()*2-1, angle=rand()*Math.PI*2, r=Math.sqrt(1-y*y);
    const power = rand() ** 9;
    star(r*Math.cos(angle),y,r*Math.sin(angle),2.1 + power**3*5,.18+rand()*.34+power*.63);
  }
  for(let i=0;i<7;i++)star(-.5+i*.065,.32+Math.sin(i*1.3)*.08,1,6.2,.95);
  for(let i=0;i<5;i++)star(.7+Math.sin(i)*.08,-.12+i*.055,1,5,.84);
  const stars=new Mesh('stellar landmarks',scene);
  const data=new VertexData();
  Object.assign(data,{positions,indices,uvs,colors});
  data.applyToMesh(stars);
  stars.parent=shell;
  stars.isPickable=false;
  const lights = new ShaderMaterial('starlight',scene,{vertexSource:starVertex,fragmentSource:starFragment},{
    attributes:['position','color','uv'], uniforms:['viewProjection','pixelSize'],needAlphaBlending:true
  });
  lights.alphaMode=Constants.ALPHA_ADD;
  lights.backFaceCulling=false;
  lights.disableDepthWrite=true;
  stars.material=lights;
  stars.alphaIndex=-10;
  const scale=()=>{
    const engine = scene.getEngine();
    const factor = engine.getRenderHeight()<=200 ? .32 : Math.min(1.5, Math.max(.8, engine.getRenderHeight()/900));
    lights.setVector2('pixelSize',new Vector2(2*factor/engine.getRenderWidth(), 2*factor/engine.getRenderHeight()));
  };
  // Each render target has a different pixel grid.
  stars.onBeforeRenderObservable.add(scale);
  scale();
  scene.getEngine().onResizeObservable.add(scale);
  let epoch=0;
  const district=(region:Region)=>{
    nebula.setFloat('district',{Pelagic:0,Borealis:1,Ember:2,Interstice:3}[region]);
  };
  district('Pelagic');
  nebula.setFloat('epoch',0);
  return Object.assign(shell,{district,advance:(dt:number)=>nebula.setFloat('epoch',epoch+=dt)});
}
