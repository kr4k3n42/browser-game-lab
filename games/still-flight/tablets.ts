import { Color4, Mesh, Scene, ShaderMaterial, TransformNode, VertexData, type BaseTexture } from '@babylonjs/core';
import { Part, graphite, rubber, ceramic, ivory, red, alloy } from './hardware.ts';

// The instrument face uses actual screen geometry. The markings stay sharp
// when the hand comes close to the visor or appears in a deck mirror.
const center=.018, level=.063, half=.052, cut=.008;
const unlit=new Color4(0,0,0,0);
export type EquipmentReading={
  remaining:number;
  capacity:number;
  cooldown:number;
  preview:boolean;
};
export const displayModes=['Rear cameras','Instruments','Charge'] as const;
export type DisplayMode=typeof displayModes[number];
const glass=`
precision highp float;
varying vec2 xy;
uniform sampler2D feed;
uniform float cameraMode,reading,side,power;
uniform float airLevel,leaking;
uniform float remaining,capacity,cooldown,signalTime;
uniform vec4 rimLight;
float line(vec2 p,vec2 a,vec2 b){
  vec2 ab=b-a;
  float d=length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
  return 1.-smoothstep(.016,.042,d);
}
float digit(vec2 p,float value){
  float n=mod(floor(value),10.);
  float d=0.;
  if(n!=1.&&n!=4.)d=max(d,line(p,vec2(-.09,.20),vec2(.09,.20)));
  if(n!=1.&&n!=2.&&n!=3.&&n!=7.)d=max(d,line(p,vec2(-.1,.19),vec2(-.1,.02)));
  if(n!=5.&&n!=6.)d=max(d,line(p,vec2(.1,.19),vec2(.1,.02)));
  if(n!=0.&&n!=1.&&n!=7.)d=max(d,line(p,vec2(-.09,0.),vec2(.09,0.)));
  if(n==0.||n==2.||n==6.||n==8.)d=max(d,line(p,vec2(-.1,-.19),vec2(-.1,-.02)));
  if(n!=2.)d=max(d,line(p,vec2(.1,-.19),vec2(.1,-.02)));
  if(n!=1.&&n!=4.&&n!=7.)d=max(d,line(p,vec2(-.09,-.20),vec2(.09,-.20)));
  return d;
}
vec3 instrument(vec2 p,vec2 q,float edge){
  vec3 aqua=vec3(.51,.93,.95);
  vec3 col=vec3(.008,.028,.057);
  // Recessed glass with a fine inner border and four framing marks.
  float border=1.-smoothstep(.008,.027,abs(edge-.936));
  col+=aqua*border*.32;
  if(side<0. && leaking>.5){
    vec3 amber=leaking>1.5?aqua:vec3(1.,.64,.25);
    vec2 d=abs(p-vec2(0.,-.34))-vec2(.72,.11);
    float frame=1.-smoothstep(.012,.04,abs(max(d.x,d.y)));
    float fill=(1.-smoothstep(-.05,-.025,max(d.x,d.y)))*step(p.x,1.44*airLevel-.72);
    col+=amber*max(frame,fill);
    if(leaking>1.5){
      col+=aqua*line(p,vec2(0.,.61),vec2(0.,.17));
      col+=aqua*line(vec2(abs(p.x),p.y),vec2(.16,.33),vec2(0.,.17));
    }else if(leaking>.9){
      col+=amber*line(p,vec2(-.38,.32),vec2(-.09,.32));
      col+=amber*line(p,vec2(-.09,.32),vec2(.01,.15));
      col+=amber*line(p,vec2(.07,.46),vec2(.14,.30));
      col+=amber*line(p,vec2(.14,.30),vec2(.39,.30));
    }else{
      col+=amber*line(p,vec2(-.39,.32),vec2(.39,.32));
    }
  }else if(capacity>0.){
    // The segmented reserve and cooldown line use the equipped tool's own scale.
    float unit=clamp((p.x+.77)/1.54,0.,.99999);
    float cell=unit*capacity;
    float gap=min(.11,.014*capacity);
    float slot=smoothstep(0.,gap,min(fract(cell),1.-fract(cell)));
    vec2 rect=abs(p-vec2(0.,-.08))-vec2(.79,.225);
    float d=max(rect.x,rect.y);
    float outline=1.-smoothstep(.012,.039,abs(d));
    float inside=1.-smoothstep(-.063,-.042,d);
    vec3 blue=vec3(.12,.65,1.);
    vec3 gold=vec3(1.,.79,.18);
    vec3 ink=remaining<=1.?gold:blue;
    float blink=remaining==1.?mix(.22,1.,smoothstep(-.24,.24,cos(signalTime*9.42))):1.;
    float pulse=.65+.35*cos(signalTime*2.62);
    float charge=remaining==0.?pulse:slot*mix(.10,1.,1.-step(remaining,cell));
    col+=ink*blink*(outline*.76+inside*charge);
    // A bolt over the bar, and a shrinking hot line beneath it.
    vec2 b=p-vec2(0.,.47);
    float bolt=max(line(b,vec2(.08,.19),vec2(-.1,-.01)),line(b,vec2(-.1,-.01),vec2(.1,.01)));
    bolt=max(bolt,line(b,vec2(.1,.01),vec2(-.08,-.19)));
    col+=ink*bolt;
    if(cooldown>0.){
      float rail=line(p,vec2(-.72,-.55),vec2(.72,-.55));
      col+=vec3(1.,.49,.19)*rail*mix(.18,1.,step(p.x,1.44*cooldown-.72));
    }
  }else if(cameraMode>.5){
    // A horizontal flip puts a target to the pilot's left on screen left.
    vec2 uv=vec2(.5)+p*vec2(-.49,.49);
    vec3 view=texture2D(feed,uv).rgb;
    col+=pow(max(view,vec3(0.)),vec3(.74))*1.21*(1.-smoothstep(.85,.985,edge));
    float frame=max(line(q,vec2(.51,.64),vec2(.65,.64)),line(q,vec2(.65,.64),vec2(.65,.49)));
    col+=aqua*frame*.85;
    col+=vec3(.98,.23,.13)*(1.-smoothstep(.046,.078,length(p-vec2(side*.78,.78))));
    col+=aqua*.82*line(p,vec2(-.19,-.78),vec2(.19,-.78));
  }else{
    bool decimal=reading<99.95;
    float v=min(999.,floor(reading*(decimal?10.:1.)+.5));
    vec2 text=p/1.25+vec2(v<100. ? .163 : 0.,0.);
    float lcd=digit(text-vec2(.354,0.),v);
    lcd=max(lcd,digit(text+vec2(.033,0.),floor(v/10.)));
    if(v>=100.)lcd=max(lcd,digit(text+vec2(.36,0.),floor(v/100.)));
    if(decimal)lcd=max(lcd,1.-smoothstep(.03,.052,length(text-vec2(.154,-.19))));
    // Compact m/s and degrees/s legends.
    vec2 u=(p+vec2(0.,.47))*1.45;
    float units=line(u,vec2(-.08,-.12),vec2(.024,.13));
    units+=line(u,vec2(.212,.102),vec2(.074,.102));
    units+=line(u,vec2(.074,.102),vec2(.074,.001));
    units+=line(u,vec2(.074,0.),vec2(.205,0.));
    units+=line(u,vec2(.205,0.),vec2(.205,-.102));
    units+=line(u,vec2(.205,-.102),vec2(.064,-.102));
    if(side<0.){
      units+=line(u,vec2(-.34,.085),vec2(-.123,.085));
      for(int i=0;i<3;i++){
        vec2 a=vec2(-.34+.108*float(i),.085);
        units+=line(u,a,a-vec2(0.,.19));
      }
    }else units+=1.-smoothstep(.018,.041,abs(length(u-vec2(-.182,.066))-.064));
    col+=aqua*min(units,1.)*.84;
    float fill=clamp(reading/(side<0.?10.:45.),0.,1.);
    float bar=line(p,vec2(-.68,-.737),vec2(.68,-.737));
    bar*=mix(.15,1.,step(p.x,1.36*fill-.68));
    // An axial arrow for speed, a curved arrow for spin.
    vec2 glyphPos=p-vec2(0.,.546);
    float glyph=side<0.?line(vec2(abs(glyphPos.x),glyphPos.y),vec2(0.,.096),vec2(.149,-.051)):
       (1.-smoothstep(.021,.046,abs(length(glyphPos)-.104)))*step(.42,abs(atan(glyphPos.x,glyphPos.y)));
    col+=aqua*(lcd+glyph+.84*bar);
    if(reading>=1000.)col+=vec3(1.,.44,.26)*line(p,vec2(.49,.26),vec2(.49,.43));
  }
  return col;
}
void main(){
  vec2 p=xy;
  vec2 q=abs(p);
  float edge=max(max(q.x,q.y),1.+.707107*(q.x+q.y-${(2-cut/half).toFixed(4)}));
  // The safety light has its own power. Only the glass catches light at rest.
  vec3 col=vec3(.009,.014,.023);
  if(power>0.)col=mix(col,instrument(p,q,edge),power);
  col+=vec3(.065,.104,.136)*smoothstep(.26,1.12,p.y-p.x*.42)*mix(.27,1.,power);
  float rim=smoothstep(.865,.93,edge)*(1.-smoothstep(.97,1.,edge));
  float glow=.38*smoothstep(.58,.94,edge);
  col=mix(col,rimLight.rgb,min(1.,rimLight.a*(rim+glow)));
  gl_FragColor=vec4(col,1.);
}`;

