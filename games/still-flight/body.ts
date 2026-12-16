import { Scene, TransformNode, Vector3, Quaternion, type ShaderMaterial } from '@babylonjs/core';
import type { createGlove } from './gloves.ts';
import { Part, alloy, beacon, ceramic, graphite, ivory, navy, red, rubber, seam } from './hardware.ts';

// Coordinates are suit-local. +Z is forward, origin at the eyes.
function makePlastron(part:Part) {
  part.shell([[-.131,.164,.052],[-.099,.257,.082],[-.04,.342,.108],
    [.064,.31,.104],[.104,.241,.092],[.124,.176,.065]],seam,.59);
  part.shell([[-.126,.162,.047,.005],[-.096,.254,.081,.005],[-.04,.337,.107,.005],
    [.063,.304,.103,.005],[.101,.24,.091,.005],[.12,.174,.064,.005]],ceramic,.59);
  // Two matching upward marks lead to the recessed release at the collar.
  for(const side of [-1,1]){
    for(const y of [-.026,.004]){
      part.panel([.056,.017,.003],[side*.0225,y,.0605],red).rotation.z=-side*.53;
    }
    part.panel([.041,.108,.036],[side*.138,.085,.005],ivory,.012).rotation.z=side*.53;
    part.panel([.06,.033,.024],[side*.102,.074,.04],rubber,.009).rotation.z=-side*.51;
    part.panel([.042,.024,.014],[side*.102,.074,.052],graphite).rotation.z=-side*.51;
    part.panel([.052,.097,.038],[side*.152,-.07,.025],graphite,.01).rotation.z=-side*.67;
    part.panel([.034,.062,.01],[side*.152,-.07,.046],rubber,.004).rotation.z=-side*.67;
    part.rivet([side*.116,.063,.058],.005);
    part.rivet([side*.087,-.082,.046],.005);
    part.rivet([side*.128,.019,.048],.0042);
  }
  part.panel([.102,.021,.017],[0,-.101,.041],seam);
  part.panel([.084,.016,.015],[0,-.102,.044],alloy);
  part.panel([.095,.053,.056],[0,.113,.025],rubber,.014);
  part.panel([.08,.044,.034],[0,.114,.043],graphite,.008);
  part.panel([.057,.017,.009],[0,.112,.061],alloy);
  part.panel([.047,.005,.005],[0,.114,.064],rubber);
  for(const s of [-1,1])part.rivet([s*.03,.114,.062],.004);
}

