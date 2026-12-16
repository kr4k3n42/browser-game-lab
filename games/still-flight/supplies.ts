export class SuitSupplies {
  oxygen=100;
  battery=100;
  water=100;

  advance(seconds:number,integrity:number){
    if(integrity<100){
      const leakPerSecond=.15+1.85*(1-integrity/100);
      this.oxygen=Math.max(0,this.oxygen-seconds*leakPerSecond);
    }
    this.water=Math.max(0,this.water-seconds/240);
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

  fire(supplies:SuitSupplies){
    if(this.cooling>0)return 'Cooling';
    if(!this.shots||supplies.battery<2){
      this.preview=3;
      return 'Recharge in Diagnostics';
    }
    if(this.delay>0)return 'Cycling';
    this.shots--;
    supplies.battery-=2;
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

  recharge(){
    this.shots=PhotonBlaster.capacity;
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
