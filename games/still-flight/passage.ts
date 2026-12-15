import { Vector3, type Quaternion, type TransformNode } from '@babylonjs/core';

export type Universe='Pelagic'|'Borealis'|'Ember';
export type Region=Universe|'Interstice';
export const systems:Universe[]=['Pelagic','Borealis','Ember'];
export type Gate={center:Vector3,radius:number,destination:Region,white:boolean};
export const entrance:Gate={center:new Vector3(0,0,600),radius:12,destination:'Interstice',white:false};
export const localEntrance:Gate={center:new Vector3(63,0,94.5),radius:3.17,destination:'Interstice',white:false};
export const exits:Gate[]=systems.map((name,i)=>({
  center:new Vector3((i-1)*10.9,0,i===1?20:17),radius:2.36,destination:name,white:true
}));
export type Passenger={root:TransformNode,velocity:Vector3,spin:Vector3,orientation:Quaternion};
type Motion={position:Vector3,velocity:Vector3};
const inward=[entrance],local=[localEntrance];
export function routes(region:Region){return region==='Interstice'?exits:region==='Pelagic'?inward:local;}

// Distances for the field are multiples of the visible horizon radius.
// Keep the starting area quiet. Only the outermost four radii fade in.
export const suitAcceleration=1.2;
export const balanceRadius=7;
const fullField=24,fieldEdge=28;
const reach=(g:Gate)=>g.radius*(g.white?1.46:fieldEdge);
function fieldWeight(r:number){
  if(r<=fullField)return 1;
  if(r>=fieldEdge)return 0;
  const t=(fieldEdge-r)/(fieldEdge-fullField);
  return t*t*(3-2*t);
}
export function attraction(r:number){
  // Limit acceleration only inside the horizon, during the transition.
  return fieldWeight(r)*suitAcceleration*(balanceRadius/Math.max(.8,r))**2;
}

// Compare the same point of a coupled pair that receives the gravity impulse.
function nearer(gate:Gate,pilot:Vector3,grip?:Passenger){
  const other=grip?.root.position;
  return other&&Vector3.DistanceSquared(other,gate.center)<Vector3.DistanceSquared(pilot,gate.center)?other:pilot;
}

// Normal stabilization is intentionally forgiving. In a gravity well the
// jets must spend their real acceleration budget, just like manual reverse.
export function stabilize(gate:Gate,pilot:Motion,grip:Passenger|undefined,response:number,dt:number){
  const v=grip?.velocity??pilot.velocity;
  const speed=v.length();
  if(!speed)return;
  const damping=1-Math.exp(-dt*1.8*response);
  const weight=gate.white?0:fieldWeight(Vector3.Distance(gate.center,nearer(gate,pilot.position,grip))/gate.radius);
  const limited=Math.min(damping,suitAcceleration*response*dt/speed);
  v.scaleInPlace(1-damping+(damping-limited)*weight);
}

export type GravityRisk='clear'|'approach'|'pull'|'closing'|'overload'|'loaded';
export function gravityRisk(gate:Gate,pilot:Motion,grip?:Passenger,response=1):GravityRisk{
  if(gate.white)return 'clear';
  const path=gate.center.subtract(nearer(gate,pilot.position,grip));
  const distance=path.length(),r=distance/gate.radius;
  const g=attraction(r),available=suitAcceleration*response;
  if(g>=available)return grip&&g<suitAcceleration?'loaded':'overload';
  const v=grip?.velocity??pilot.velocity;
  const closing=Vector3.Dot(path,v)/distance;
  // Project five seconds of coasting. A fast crossing needs advance notice,
  // but a tangential pass or a retreat should not trigger a course alarm.
  if(closing>0){
    const limit=gate.radius*balanceRadius/Math.sqrt(response);
    const speed2=v.lengthSquared();
    const closest=closing*distance/speed2;
    const miss2=path.subtract(v.scale(closest)).lengthSquared();
    if(miss2<=limit*limit){
      // Work against gravity to stop before the balance point. A slow,
      // loaded approach may need more than five seconds of braking.
      const stopSpeed=Math.sqrt(2*available/distance)*(distance-limit);
      if(r<=fullField&&closing>stopSpeed)return 'closing';
      const seconds=closest-Math.sqrt((limit*limit-miss2)/speed2);
      if(seconds<=5&&g<available*.18)return 'approach';
    }
  }
  return g>=available*.18&&closing>=-.01?'pull':'clear';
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
      if(!locked&&distance>=reach(gate))continue;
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
        const inwardSpeed=gate.white?Math.min(Math.max(13,speed),speed+13*dt):speed+attraction(r)*dt;
        state.velocity.addInPlace(delta.scale(inwardSpeed-radial));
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
    if('radius' in c&&c.radius===0)c.root.position.set(side*17,-21,depth+3);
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
        if(!this.caught.has(c)&&!routes(where).some(g=>Vector3.DistanceSquared(p,g.center)<reach(g)**2))continue;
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
      const nearest=nearer(gate,pilot.position,grip);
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