function makeTorso(p:Part) {
  p.shell([[-1,.175,.186],[-.90,.357,.27],[-.79,.354,.259],[-.684,.298,.223],
    [-.554,.333,.25],[-.457,.41,.284],[-.301,.405,.26],[-.19,.277,.228]],navy);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      p.panel([.071,.028,.149],[s*(.131+i*.009),-.65+i*.038,.03],navy,.011).rotation.z=s*.54;
    }
  }
  p.drum(.262,.115,[0,-.193,0],navy);
  p.drum(.278,.023,[0,-.162,0],rubber);
  p.drum(.312,.044,[0,-.198,0],graphite,.292,40);
  for(const side of [-1,1]){
    p.panel([.084,.051,.068],[side*.087,-.194,.109],rubber,.014).rotation.y=side*.65;
    p.panel([.066,.044,.026],[side*.1,-.194,.127],graphite,.012).rotation.y=side*.65;
    p.rivet([side*.106,-.195,.139]);
  }
  p.drum(.335,.038,[0,-.225,0],ceramic,.31,40);
  p.drum(.358,.022,[0,-.248,0],seam,.344,40);
  p.shell([[-.555,.326,.264],[-.515,.401,.296],[-.395,.436,.312],
    [-.302,.424,.29],[-.243,.331,.257]],ceramic);
  for(let i=0;i<4;i++){
    const a=-.502-i*.106;
    p.shell([[a-.134,.077,.05,.121],[a-.116,.119,.079,.123],[a-.053,.189,.082,.122],
      [a-.006,.216,.067,.117],[a,.202,.046,.117]],i%2?ceramic:ivory,.58);
    p.panel([.069,.005,.007],[0,a-.107,.163],seam);
    for(const side of [-1,1]){
      p.panel([.043,.109,.051],[side*.101,a-.05,.102],navy,.019).rotation.z=-side*.38;
      p.rivet([side*.059,a-.081,.162],.004);
    }
  }
  for(const side of [-1,1]){
    p.panel([.071,.053,.238],[side*.146,-.271,.05],ceramic,.018).rotation.x=.35;
    p.panel([.079,.084,.238],[side*.17,-.741,.004],ceramic,.022).rotation.z=-side*.27;
    p.panel([.089,.064,.056],[side*.165,-.743,.11],rubber,.013).rotation.z=side*.36;
    p.panel([.062,.047,.037],[side*.166,-.742,.126],graphite,.009).rotation.z=side*.36;
  }
  // Integrated life support with four inset ports and carbon handles.
  p.panel([.346,.466,.196],[0,-.433,-.166],graphite,.066);
  p.shell([[-.639,.194,.175,-.191],[-.581,.307,.236,-.189],[-.453,.356,.248,-.195],
    [-.331,.344,.226,-.191],[-.253,.31,.204,-.177],[-.211,.245,.159,-.17]],ceramic,.5);
  for(const y of [-.347,-.466])for(const s of [-1,1]){
    for(const [d,z,color] of [[.114,-.305,seam],[.098,-.311,graphite],[.077,-.314,rubber],
      [.057,-.316,alloy],[.049,-.318,'#080914']] as const){
      p.drum(d,.023,[s*.079,y,z],color).rotation.x=-Math.PI/2;
    }
    p.rivet([s*.111,y+.051,-.297]);
  }
  for(const y of [-.248,-.584]){
    p.panel([.121,.063,.071],[0,y,-.289],graphite,.016);
    p.panel([.091,.032,.012],[0,y,-.325],rubber);
  }
  p.shell([[-.979,.117,.11,-.049],[-.925,.282,.126,-.089],
    [-.83,.334,.11,-.105],[-.78,.29,.094,-.107]],ceramic,.79);
  for(let j=0;j<3;j++)p.panel([.144,.034,.031],[0,-.679-j*.04,-.124],graphite,.008);
  p.panel([.067,.008,.007],[0,-.283,-.3],red);
  for(const s of [-1,1]){
    p.panel([.016,.118,.046],[s*.174,-.423,-.19],rubber);
    p.panel([.017,.011,.043],[s*.175,-.459,-.19],red);
  }
}

