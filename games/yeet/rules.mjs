export const clamp=(n,l=0,h=1)=>Math.max(l,Math.min(n,h));
export const mult=n=>Math.min(n,10);
export const charge=milliseconds=>clamp(milliseconds/950);
const earlyBuffer=.15;
const greenShare=2/3;

// Reserve one third of the rail for the approach. Green and gold share the
// rest. The marker crosses both boundaries at the exact scoring times.
export const greenEdge=1/3;
export const goldEdge=greenEdge+(1-greenEdge)*greenShare;

export function toss(power,round,hands=false,streak=0){
 const p=clamp(power);
 const duration=1.82+p*1.74;
 const height=9.81*duration*duration/8;
 const base=Math.round(height*10)*mult(round);
 const bonus=Math.min(2+streak,5);
 // The final 20% of the trajectory plays in slow motion. Easy first saves
 // leave the risk to the player, with tighter timing on bigger bets.
 const opens=duration*.8;
 const window=Math.max(.66,1.5-.24*p-.075*(round-1))+(hands?.18:0);
 const closes=opens+window;
 const goldAt=opens+window*greenShare;
 return {p,round,duration,height,opens,goldAt,closes,streak,bonus,base,gold:base*bonus,
   rotations:Math.round(1+p*2)};
}

export function moment(flight,elapsed){
 const {duration,opens,goldAt,closes,height,rotations}=flight;
 const window=closes-opens;
 const through=(elapsed-opens)/window;
 // Move from launch and accelerate into the constant-speed scoring pass.
 // Match the slopes at green so the player can anticipate the crossing.
 const approach=clamp(elapsed/opens);
 const speedRatio=opens*(1-greenEdge)/(greenEdge*window);
 const cursor=elapsed<opens?greenEdge*(approach+approach**(2*speedRatio-1))/2
   :clamp(greenEdge+(1-greenEdge)*through);
 const progress=elapsed<opens?elapsed/duration:clamp((opens+(duration-opens)*through)/duration);
 const alt=4*progress*(1-progress);
 const hot=elapsed>=opens&&elapsed<=closes;
 const late=hot&&elapsed>=goldAt;
 const phase=elapsed>closes?'miss':late?'gold':hot?'green':'wait';
 return {alt,progress,hot,late,phase,cursor,theta:Math.PI*2*rotations*progress,lift:Math.max(0,alt)*height/16};
}

// Only queue a press immediately ahead of green. A much earlier press
// can be retried, but holding a key never catches automatically.
export function catchTime(flight,elapsed){
 if(elapsed<flight.opens-earlyBuffer)return null;
 return Math.max(flight.opens,elapsed);
}

export function grade(flight,t){
 const {hot,late}=moment(flight,t);
 return {caught:hot,late,streak:late?flight.streak+1:0,points:hot?(late?flight.gold:flight.base):0};
}
