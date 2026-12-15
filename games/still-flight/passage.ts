import { Vector3, type Quaternion, type TransformNode } from '@babylonjs/core';

export type Universe='Pelagic'|'Borealis'|'Ember';
export type Region=Universe|'Interstice';
export const systems:Universe[]=['Pelagic','Borealis','Ember'];
export type Gate={center:Vector3,radius:number,destination:Region,white:boolean};
export const entrance:Gate={center:new Vector3(18,0,27),radius:3.17,destination:'Interstice',white:false};
export const exits:Gate[]=systems.map((name,i)=>({
  center:new Vector3((i-1)*10.9,0,i===1?20:17),radius:2.36,destination:name,white:true
}));
export type Passenger={root:TransformNode,velocity:Vector3,spin:Vector3,orientation:Quaternion};
type Motion={position:Vector3,velocity:Vector3};
const inward=[entrance];
export function routes(region:Region){return region==='Interstice'?exits:inward;}

// Acceleration in suit metres per second squared. The outer edge is quiet
// enough that the three practice rings stay at rest. Inside, light and heavy
// objects fall together and the suit cannot brake its way back out.
export function attraction(r:number){
  if(r>=2.29)return 0;
  return Math.min(39,20.65*(1-r/2.29)**2/(r*r+.059));
}

export class Transit {
  region:Region='Pelagic';
  private locations=new Map<Passenger,Region>();
  private caught=new Map<Passenger|'pilot',Gate>();
  private count=0;
  private arrival=0;
  private plunge=0;
  get fade(){return Math.max(this.plunge,this.arrival);}
  get gates(){return routes(this.region);}
  get inTransit(){return this.caught.has('pilot');}
  reset(bodies:Passenger[]){
    for(const c of bodies)c.root.scaling.setAll(1);
    this.locations.clear();this.caught.clear();
    this.count=this.arrival=this.plunge=0;
    this.region='Pelagic';
    for(const c of bodies)this.add(c);
  }
  add(c:Passenger,where=this.region){
    this.locations.set(c,where);
    c.root.setEnabled(where===this.region);
  }
  remove(c:Passenger){
    this.locations.delete(c);
    this.caught.delete(c);
    c.root.setEnabled(false);
  }
  location(c:Passenger){return this.locations.get(c);}
  falling(c:Passenger){return this.caught.has(c);}

  private pull(id:Passenger|'pilot',state:Motion,region:Region,dt:number){
    const locked=this.caught.get(id);
    for(const gate of locked?[locked]:routes(region)){
      const delta=gate.center.subtract(state.position);
      const distance=delta.length(),r=distance/gate.radius;
      if(!locked&&r>=(gate.white?1.46:2.29))continue;
      if(r<=1||locked){
        this.caught.set(id,gate);
        if(id==='pilot')this.plunge=Math.max(this.plunge,Math.min(1,(1-r)/.71)**2);
        if(r<=.29)return gate;
        // Remove sideways velocity progressively after crossing. Very fast
        // tangential passes cannot skip through the far side of a horizon.
        delta.scaleInPlace(1/distance);
        const speed=Math.max(0,Vector3.Dot(state.velocity,delta));
        state.velocity.scaleInPlace(Math.exp(-dt*9));
        const radial=Vector3.Dot(state.velocity,delta);
        state.velocity.addInPlace(delta.scale(Math.min(13,speed+attraction(r)*dt)-radial));
        return;
      }
      const acceleration=gate.white?1.8*((1.46-r)/.46)**2:attraction(r);
      state.velocity.addInPlace(delta.scale(acceleration*dt/distance));
    }
  }

  // Cargo is transferred, never cloned. Leave a clear center lane at
  // arrival and let free objects drift slowly out into the concourse.
  private send(c:Passenger,gate:Gate){
    this.caught.delete(c);
    const i=this.count++,side=i%2===0?-1:1;
    const depth=8.8+Math.floor(i/2)%3*4.2;
    const tier=Math.floor(i/6);
    const y=(tier%2===0?1:-1)*(2.42+Math.floor(tier/2)*4);
    c.root.scaling.setAll(1);
    // Reserve a lower arrival lane for wide artifacts. Their decks would
    // otherwise sit across the paths to the three exits.
    if('radius' in c&&c.radius===0)c.root.position.set(side*5.6,-6.5,depth+3);
    else c.root.position.set(side*depth*.319,y,depth);
    c.velocity.set(side*.023,.009*(i%3-1),.012);
    c.spin.scaleInPlace(.28);
    if(c.spin.length()<.012)c.spin.set(.012,.043,side*.018);
    this.add(c,gate.destination);
  }

  step(dt:number,pilot:Motion,grip:Passenger|undefined):Region|undefined{
    this.arrival=Math.max(0,this.arrival-dt*1.55);
    this.plunge=0;
    let crossing:Gate|undefined;
    for(const [c,where] of this.locations){
      const p=c.root.position;
      if(where!==this.region){
        // Finish a fall already under way even if the pilot gets there first.
        if(!this.caught.has(c)&&!routes(where).some(g=>Vector3.DistanceSquared(p,g.center)<54))continue;
        p.addInPlace(c.velocity.scale(dt));
      }
      if(grip===c)continue;
      const gate=this.pull(c,{position:p,velocity:c.velocity},where,dt);
      if(gate)this.send(c,gate);
      else {
        // The image of loose cargo contracts into the core during transit.
        // Keep its mass and dimensions intact at the destination.
        const horizon=this.caught.get(c);
        if(horizon){
          const r=Vector3.Distance(p,horizon.center)/horizon.radius;
          c.root.scaling.setAll(Math.max(.002,Math.min(1,(r-.29)/.71)));
        }
      }
    }
    if(grip){
      // A rigid pair uses one velocity. The first member to cross commits
      // the pair, even when the player is on the outside of a rotating grip.
      const at=grip.root.position;
      const locked=this.caught.get('pilot')??this.caught.get(grip);
      const gate=locked??this.gates.reduce((a,b)=>
        Vector3.DistanceSquared(at,a.center)<Vector3.DistanceSquared(at,b.center)?a:b);
      if(locked)this.caught.set('pilot',locked);
      const nearest=Vector3.DistanceSquared(pilot.position,gate.center)<Vector3.DistanceSquared(at,gate.center)?pilot.position:at;
      crossing=this.pull('pilot',{position:nearest,velocity:grip.velocity},this.region,dt);
      if(this.inTransit){
        this.caught.set(grip,this.caught.get('pilot')!);
        grip.spin.scaleInPlace(Math.exp(-dt*7));
      }
    }else crossing=this.pull('pilot',pilot,this.region,dt);
    if(!crossing)return;
    this.caught.delete('pilot');
    this.region=crossing.destination;
    if(grip){
      this.caught.delete(grip);
      this.locations.set(grip,this.region);
      grip.root.position.subtractInPlace(pilot.position);
      grip.velocity.setAll(0);grip.spin.setAll(0);
    }
    for(const [c,where] of this.locations)c.root.setEnabled(where===this.region);
    pilot.position.setAll(0);pilot.velocity.setAll(0);
    this.arrival=1;this.plunge=0;
    return this.region;
  }
}