// A single cut profile joins the armor, seal and glass with no open edges.
// Palm-local +Y is out of the glove. +Z runs from wrist to knuckles.
function octagon(size:number,corner:number,y:number){
  const a=size-corner;
  return [-a,y,-size, a,y,-size, size,y,-a, size,y,a,
           a,y,size, -a,y,size, -size,y,a, -size,y,-a];
}

export function insetDisplay(plate:Part,side:number){
  // The outer ceramic shoulder blends down into the existing hand shell.
  // The dark seal protects the glass from a scrape across the knuckles.
  function band(inner:number,low:number,outer:number,high:number,color:string){
    const pos=[...octagon(inner,cut,low),...octagon(outer,cut,high)];
    const indices:number[]=[], normals:number[]=[];
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      indices.push(i,i+8,j+8, i,j+8,j);
      pos[i*3+2]+=center;
      pos[(i+8)*3+2]+=center;
    }
    VertexData.ComputeNormals(pos,indices,normals);
    plate.facets(pos,normals,indices,color);
  }
  band(half,level,.054,.065,rubber);
  band(.054,.065,.057,.065,graphite);
  band(.057,.065,.0585,.066,alloy);
  band(.0585,.066,.061,.066,ivory);
  band(.061,.066,.069,.053,ceramic);
  // Inlaid sensor on the outboard rail and service seam on the opposite side.
  plate.panel([.003,.001,.023],[side*.0555,.065,center+.011],red);
  plate.panel([.002,.001,.032],[-side*.0555,.065,center],rubber);
}

