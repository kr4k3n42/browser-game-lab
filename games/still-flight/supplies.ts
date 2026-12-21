export type LockerStock = {patches:number; oxygen:number; battery:number};
export type Transfer = 'oxygen' | 'battery';
export function leakRate(integrity:number){
  return integrity>=100?0:.15+1.85*(1-integrity/100);
}
export function duration(seconds:number){
  const total=Math.max(0,Math.ceil(seconds));
  return Math.floor(total/60)+'m '+String(total%60).padStart(2,'0')+'s';
}
export class SuitSupplies {
  oxygen=100;
  battery=72;
  water=100;
  patches=0;
  repairs=0;
  reserve=60;
  // Normalized gameplay meter. Keep the breathing budget separate so
  // topping off the tank cannot grant another free minute of suit air.
  bloodOxygen=100;
  frost=0;
  get unconscious(){return this.oxygen===0&&this.reserve===0;}
  get airAlarm(){return this.oxygen<=10?'critical':this.oxygen<=25?'low':'';}
  spare={oxygen:0,battery:0};

  stow(stock:LockerStock){
    for(const kind of ['oxygen','battery'] as const){
      const amount=Math.min(stock[kind],100-this.spare[kind]);
      this.spare[kind]+=amount;
      stock[kind]-=amount;
    }
    this.takePatch(stock);
  }

  useSpare(kind:Transfer){
    const amount=Math.min(this.spare[kind],100-this[kind]);
    this[kind]+=amount;
    this.spare[kind]-=amount;
  }

  takePatch(stock:LockerStock){
    if(stock.patches<=0)return;
    stock.patches--;
    this.patches++;
  }
  patch(seal:{percent:number;cracked?:boolean}){
    if(!this.patches||seal.percent===100)return;
    this.patches--;
    this.repairs++;
    seal.percent=100;
    if(seal.cracked)seal.cracked=false;
  }
  transfer(stock:LockerStock,kind:Transfer,seconds:number){
    const amount=Math.min(seconds*(kind==='oxygen'?6:8),stock[kind],100-this[kind]);
    this[kind]+=amount;
    stock[kind]-=amount;
  }

  advance(seconds:number,integrity:number){
    const rate=leakRate(integrity);
    const onReserve=this.oxygen===0?seconds:rate>0?Math.max(0,seconds-this.oxygen/rate):0;
    this.oxygen=Math.max(0,this.oxygen-seconds*rate);
    // A frame can straddle the instant the tank empties. Count only the
    // remaining part against in-suit air. Fresh oxygen restores vision.
    this.bloodOxygen=Math.min(100,this.bloodOxygen+20*(seconds-onReserve));
    if(onReserve>0){
      const before=this.reserve;
      this.reserve=before-onReserve<1e-8?0:before-onReserve;
      this.bloodOxygen*=before>0?this.reserve/before:0;
    }

    // A damaged thermal seal cools the rim. Low pressure spreads ice
    // farther across the glass, even if the pilot has patched the seam.
    const chill=.7*(1-integrity/100);
    const lowAir=Math.max(0,1-this.oxygen/40);
    const target=chill+(1-chill)*lowAir;
    this.frost+=(target-this.frost)*(1-Math.exp(-seconds/(target>this.frost?1.6:2.5)));
    if(target===0&&this.frost<.001)this.frost=0;
  }

  get oxygenDisplay(){return this.oxygen.toFixed(1)+'%';}
}

export class PhotonBlaster {
  static readonly capacity=6;
  static readonly cooldownSeconds=3;
  shots=PhotonBlaster.capacity;
  private preview=0;
  private heat=0;
  private delay=0;
  cooling=0;

  advance(seconds:number){
    this.preview=Math.max(0,this.preview-seconds);
    this.heat=Math.max(0,this.heat-seconds*.45);
    this.delay=Math.max(0,this.delay-seconds);
    this.cooling=Math.max(0,this.cooling-seconds);
  }

  fire(){
    if(this.cooling>0)return 'Cooling';
    if(!this.shots){
      this.preview=3;
      return 'Recharge in Diagnostics';
    }
    if(this.delay>0)return 'Cycling';
    this.shots--;
    this.delay=.22;
    this.heat+=1;
    this.preview=this.shots>1?1.25:2.5;
    if(this.heat>=2.6){
      this.cooling=PhotonBlaster.cooldownSeconds;
      this.heat=0;
      this.preview=this.cooling+.5;
    }
    return '';
  }

  recharge(supplies:SuitSupplies){
    const count=Math.min(PhotonBlaster.capacity-this.shots,Math.floor(supplies.battery/2));
    supplies.battery-=2*count;
    this.shots+=count;
    this.preview=this.cooling;
  }

  get display(){
    return {
      remaining:this.shots,capacity:PhotonBlaster.capacity,
      cooldown:this.cooling/PhotonBlaster.cooldownSeconds,
      preview:this.preview>0
    };
  }

  get flashing(){return this.delay>.08;}

  get reading(){
    if(this.cooling>0)return 'cool '+Math.ceil(this.cooling)+'s';
    return this.shots+'/'+PhotonBlaster.capacity;
  }
}