function makeLeg(scene:Scene,suit:TransformNode,finish:ShaderMaterial,s:number) {
  const p=new Part(scene,finish);
  const x=.156*s;
  p.shell([[-1.47,.163,.17,0,x],[-1.27,.20,.217,0,.146*s],
    [-1.078,.239,.244,-.007,.134*s],[-.887,.211,.224,-.011,.103*s],[-.82,.131,.17,0,.102*s]],navy);
  p.shell([[-1.375,.167,.16,.001,x],[-1.31,.194,.222,0,x],
    [-1.138,.234,.264,.009,.15*s],[-1.036,.185,.256,0,.185*s],[-.908,.106,.194,0,.209*s],
    [-.868,.068,.119,0,.21*s]],ceramic,.71);
  p.panel([.049,.22,.146],[s*.245,-1.068,.011],ivory,.021).rotation.z=-s*.044;
  p.panel([.021,.07,.021],[s*.207,-1.236,.107],graphite).rotation.z=-s*.12;
  const thigh=p.join(suit,'thigh armor');
  for(let i=0;i<6;i++)p.drum(.176,.023,[x,-1.334-i*.027,0],i%2?navy:rubber);
  p.shell([[-1.516,.071,.066,.078,x],[-1.445,.145,.1,.079,x],
    [-1.379,.143,.095,.081,x],[-1.358,.093,.08,.08,x]],ceramic);
  p.panel([.098,.097,.044],[x,-1.421,.118],alloy,.021);
  p.shell([[-1.87,.13,.131,0,.198*s],[-1.784,.128,.159,0,.194*s],[-1.588,.19,.235,-.02,.181*s],
    [-1.476,.148,.134,0,x],[-1.415,.114,.113,0,x]],navy);
  p.shell([[-1.835,.126,.163,0,.195*s],[-1.797,.138,.191,0,.19*s],
    [-1.629,.183,.255,-.011,.184*s],[-1.53,.183,.223,-.023,.175*s],
    [-1.46,.127,.139,-.042,.185*s]],ceramic,.68);
  p.panel([.019,.127,.019],[s*.234,-1.668,.086],alloy,.008).rotation.z=-s*.048;
  p.rivet([s*.22,-1.63,.107],.005);
  p.panel([.121,.269,.048],[s*.182,-1.66,.081],ivory,.024).rotation.x=.113;
  p.panel([.049,.006,.009],[s*.183,-1.771,.098],seam);
  p.panel([.042,.171,.117],[s*.255,-1.601,-.022],ceramic,.02).rotation.z=s*.067;
  const shin=p.join(suit,'shin armor');
  const foot=.201*s;
  p.drum(.144,.082,[foot,-1.867,0],navy);
  p.panel([.139,.064,.146],[foot,-1.847,.019],ceramic,.027);
  p.panel([.057,.013,.019],[foot,-1.843,.089],seam);
  p.drum(.157,.042,[foot,-1.894,0],ceramic,.14);
  p.shell([[-2.039,.157,.305,.061,foot],[-1.998,.173,.319,.062,foot],[-1.938,.158,.292,.055,foot],
    [-1.884,.139,.161,.005,foot]],ceramic,.59);
  p.panel([.166,.057,.323],[foot,-2.028,.059],graphite,.024);
  p.panel([.113,.042,.071],[foot,-2.006,.193],rubber,.015);
  p.panel([.067,.012,.013],[foot,-1.995,-.095],red);
  for(let i=0;i<6;i++)p.panel([.161,.016,.028],[foot,-2.053,.181-i*.05],rubber);
  const boot=p.join(suit,'pressure boot');
  // Rotate rigid pieces about the hip, knee and ankle. The soft seals
  // overlap both neighbours, even in the relaxed free-flight posture.
  const hip=new Vector3(s*.11,-.89,0);
  const knee=new Vector3(x,-1.411,0);
  const ankle=new Vector3(foot,-1.885,0);
  // NASA's neutral-body reference (20240009834, p.14) gives included
  // angles of 128° at the hips, 133° at the knees and 111° at the ankles.
  // Use flexion from straight, with a small left/right offset in the suit.
  const rad=Math.PI/180;
  const flex=Quaternion.RotationYawPitchRoll(s*.075,-(52+3*s)*rad,s*.05);
  const lower=flex.multiply(Quaternion.RotationAxis(Vector3.Right(),(47+2*s)*rad));
  const toe=lower.multiply(Quaternion.RotationYawPitchRoll(s*.12,(21-3*s)*rad,0));
  function place(mesh:TransformNode,joint:Vector3,at:Vector3,q:Quaternion){
    mesh.rotationQuaternion=q;
    mesh.position.copyFrom(at.subtract(joint.applyRotationQuaternion(q)));
    return (point:Vector3)=>mesh.position.add(point.applyRotationQuaternion(q));
  }
  const bend=place(thigh,hip,hip,flex);
  const extend=place(shin,knee,bend(knee),lower);
  place(boot,ankle,extend(ankle),toe);
}

