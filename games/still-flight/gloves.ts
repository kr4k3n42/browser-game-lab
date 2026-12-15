import { Scene, ShaderMaterial, TransformNode, Vector3 } from '@babylonjs/core';
import { createTablet, insetDisplay } from './tablets.ts';
import { alloy, beacon, ceramic, graphite, ivory, navy, Part, red, rubber, seam } from './hardware.ts';

export function createGlove(scene:Scene,suit:TransformNode,finish:ShaderMaterial,side:number) {
  const hand=new TransformNode('hand',scene);
  hand.parent=suit;
  // Keep the launch and wrist reference frame independent of the knuckles.
  const palm=new TransformNode('glove',scene);
  palm.parent=hand;
  palm.scaling.setAll(.83);
  palm.position.set(-side*.006,.019,.028);
  palm.rotation.set(-.27,-side*.27,side*.36);
  const skin=new Part(scene,finish);
  skin.panel([.166,.097,.196],[0,0,.004],navy,.044);
  skin.panel([.151,.065,.165],[0,.022,.017],rubber,.03);
  skin.panel([.153,.039,.15],[0,.038,.019],seam,.018);
  // The back plate and its inset screen share the knuckles' local frame.
  skin.panel([.148,.04,.146],[0,.041,.019],ceramic,.016);
  insetDisplay(skin,side);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.037;
    skin.panel([.032,.039,.051],[x,.036,.084],ceramic,.012);
    skin.drum(.009,.003,[x,.056,.088],graphite,.009,8);
  }
  skin.panel([.025,.063,.106],[side*.073,.005,.026],graphite,.012);
  skin.join(palm,'metacarpal guards');

  const fingers=[.131,.144,.133,.107].map((length,index)=>{
    let parent=palm;
    const joints:TransformNode[]=[];
    const width=[.039,.04,.038,.034][index];
    let start=.09;
    for(let j=0;j<3;j++){
      const segment=length*[.43,.32,.25][j];
      const pivot=new TransformNode('knuckle',scene);
      pivot.parent=parent;
      pivot.position.set(j===0?side*(index-1.5)*.04:0,0,start);
      pivot.rotation.y=j===0?side*(index-1.5)*.072:0;
      const finger=new Part(scene,finish);
      finger.panel([width*.98,.042,segment+.009],[0,0,segment*.45],navy,.016);
      finger.panel([width,.034,segment*.84],[0,.009,segment*.49],j===2?alloy:ceramic,.012);
      if(j===0)finger.panel([width*.73,.004,.005],[0,.026,segment*.57],alloy);
      finger.join(pivot,'digit armor');
      joints.push(pivot);
      parent=pivot;
      start=segment;
    }
    return joints;
  });
  const thumb=new TransformNode('thumb root',scene);
  thumb.parent=palm;
  thumb.position.set(-side*.062,-.009,-.027);
  const thumbPad=new Part(scene,finish);
  thumbPad.panel([.062,.072,.121],[0,0,.04],rubber,.028);
  thumbPad.panel([.055,.04,.082],[0,.021,.033],ceramic,.019);
  thumbPad.join(thumb,'thumb guard');
  const tip=new TransformNode('thumb tip',scene);
  tip.parent=thumb;
  tip.position.z=.09;
  const pad=new Part(scene,finish);
  pad.panel([.052,.052,.075],[0,0,.027],graphite,.024);
  pad.panel([.049,.025,.042],[0,.017,.017],ceramic,.012);
  pad.join(tip,'thumb pad');
  const wrist=new Part(scene,finish);
  for(const [z,len,diameter,color] of [
    [-.066,.056,.13,navy],[-.082,.034,.161,graphite],[-.069,.006,.163,rubber],
    [-.097,.009,.162,rubber],[-.136,.067,.165,ceramic],[-.163,.005,.167,seam]
  ] as const){
    wrist.drum(diameter,len,[0,0,z],color).rotation.x=Math.PI/2;
  }
  // Wrist tracking window recessed into the gauntlet. Only the three
  // individual segments illuminate as a gesture is made.
  wrist.panel([.103,.045,.107],[0,.069,-.133],seam,.015);
  wrist.panel([.1,.045,.105],[0,.072,-.132],ivory,.015);
  wrist.panel([.067,.019,.061],[0,.094,-.137],graphite,.008);
  wrist.panel([.052,.01,.039],[0,.102,-.136],rubber,.004);
  wrist.panel([.046,.008,.033],[0,.105,-.136],red,.004);
  for(const edge of [-1,1]){
    wrist.panel([.015,.026,.104],[edge*.055,.058,-.123],ceramic,.006);
    wrist.drum(.008,.003,[edge*.036,.095,-.106],graphite,.008,8);
    wrist.rivet([edge*.032,.073,-.187],.004);
    wrist.panel([.012,.002,.051],[edge*.038,.095,-.138],alloy);
    wrist.panel([.004,.002,.043],[edge*.038,.096,-.138],seam);
    wrist.panel([.006,.017,.003],[edge*.021,.074,-.186],alloy).rotation.z=-edge*.33;
    for(let j=0;j<3;j++){
      wrist.panel([.004,.014,.005],[edge*.079,.007,-.093+j*.008],rubber);
    }
  }
  wrist.panel([.021,.007,.003],[0,.071,-.186],rubber);
  wrist.panel([.016,.004,.004],[0,.071,-.187],graphite);
  wrist.panel([.028,.004,.003],[0,.095,-.097],seam);
  wrist.join(hand,'pressure seals and wrist module');
  const light=new Part(scene,finish);
  for(let j=0;j<3;j++)light.panel([.011,.004,.024],[(j-1)*.014,.11,-.136],beacon);
  const active=light.join(hand,'gesture lights');
  let curl=0,pinch=0;
  function pose(dt:number,thrust:Vector3,turn:Vector3,braking:boolean,held:boolean){
    const left=side<0;
    const engaged=left?thrust.lengthSquared()>0:turn.lengthSquared()>0;
    const blend=1-Math.exp(-dt*22);
    curl+=((braking||held?1:0)-curl)*blend;
    pinch+=((engaged?1:0)-pinch)*blend;
    hand.position.set(side*.36+(left?thrust.x*.08:0),-.3+(left?thrust.y*.08:0),.65+(left?thrust.z*.08:0));
    hand.rotation.set(left?0:turn.x*.3,left?0:turn.y*.3,left?0:turn.z*.3);
    active.setEnabled(engaged||braking);
    fingers.forEach((joints,i)=>{
      const flex=Math.max(curl,i===0?pinch*.72:0);
      joints[0].rotation.x=.035+i*.041+flex*.96;
      joints[1].rotation.x=.17+i*.035+flex*.96;
      joints[2].rotation.x=.105+flex*.58;
    });
    thumb.rotation.y=side*(-.88+curl*.75+pinch*(1-curl)*.34);
    thumb.rotation.x=.11+.39*curl;
    tip.rotation.y=side*(.62+.62*Math.max(curl,pinch));
  }
  pose(0,Vector3.Zero(),Vector3.Zero(),false,false);
  return {hand,pose,tablet:createTablet(scene,palm,side)};
}
