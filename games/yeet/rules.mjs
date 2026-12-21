export const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(n,h));
export const mult=n=>Math.min(n,10);
// Flight time and height use ballistic motion. The camera follows the phone
// so that even the highest toss stays inside the playfield.
export function toss(power,round,hands=false){
 const p=clamp(power);
 const duration=1.82+p*1.74;
 const height=9.81*duration*duration/8;
 const half=Math.max(.162,.326-.045*p-.021*(round-1))+(hands?.085:0);
 const bonusStart=half*.52;
 return {p,round,duration,height,half,bonusStart,rotations:Math.round(1+p*2),base:Math.round(height*10)*mult(round)};
}
export function moment(flight,elapsed){
 const progress=elapsed/flight.duration;
 const delta=elapsed-flight.duration;
 const alt=4*progress*(1-progress);
 const fraction=clamp((flight.half-delta)/(2*flight.half));
 const hot=delta>=-flight.half-1e-8&&delta<=flight.half+1e-8;
 return {alt,progress,delta,hot,late:hot&&delta>=flight.bonusStart-1e-8,remaining:fraction,
     theta:Math.PI*2*flight.rotations*progress,lift:Math.max(0,alt)*flight.height/16};
}
export function grade(flight,t){
 const {hot,late,delta}=moment(flight,t);
 return {caught:hot,late,delta,reason:hot?(late?'Close call!':'Caught!'):delta<0?'Too early!':'Too late!',points:hot?flight.base*(late?2:1):0};
}