const switchY=-.195;
// Model sleeves at a nominal length. Align them in suit space so a full
// pitch or roll can never turn them inside out relative to the body.
function makeSleeves(scene:Scene,suit:TransformNode,finish:ShaderMaterial,side:number) {
  const upper=new Part(scene,finish);
  upper.shell([[-.374,.141,.13],[-.294,.147,.147],[-.08,.193,.194],[.05,.15,.15]],navy);
  upper.shell([[-.275,.141,.159],[-.202,.167,.179],[-.101,.186,.185],[-.044,.17,.16]],ceramic);
  upper.shell([[-.147,.128,.135,0,.075*side],[-.09,.21,.224,0,.034*side],
    [-.015,.226,.237],[.065,.179,.184],[.098,.103,.097]],seam);
  upper.shell([[-.142,.129,.134,0,.079*side],[-.087,.215,.23,0,.038*side],
    [-.014,.235,.246],[.073,.186,.193],[.103,.107,.109]],ivory);
  for(const s of [-1,1]){
    upper.rivet([side*.03+s*.062,-.043,.112],.005);
    upper.rivet([side*.026+s*.049,-.077,.109],.004);
    upper.panel([.059,.003,.006],[side*.032+s*.028,-.077,.109],alloy).rotation.z=s*.15;
  }
  upper.panel([.057,.075,.104],[side*.087,-.052,.025],ceramic,.024).rotation.z=side*.31;
  upper.panel([.061,.017,.061],[side*.075,-.134,.048],graphite,.008);
  upper.panel([.049,.129,.111],[.075*side,-.191,0],ivory,.021);
  for(let i=0;i<5;i++)upper.drum(.154,.018,[0,-.286-i*.021,0],navy,.149);
  const fore=new Part(scene,finish);
  fore.shell([[-.336,.132,.138],[-.149,.15,.143],[-.047,.141,.136],[.047,.105,.094]],navy);
  fore.shell([[-.323,.144,.149],[-.294,.158,.163],[-.135,.175,.186],[-.075,.14,.143],
    [-.045,.097,.091,0,side*.04]],ceramic,.79);
  fore.panel([.059,.188,.117],[side*.061,-.171,0],ivory,.028);
  fore.panel([.107,.175,.032],[0,-.179,-.078],seam,.013);
  fore.panel([.104,.174,.031],[0,-.179,-.081],ceramic,.014);
  fore.panel([.046,.086,.006],[0,-.192,-.096],graphite);
  for(let j=0;j<4;j++)fore.panel([.035,.01,.005],[0,-.215+j*.016,-.1],rubber);
  for(const s of [-1,1]){
    fore.drum(.009,.014,[s*.034,-.225,-.091],graphite,.009,8).rotation.x=Math.PI/2;
  }
  fore.panel([.006,.143,.009],[side*.09,-.188,.012],seam);
  fore.drum(.155,.014,[0,-.303,0],graphite);
  fore.drum(.156,.009,[0,-.285,0],alloy);
  // The palm side of the sleeve is local -Z. The inset faces the wrist (-Y).
  fore.panel([.077,.155,.055],[0,-.219,-.092],graphite,.014);
  fore.panel([.063,.136,.014],[0,-.218,-.118],ceramic,.006);
  fore.drum(.052,.014,[0,-.296,-.102],alloy);
  fore.drum(.041,.006,[0,-.304,-.102],rubber);
  fore.drum(.026,.004,[0,-.308,-.102],beacon);
  // Raised cuff, inset rails and engraved seams face the pilot.
  fore.drum(.171,.011,[0,-.256,0],seam,.174);
  fore.drum(.176,.019,[0,-.241,0],ivory,.181);
  fore.panel([.115,.16,.036],[0,-.16,.078],seam,.016);
  fore.panel([.11,.159,.034],[0,-.16,.081],ivory,.016);
  // Seat the tracking switch in the lower sleeve, clear of the wrist seal.
  fore.panel([.066,.061,.014],[0,switchY,.101],graphite,.006);
  fore.panel([.054,.044,.008],[0,switchY,.109],rubber,.004);
  fore.panel([.046,.034,.006],[0,switchY,.114],red,.003);
  for(const s of [-1,1]){
    fore.rivet([s*.042,switchY,.098],.0045);
    fore.panel([.002,.064,.002],[s*.034,-.142,.098],alloy).rotation.z=s*.115;
    upper.rivet([s*.038,-.183,.088],.005);
    upper.rivet([s*.051,-.092,.107],.005);
  }
  return {upper:upper.join(suit,'shoulder shell'),fore:fore.join(suit,'gauntlet')};
}

