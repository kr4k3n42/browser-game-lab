// Suit-local directions keep both bones at their modeled lengths. The palm
// follows the lower arm. Only the finger joints flex when the glove closes.
import { Quaternion, Vector3 } from '@babylonjs/core';

export function armPose(side:number, portrait:boolean, t:number, width:number, reach:number, thrust?:Vector3, turn?:Vector3) {
  const sway=Math.sin(t*.59+side*.36);
  const lift=Math.sin(t*.68+side*.59);
  const upper=portrait
    ? new Vector3(side*.149,-.274,.146+.012*sway)
    : new Vector3(side*(.20-.09*(1-width)),-.136+.045*reach,.245+.016*sway);
  const lower=portrait
    ? new Vector3(-side*.081,.052+.018*lift+.018*side,.297)
    : new Vector3(-side*(.077+.033*(1-width)),.15+.008*lift-.007*side,.27+.025*reach);
  let roll=portrait ? -side*.67 : side*.31;
  // Gestures start at the elbow and shoulder. Keep the wrist straight
  // even when reaching, steering and rolling at the same time.
  if(side<0 && thrust){
    upper.addInPlaceFromFloats(.035*thrust.x,.04*thrust.y,.028*thrust.z);
    lower.addInPlaceFromFloats(.035*thrust.x,.016*thrust.y,-.026*thrust.z);
  }else if(side>0 && turn){
    lower.addInPlaceFromFloats(.052*turn.y,-.046*turn.x,.02*turn.x);
    roll+=.27*turn.z;
  }
  return {upper,lower,roll};
}

export function wristRotation(axis:Vector3,roll:number){
  const align=Quaternion.FromUnitVectorsToRef(Vector3.Forward(),axis,Quaternion.Identity());
  return align.multiply(Quaternion.RotationAxis(Vector3.Forward(),roll));
}
