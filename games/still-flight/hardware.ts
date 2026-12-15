import { rimRadius, rimTube, deckHeight, deckTop, deckWidth, deckLength, pitch } from './collision.ts';
import { Color3, Mesh, MeshBuilder, RawTexture, Scene, ShaderMaterial, TransformNode, Vector3, VertexData } from '@babylonjs/core';

const vertex=`
precision highp float;
attribute vec3 position, normal;
attribute vec4 color;
uniform mat4 worldViewProjection,world;
varying vec4 paint;
varying vec3 p,n,v;
uniform vec3 cameraPosition;
void main(){
  p = position;
  v = cameraPosition-(world*vec4(position,1.)).xyz;
  // Inverse transpose for the animated sleeves and tapered shells.
  mat3 w=mat3(world);
  n = normal.x*cross(w[1],w[2])+normal.y*cross(w[2],w[0])+normal.z*cross(w[0],w[1]);
  paint = color;
  gl_Position = worldViewProjection*vec4(position,1.);
}`;

const fragment=`
precision highp float;
varying vec4 paint;
varying vec3 p,n,v;
uniform sampler2D atlas;
uniform vec3 sun;
void main(){
  vec3 N=normalize(n), V=normalize(v);
  float facing=clamp(dot(N,V),0.,1.);
  float incidence=dot(N,sun);
  float key=.35*smoothstep(-.115,.015,incidence)+.65*max(0.,incidence);
  float sky=N.y*.5+.5;
  float spec=pow(max(dot(normalize(V+sun),N),0.),26.);
  vec2 st=p.xz+vec2(.63,.86)*p.y;
  vec4 grain=texture2D(atlas,st*4.6);
  vec4 scuff=texture2D(atlas,vec2(st.x*2.5,(st.y+.29*st.x)*16.));
  float wear=smoothstep(.68,.78,grain.b)*smoothstep(.54,.72,scuff.r);
  float chips=smoothstep(.748,.86,grain.r)*smoothstep(.59,.71,scuff.g);
  float weave=sin((st.x+st.y)*1160.)*sin((st.x-st.y)*670.);
  float fiber=step(.9,paint.a);
  vec3 base=paint.rgb*(1.+.067*(grain.a-.5)+.13*(grain.r-.5)+fiber*.14*weave);
  base=mix(base,vec3(.22,.172,.154),.29*wear+.54*chips);
  vec3 fill=mix(vec3(.53,.522,.544),vec3(.71,.73,.798),sky);
  vec3 lit=base*(fill+vec3(.405,.364,.319)*key);
  lit+=vec3(.148,.125,.108)*spec*paint.a;
  lit+=vec3(.12,.149,.185)*smoothstep(.44,.91,1.-facing)*(.18+sky);
  // A fine ink edge like the character plate. Keep bright fixtures independent.
  lit=mix(vec3(.061,.062,.08),lit,smoothstep(.025,.197,facing));
  gl_FragColor=vec4(mix(lit,paint.rgb,step(1.5,paint.a)),1.);
}`;

export function createFinish(scene:Scene,atlas:RawTexture,sun:Vector3){
  const m = new ShaderMaterial('EVA coatings',scene,{vertexSource:vertex,fragmentSource:fragment},{
    attributes:['position','normal','color'],uniforms:['worldViewProjection','world','cameraPosition','sun'],samplers:['atlas']
  });
  return m.setVector3('sun',sun).setTexture('atlas',atlas);
}