export function createTablet(scene:Scene,palm:TransformNode,side:number){
  const screen=new Mesh('glove display',scene);
  const glassData=new VertexData();
  glassData.positions=octagon(half,cut,0);
  glassData.indices=[];
  for(let j=1;j<7;j++)glassData.indices.push(0,j,j+1);
  glassData.applyToMesh(screen);
  screen.parent=palm;
  screen.position.set(0,level,center);
  const lcd=new ShaderMaterial('glove computer',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec2 xy;
      void main(){xy=position.xz/${half};gl_Position=worldViewProjection*vec4(position,1.);}`,
    fragmentSource:glass
  },{attributes:['position'],uniforms:['worldViewProjection','cameraMode','reading','side','power','rimLight',
    'remaining','capacity','cooldown','signalTime','airLevel','leaking'],samplers:['feed']});
  screen.material=lcd;
  lcd.setFloat('side',side).setFloat('reading',0).setFloat('cameraMode',0);
  lcd.setFloat('power',0).setColor4('rimLight',unlit);
  function display(source:BaseTexture|null,value:number,power:number,rimLight=unlit,equipment?:EquipmentReading,seconds=0){
    lcd.setFloat('power',power).setColor4('rimLight',rimLight);
    lcd.setFloat('remaining',equipment?.remaining??0).setFloat('capacity',equipment?.capacity??0);
    lcd.setFloat('cooldown',equipment?.cooldown??0).setFloat('signalTime',seconds);
    lcd.setFloat('reading',value).setFloat('cameraMode',source?1:0);
    if(source)lcd.setTexture('feed',source);
  }
  return {screen,display,side};
}
