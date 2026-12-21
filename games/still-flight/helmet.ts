import { Scene, ShaderMaterial, TransformNode, type RawTexture, type Vector3 } from '@babylonjs/core';
import { Part, alloy, ceramic, graphite, ivory, red, rubber, seam } from './hardware.ts';

import { coating } from './paint.ts';

export function makeHelmet(scene:Scene,suit:TransformNode,finish:ShaderMaterial,atlas:RawTexture,sun:Vector3) {
  const hat=new Part(scene,finish);
  hat.shell([[-.132,.232,.227,-.017],[-.079,.293,.308,-.019],[-.027,.315,.34,-.02],
    [.05,.306,.326,-.019],[.11,.249,.26,-.016],[.153,.155,.17,-.016],[.168,.069,.08,-.016]],ceramic,1,48);
  // Brow datum continues over the crown to the rear latch.
  const spine=[ [.075,.128],[.109,.114],[.151,.068],[.169,.022],[.169,-.054],
    [.153,-.101],[.11,-.146],[.05,-.182],[.004,-.192] ];
  for(let i=1;i<spine.length;i++){
    const [y,z]=spine[i-1],dy=spine[i][0]-y,dz=spine[i][1]-z;
    hat.panel([.082,.011,Math.hypot(dy,dz)+.007],[0,y+dy/2,z+dz/2],red,.002).rotation.x=Math.atan2(dy,-dz);
  }
  hat.shell([[-.167,.1,.116,.061],[-.157,.174,.174,.07],[-.106,.245,.21,.064],
    [-.044,.282,.202,.049],[.011,.281,.181,.038]],ceramic,.8,32);
  hat.panel([.082,.041,.041],[0,-.14,.151],ivory,.011).rotation.x=-.26;
  hat.shell([[-.127,.116,.082,.111],[-.115,.158,.145,.096],[-.08,.214,.196,.089],
    [-.026,.26,.215,.081],[.014,.266,.213,.081],[.048,.254,.191,.081],
    [.073,.226,.172,.077],[.09,.17,.134,.076],[.097,.108,.1,.079]],rubber,.93,64);
  for(const s of [-1,1]){
    for(const [diam,x,color] of [[.124,.145,seam],[.111,.154,graphite],[.085,.162,rubber],
      [.063,.165,graphite],[.036,.169,rubber],[.018,.172,alloy]] as const){
      hat.drum(diam,.019,[s*x,-.01,.009],color,diam,40).rotation.z=Math.PI/2;
    }
    hat.panel([.027,.078,.159],[s*.126,-.014,-.077],ivory,.013).rotation.y=s*.39;
    hat.panel([.023,.034,.068],[s*.123,.08,.015],graphite,.009).rotation.z=s*.54;
    hat.panel([.043,.036,.123],[s*.112,-.103,.053],graphite,.013).rotation.x=.53;
    hat.panel([.018,.052,.008],[s*.032,-.023,-.191],red).rotation.x=-.08;
    hat.panel([.035,.016,.039],[s*.094,.089,.085],seam,.007).rotation.y=s*.68;
    hat.panel([.031,.011,.042],[s*.094,.09,.087],alloy,.005).rotation.y=s*.68;
    hat.rivet([s*.061,-.129,.156],.006);
    hat.rivet([s*.068,.094,.123],.005);
    hat.rivet([s*.092,.086,.113],.004);
  }
  hat.panel([.079,.051,.011],[0,-.02,-.19],red);
  hat.panel([.046,.006,.004],[0,-.033,-.196],seam);
  hat.join(suit,'helmet and alignment stripe');
  const glass=new Part(scene,coating(scene,atlas,sun,'visor'));
  glass.shell([[-.121,.094,.084,.119],[-.111,.144,.15,.104],[-.078,.196,.19,.1],
    [-.026,.241,.211,.096],[.014,.25,.206,.095],[.048,.237,.184,.094],
    [.068,.209,.166,.088],[.082,.165,.121,.087],[.086,.102,.1,.084]],ivory,.93,64);
  glass.join(suit,'mirrored faceplate');
}