// An inverted hull traces the silhouette and overlapping panels without a
// full-screen edge filter. Share geometry with the shell, including its pose.
export function inkSuit(scene:Scene,suit:TransformNode){
  const ink=new ShaderMaterial('panel outlines',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position,normal;
      uniform mat4 worldView,projection;
      void main(){
        vec4 eye=worldView*vec4(position,1.);
        mat3 w=mat3(worldView);
        vec3 n=normalize(normal.x*cross(w[1],w[2])+normal.y*cross(w[2],w[0])+normal.z*cross(w[0],w[1]));
        float stroke=min(.0041,.00265*eye.z/projection[1][1]);
        eye.xyz+=stroke*n;
        eye.z+=stroke*.62;
        gl_Position=projection*eye;
      }`,
    fragmentSource:`
      precision highp float;
      void main(){gl_FragColor=vec4(.098,.087,.098,1.);}`
  },{attributes:['position','normal'],uniforms:['worldView','projection']});
  ink.cullBackFaces=false;
  for(const mesh of suit.getChildMeshes()){
    if(!(mesh instanceof Mesh)||mesh.getTotalVertices()<650)continue;
    const line=new Mesh('ink '+mesh.name,scene);
    mesh.geometry!.applyToMesh(line);
    line.parent=mesh;
    line.material=ink;
    line.isPickable=false;
  }
}

// Rings of frozen glass with a moving luminous filament. State stays
// on the individual mesh so that two adjacent arcs can pulse separately.
export function handholdMaterial(scene:Scene,gripped:boolean){
  const material=new ShaderMaterial('phase glass',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position,normal;
      uniform mat4 worldViewProjection,world;
      uniform vec3 cameraPosition;
      varying vec3 p,n,v;
      void main(){
        p=position;n=mat3(world)*normal;
        v=cameraPosition-(world*vec4(position,1.)).xyz;
        gl_Position=worldViewProjection*vec4(position,1.);
      }`,
    fragmentSource:`
      precision highp float;
      varying vec3 p,n,v;
      uniform float held,joined,pulse,time;
      void main(){
        float a=atan(p.z,p.x);
        float f=abs(dot(normalize(v),normalize(n)));
        float seam=abs(fract(a*1.9098593+.5)-.5);
        float wave=.5+.5*cos(3.*a+time*1.8);
        float ray=pow(wave,20.);
        vec3 tint=mix(vec3(.17,.89,.93),vec3(.61,.38,1.),joined);
        tint=mix(tint,vec3(1.,.56,.096),held);
        vec3 color=tint*(.49+.27*f+.56*ray)+vec3(.26,.35,.36)*pow(f,8.);
        color*=.28+.72*smoothstep(.011,.037,seam);
        color+=pulse*vec3(.92,.95,1.)+ray*vec3(.14,.23,.25);
        gl_FragColor=vec4(color,1.);
      }`
  },{attributes:['position','normal'],uniforms:['worldViewProjection','world','cameraPosition','held','joined','pulse','time']});
  return material.setFloat('held',Number(gripped)).setFloat('joined',0).setFloat('pulse',0).setFloat('time',0);
}

export type Point = [number,number,number];
export const ceramic='#e2d4bd', ivory='#efe4d2', alloy='#ad9e8c', rubber='#141a25',
  graphite='#393a3f', navy='#20304b', seam='#4d4541', red='#9f392c', lamp='#aceafe', beacon='#fb5036';

// Build in part-local coordinates. All stationary details on a moving part share
// a vertex-painted mesh, even if they have different finishes and light strips.
export class Part {
  private pieces:Mesh[]=[];
  private scene:Scene;
  private finish:ShaderMaterial;
  constructor(scene:Scene,finish:ShaderMaterial){
    this.scene=scene;
    this.finish=finish;
  }

  private paint(mesh:Mesh,at:Point,hex:string){
    mesh.position.set(...at);
    const color=Color3.FromHexString(hex);
    const sheen=hex===lamp||hex===beacon||hex==='#71f6fa'||hex==='#bfa8ff' ? 2 : hex===graphite ? 1 : hex===navy||hex===rubber ? .065 : .32;
    const data=new Float32Array(mesh.getTotalVertices()*4);
    for(let i=0;i<data.length;i+=4){
      data[i]=color.r;data[i+1]=color.g;data[i+2]=color.b;data[i+3]=sheen;
    }
    mesh.setVerticesData('color',data);
    this.pieces.push(mesh);
    return mesh;
  }