const down=new Vector3(0,-1,0);
function connect(node:TransformNode,start:Vector3,end:Vector3,length:number){
  const delta=end.subtract(start);
  node.position.copyFrom(start);
  node.scaling.y=delta.length()/length;
  node.rotationQuaternion=Quaternion.FromUnitVectorsToRef(down,delta.normalize(),node.rotationQuaternion??Quaternion.Identity());
}

// A downward glance pivots around the neck, bringing the eyes past the
// collar. Only the viewpoint moves. The plate stays bolted to the torso.
export const maxLookDown=1.37;
export function pilotEyeOffset(pitch:number) {
  const angle=Math.min(maxLookDown,Math.max(0,pitch));
  return new Vector3(0,-.09*(1-Math.cos(angle)),.326*Math.sin(angle));
}

export function createAstronautBody(scene:Scene,suit:TransformNode,finish:ShaderMaterial,gloves:ReturnType<typeof createGlove>[],inspection=false){
  const armor=new Part(scene,finish);
  makeTorso(armor);
  const torso=armor.join(suit,'pressure suit');
  for(const side of [-1,1])makeLeg(scene,suit,finish,side);
  makePlastron(armor);
  const plate=armor.join(torso,'release and orientation marks');
  plate.position.set(0,-.385,.139);
  plate.rotation.x=-.083;
  const arms=gloves.map(({hand,palm,indicator},i)=>{
    const side=i===0?-1:1;
    const shoulder=new Vector3(side*.233,-.319,0);
    const {upper,fore}=makeSleeves(scene,suit,finish,side);
    const emitter=new TransformNode('underside emitter',scene);
    emitter.parent=fore;
    emitter.position.set(0,-.311,-.102);
    indicator.parent=fore;
    indicator.position.set(0,switchY,.118);
    if(inspection){
      // Glove +Z follows the forearm. Roll around this axis for a relaxed
      // thumb-up pose without bending the wrist to aim the flight displays.
      const elbow=new Vector3(side*.39,-.59,.147);
      const wrist=new Vector3(side*.314,-.50+.025*side,.436);
      const axis=wrist.subtract(elbow).normalize();
      const align=Quaternion.FromUnitVectorsToRef(Vector3.Forward(),axis,Quaternion.Identity());
      const grip=align.multiply(Quaternion.RotationAxis(Vector3.Forward(),-side*.46));
      hand.scaling.setAll(.78);
      hand.rotationQuaternion=grip;
      hand.position.copyFrom(wrist).addInPlace(axis.scale(.133*hand.scaling.z));
      palm.rotation.setAll(0);
      palm.position.set(0,0,.028);
      connect(upper,shoulder,elbow,.345);
      // Sleeve -Y and glove +Z are the same axis in this pose.
      fore.position.copyFrom(elbow);
      fore.scaling.y=Vector3.Distance(elbow,wrist)/.311;
      fore.rotationQuaternion=grip.multiply(Quaternion.RotationAxis(Vector3.Right(),-Math.PI/2));
    }
    return {side,hand,shoulder,upper,fore,emitter};
  });
  const update=()=>arms.forEach(({side,hand,shoulder,upper,fore})=>{
    if(inspection)return;
    const wrist=new Vector3(0,0,-.133*hand.scaling.z).applyRotationQuaternion(Quaternion.FromEulerVector(hand.rotation)).addInPlace(hand.position);
    const elbow=Vector3.Center(shoulder,wrist).addInPlaceFromFloats(side*.16,-.17,-.03);
    connect(upper,shoulder,elbow,.345);
    connect(fore,elbow,wrist,.311);
  });
  return Object.assign(update,{torso,emitters:arms.map(arm=>arm.emitter)});
}