  // Project a subdivided box onto a smaller core with a constant-radius edge.
  panel(size:Point,at:Point,color:string,bevel=.006) {
    const mesh=new Mesh('panel',this.scene);
    const positions:number[]=[], normals:number[]=[], indices:number[]=[],uvs:number[]=[];
    const r=Math.min(...size)*.48;
    const b=Math.min(r,bevel);
    const half=size.map(d=>d*.5);
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const x=(axis+1)%3,y=(axis+2)%3;
      const base=positions.length/3;
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        const p=[0,0,0];
        p[axis]=sign*half[axis];
        p[x]=sign*(i<2?-1:1)*(half[x]-(i===0||i===3?0:b));
        p[y]=(j<2?-1:1)*(half[y]-(j===0||j===3?0:b));
        const delta=p.map((d,k)=>d-Math.max(b-half[k],Math.min(half[k]-b,d)));
        const length=Math.hypot(...delta);
        for(let k=0;k<3;k++){
          positions.push(p[k]-delta[k]+delta[k]*b/length);
          normals.push(delta[k]/length);
        }
        uvs.push(i/3,j/3);
        if(i<3&&j<3){
          const a=base+j*4+i;
          indices.push(a,a+4,a+1,a+1,a+4,a+5);
        }
      }
    }
    const data=new VertexData();
    Object.assign(data,{positions,normals,indices,uvs});
    data.applyToMesh(mesh);
    return this.paint(mesh,at,color);
  }

  facets(positions:number[],normals:number[],indices:number[],color:string){
    const piece=new Mesh('crystal facet',this.scene);
    const data=new VertexData();
    Object.assign(data,{positions,normals,indices,uvs:new Array(positions.length/3*2).fill(0)});
    data.applyToMesh(piece);
    this.paint(piece,[0,0,0],color);
  }

  // Rounded armor cross-sections, ordered bottom to top. Diameters can
  // change independently, and each slice can be swept forward or sideways.
  shell(rows:[y:number,width:number,depth:number,z?:number,x?:number][],color:string,curve=.76,steps=24){
    const mesh=new Mesh('shell',this.scene);
    const positions:number[]=[],normals:number[]=[],indices:number[]=[],uvs:number[]=[];
    const rounded=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),curve);
    rows.forEach(([y,width,depth,z=0,x=0],j)=>{
      for(let i=0;i<steps;i++){
        const theta=i*Math.PI*2/steps;
        positions.push(x+width*.5*rounded(Math.sin(theta)),y,z+depth*.5*rounded(Math.cos(theta)));
        uvs.push(i/steps,j/(rows.length-1));
        const a=j*steps+i,b=j*steps+(i+1)%steps;
        if(j)indices.push(a-steps,a,b-steps,b-steps,a,b);
      }
    });
    // Separate cap vertices keep the end faces from skewing one side.
    for(const top of [false,true]){
      const offset=positions.length/3;
      const origin=top?(rows.length-1)*steps:0;
      for(let i=0;i<steps;i++){
        const k=(origin+i)*3;
        positions.push(positions[k],positions[k+1],positions[k+2]);
        uvs.push(i/steps,Number(top));
        if(i>1){
          if(top)indices.push(offset,offset+i,offset+i-1);
          else indices.push(offset,offset+i-1,offset+i);
        }
      }
    }
    VertexData.ComputeNormals(positions,indices,normals);
    const data=new VertexData();
    Object.assign(data,{positions,normals,indices,uvs});
    data.applyToMesh(mesh);
    return this.paint(mesh,[0,0,0],color);
  }

  rivet(at:Point,r=.006){
    this.drum(r*2,.003,at,rubber,r*2,10).rotation.x=Math.PI/2;
    this.drum(r*1.24,.004,[at[0],at[1],at[2]+.0006],alloy,r*1.24,6).rotation.x=Math.PI/2;
  }

  drum(diameter:number,height:number,at:Point,color:string,top=diameter,segments=24){
    const mesh=MeshBuilder.CreateCylinder('drum',{diameterBottom:diameter,diameterTop:top,height,tessellation:segments},this.scene);
    return this.paint(mesh,at,color);
  }

  join(parent:TransformNode,name:string){
    const mesh=Mesh.MergeMeshes(this.pieces,true,true)!;
    mesh.name=name;
    mesh.parent=parent;
    mesh.material=this.finish;
    this.pieces=[];
    return mesh;
  }
}


const basalt='#1a1930', obsidian='#101020', hematite='#413d59', quartz='#918aaa';
const cold='#71f6fa', pale='#bfa8ff';

// Sweep a cut crystal cross-section around the aperture. Small gaps,
// stepped offsets and tapered tips leave the continuous light visible.
function arc(part:Part,from:number,to:number,r:number,thickness:number,depth:number,
  z:number,color:string,taper:number){
  const count=Math.ceil((to-from)*26)+1;
  // A custom sweep keeps the bevels sharp along the circumference.
  const pos:number[]=[],idx:number[]=[],normals:number[]=[];
  const section=[[-1,-.57],[-.62,-1],[.36,-1],[1,-.4],[1,.4],[.36,1],[-.62,1],[-1,.57]];
  for(let i=0;i<=count;i++){
    const u=i/count,a=from+(to-from)*u;
    const k=1-taper*(1-Math.pow(Math.sin(u*Math.PI),.65));
    for(const [x,y] of section){
      const d=r+x*thickness*k;
      pos.push(Math.sin(a)*d,Math.cos(a)*d,z+y*depth*k);
    }
    if(i===0)continue;
    for(let j=0;j<8;j++){
      const l=(i-1)*8+j,b=(i-1)*8+(j+1)%8;
      idx.push(l,b,l+8,b,b+8,l+8);
    }
  }
  for(let i=1;i<7;i++){
    const last=count*8;
    idx.push(0,i+1,i,last,last+i,last+i+1);
  }
  VertexData.ComputeNormals(pos,idx,normals);
  part.facets(pos,normals,idx,color);
}

export function createStation(scene:Scene,finish:ShaderMaterial,position:Vector3,i:number) {
  const root=new TransformNode('artifact '+i,scene);
  root.position.copyFrom(position);
  // Model the original facets in local units, then stretch the plinth
  // separately from the circular superstructure. Keep the root at unit scale.
  const h=.52+i*.32,y=0;
  const deck=new Part(scene,finish);
  // Levitation plinth, split into strata around a suspended luminous core.
  deck.shell([[y-h,3.35,2.08],[y-h*.66,5.03,3.25],[y-.16,5.7,4.08],
    [y-.042,5.57,4.02],[y-.02,5.39,3.93]],basalt,.39,40);
  deck.shell([[y-.04,5.46,3.94],[y-.022,5.51,3.97],[y-.003,5.35,3.84]],hematite,.38,40);
  for(let j=0;j<=i;j++){
    const lev=y-.21-j*.28;
    const span=5.75-j*.26;
    deck.shell([[lev-.18,span-.64,3.48],[lev-.067,span,4.01],[lev,span-.08,3.97]],hematite,.36,40);
    deck.shell([[lev-.103,span-.06,3.92],[lev-.076,span+.01,4.014],[lev-.073,span,4.018]],j===0?cold:pale,.36,40);
  }
  for(const side of [-1,1]){
    for(const z of [-1,1]){
      const x=side*2.34;
      deck.shell([[y-.36,.48,.62,1.39*z,x],[y-.095,.69,.79,1.5*z,x],
        [y+.084,.38,.51,1.45*z,x],[y+.31,.036,.052,1.36*z,x-side*.16]],obsidian,.68,6);
      if(z>0)deck.panel([.041,.022,2.48],[side*2.43,y,0],cold);
      // Each outer face has a different arrangement of incised light marks.
      for(let a=0;a<4;a++){
        const at=side*(.4+.132*a);
        deck.panel([.032,.017,.065+.061*((a+i)%3)],[at,y,1.882*z],a===i?pale:cold).rotation.y=side*z*.39;
      }
      deck.panel([.68,.035,.036],[side*1.52,y-.112,2.007*z],quartz);
    }
  }
  // Paired rows of progressively shorter cuts give the deck a sense of
  // scale and let pilots see how quickly the launch bed slips past.
  for(const side of [-1,1]){
    for(let k=-8;k<=8;k++){
      const len=k%4===0?.24:k%2===0?.14:.078;
      const z=k*.157;
      deck.panel([len,.017,.012],[side*(2.41+len*.5),.004,z],k%4===0?pale:quartz);
      if(k%4===0){
        deck.panel([.062,.034,.14],[side*2.66,.005,z],obsidian);
        deck.panel([.018,.009,.074],[side*2.66,.023,z],cold);
      }
    }
  }
  const plinth=deck.join(root,'layered basalt');
  plinth.scaling.set(deckWidth/2.87,deckHeight(i)/h,deckLength/2.04);
  plinth.position.y=deckTop;
  const ringScale=rimRadius/2.72;
  const crest=new Part(scene,finish);
  const step=Math.PI/6;
  for(let j=0;j<12;j++){
    const a=j*step;
    arc(crest,a-.239,a+.239,2.72+.074,.123,.155,0,basalt,.21);
    arc(crest,a-.223,a+.223,2.72+.175,.076,.105,0,hematite,.69);
    for(const s of [-1,1]){
      arc(crest,a-.203,a+.179,2.72+.082,.079,.029,s*.138,quartz,.74);
      arc(crest,a-.182,a+.101,2.72+.071,.019,.016,s*.166,j%3===0?pale:obsidian,.52);
    }
    if(j%3===0){
      arc(crest,a-.28,a+.28,2.72+.32,.073,.097,0,basalt,.97);
      arc(crest,a-.22,a+.22,2.72+.39,.016,.035,0,pale,.93);
    }
  }
  // Gapped crescents and small faceted lozenges have no visible fasteners.
  for(let j=0;j<6;j++){
    const a=(j*2+.5)*step;
    const x=Math.sin(a),y=Math.cos(a);
    const tile=crest.panel([.224,.251,.348],[x*(2.72+.068),y*(2.72+.068),0],obsidian,.058);
    tile.rotation.z=-a;
    for(const s of [-1,1]){
      const rune=crest.panel([.083,.083,.019],[x*(2.72+.065),y*(2.72+.065),s*.177],cold);
      rune.rotation.z=.785-a;
    }
  }
  // Six sets of suspended stone vanes, inset with an unreadable sequence
  // of luminous cuts. Their silhouettes register against the stars.
  for(const j of [1,2,4,8,10,11]){
    const a=step*j;
    const hand=j<6?1:-1;
    const x=Math.sin(a),y=Math.cos(a);
    const facet=(d:number,t:number,z:number,w:number,h:number,l:number,color:string)=>{
      const blade=crest.panel([w,h,l],[x*d+y*t,y*d-x*t,z],color,.055);
      blade.rotation.z=-a;
    };
    facet(3.008,0,0,.155,.38,.396,obsidian);
    for(const z of [-1,1]){
      facet(3.112,.022*hand,z*.196,.096,.216,.022,hematite);
      for(let k=0;k<3;k++){
        facet(3.02+k*.061,0,z*.211,k===(i+j)%3?.102:.036,.022,.012,k===1?pale:cold);
      }
    }
    arc(crest,a-.104,a+.104,3.261,.037,.063,0,quartz,.96);
    arc(crest,a-.068,a+.068,3.331,.018,.025,0,cold,.97);
  }
  crest.join(root,'discontinuous arcs').scaling.setAll(ringScale);
  const ring=MeshBuilder.CreateTorus('luminous bore',{diameter:2*rimRadius-rimTube,thickness:rimTube,tessellation:96},scene);
  ring.parent=root;
  ring.rotation.x=Math.PI/2;
  ring.material=handholdMaterial(scene,false);
  return ring;
}
// Thin streams span the actual gap between paired artifacts. They run at
// the outer edge of the bore, leaving the opening clear for the astronaut.
export function createBond(scene:Scene,finish:ShaderMaterial){
  const part=new Part(scene,finish);
  const length=pitch;
  for(let j=0;j<6;j++){
    const a=(j+.5)*Math.PI/3;
    const x=Math.sin(a)*(rimRadius+rimTube),y=Math.cos(a)*(rimRadius+rimTube);
    part.panel([.038,.038,length],[x,y,length/2],pale);
    // Depth marks along the field remain stationary as the pulse travels.
    for(let n=1;n<10;n++){
      const s=n%3===0?.32:.15;
      part.panel([s,s,.16],[x,y,n*length/10],cold,.035).rotation.z=a+.785;
    }
    for(const sign of [-1,1]){
      for(let k=0;k<5;k++){
        const t=(.85+k*.46);
        const d=.26-k*.04;
        part.panel([d,d,.22],[x,y,sign<0?t:length-t],cold,.03).rotation.z=a+.7;
      }
    }
  }
  const root=new TransformNode('phase tether',scene);
  const bridge=part.join(root,'resonance');
  const shader=new ShaderMaterial('luminous coupling',scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying float distanceAlong;
      void main(){
        distanceAlong=position.z;
        gl_Position=worldViewProjection*vec4(position,1.);
      }`,fragmentSource:`
      precision highp float;
      varying float distanceAlong;
      uniform float phase;
      void main(){
        float wave=pow(abs(cos(distanceAlong*1.5-phase*3.)),12.);
        gl_FragColor=vec4(mix(vec3(.48,.37,.91),vec3(.68,1.,1.),wave),.44+.53*wave);
      }`
  },{attributes:['position'],uniforms:['worldViewProjection','phase'],needAlphaBlending:true});
  bridge.material=shader;
  bridge.isPickable=false;
  root.setEnabled(false);
  return {root,shader};
}

