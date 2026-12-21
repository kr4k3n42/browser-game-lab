// All damage is in helmet space. A fixed seed lets the same crystals grow
// and thaw without sliding across the glass when the pilot turns.
type Brush = CanvasRenderingContext2D;
type Point = [number,number];
function noise(seed:number){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}

function frost(ctx:Brush,w:number,h:number,rx:number,ry:number,level:number){
  const random=noise(307),unit=Math.min(w,h),scale=unit/700;
  const maxDepth=unit*(.025+.21*level);
  const crystal=(length:number,width:number,angle:number)=>{
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-width,0);ctx.lineTo(0,length);ctx.lineTo(width,0);
    // Sixfold branches on a tapered, translucent spine.
    for(let k=1;k<9;k++){
      const y=length*k/10;
      for(const side of [-1,1]){
        const d=length*(.09+random()*.2)*(1-k/13);
        const x=side*d*.86,tip=y+d*.5;
        ctx.moveTo(0,y-width);ctx.lineTo(x,tip);ctx.lineTo(0,y+width*.55);
        ctx.moveTo(x*.44,y+d*.22);
        ctx.lineTo(x*.44,y+d*.59);
        ctx.lineTo(x*.56,y+d*.28);
        ctx.moveTo(x*.65,y+d*.325);
        ctx.lineTo(x*.95,y+d*.31);
        ctx.lineTo(x*.61,y+d*.27);
      }
    }
    ctx.fill();ctx.restore();
  };
  // Each side continues through the next elliptical corner. Local +Y
  // always points inward, including on wide and landscape displays.
  for(let side=0;side<4;side++){
    ctx.save();
    ctx.translate(side===1||side===2?w:0,side>=2?h:0);
    ctx.rotate(side*Math.PI/2);
    const a=side%2?ry:rx,b=side%2?rx:ry,span=side%2?h:w;
    const line=span-2*a,arc=Math.PI*(a+b)/4;
    const count=Math.ceil((line+arc)/(6.5*scale));
    for(let i=0;i<count;i++){
      const pos=(i+.7*random())*(line+arc)/count;
      const theta=Math.max(0,pos-line)/arc*Math.PI/2;
      ctx.save();
      ctx.translate(Math.min(a+pos,span-a)+a*Math.sin(theta),b*(1-Math.cos(theta)));
      ctx.rotate(Math.atan2(b*Math.sin(theta),a*Math.cos(theta)));
      const clump=.63+.17*Math.cos(i*.19+side)+.13*Math.sin(i*.41)+.07*Math.sin(i*.84);
      const length=maxDepth*clump*(.5+.63*random());
      const alpha=Math.min(1,level*4)*(.48+.52*random());
      // Pale, cloudy frost at the gasket with occasional longer ice ferns.
      ctx.globalAlpha=alpha;
      const mist=ctx.createRadialGradient(0,0,0,0,0,length*.68);
      mist.addColorStop(0,'#a5d6eff0');mist.addColorStop(.42,'#86b6d83b');mist.addColorStop(1,'#6590be00');
      ctx.save();ctx.scale(13*scale/length,1);ctx.fillStyle=mist;
      ctx.fillRect(-length,-scale,2*length,length);ctx.restore();
      ctx.fillStyle='#bde6f852';
      ctx.beginPath();
      ctx.moveTo(-10*scale,0);ctx.lineTo((random()-.5)*22*scale,length*.5);
      ctx.lineTo(9*scale,0);ctx.fill();
      ctx.fillStyle=random()<.5?'#def7fff0':'#96cde4cf';
      crystal(length*(.4+.64*random()),scale*(.4+random()*.92),random()-.5);
      ctx.fillStyle='#e6faffc4';
      crystal(length*.45,scale*.66,random()*1.7-.85);
      for(let k=0;k<10;k++){
        const y=length*random(),size=scale*(.4+random()*1.55);
        ctx.globalAlpha=alpha*(1-y/length);
        ctx.fillRect((random()-.5)*20*scale,y,size,size);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

function fracture(ctx:Brush,w:number,h:number){
  const random=noise(111),s=Math.min(w,h);
  const origin:Point=[w*.845,h*.38];
  function split(from:Point,angle:number,length:number,depth:number){
    const path:Point[]=[from];
    for(let k=1;k<=8;k++){
      const [x,y]=path[k-1],a=angle+(random()-.5)*.72;
      path.push([x+Math.cos(a)*length/8,y+Math.sin(a)*length/8]);
      if(depth>0&&(k===2||k===5)){
        split(path[k],a+(random()<.5?-1:1)*(.48+random()*.76),length*(.16+random()*.29),depth-1);
      }
    }
    // Shadow on one lip, a sharp reflected edge on the other.
    for(const highlight of [false,true]){
      ctx.strokeStyle=highlight?'#ecfcff':'#030914';
      const width=(1+depth*.52)*Math.max(.6,s/800);
      const offset=highlight?-width*.45:0;
      for(let k=1;k<path.length;k++){
        ctx.globalAlpha=(.44+.48*random())*(1-k*.077);
        ctx.lineWidth=width*(highlight?.58:1.35)*(1-k*.085);
        ctx.beginPath();ctx.moveTo(path[k-1][0]+offset,path[k-1][1]);
        ctx.lineTo(path[k][0]+offset,path[k][1]);ctx.stroke();
      }
    }
  }
  for(let i=0;i<9;i++)split(origin,i*Math.PI*2/9+random()*.42,s*(.105+random()*.24),2);
  for(let i=0;i<36;i++)split(origin,random()*Math.PI*2,s*random()*.046,0);
  ctx.globalAlpha=1;
}

function paintGlass(ctx:Brush,w:number,h:number,border:number,level:number,cracked:boolean){
  ctx.clearRect(0,0,w,h);
  const radius=(size:number)=>Math.max(1,.2*(size+2*border)-border);
  if(level>0)frost(ctx,w,h,radius(w),radius(h),level);
  if(cracked)fracture(ctx,w,h);
}

// Normalized radii for a soft, contracting field of vision.
function tunnel(loss:number){
  return {clear:Math.max(0,1-loss*1.22),edge:1.35-1.22*loss,opacity:Math.min(1,loss*3),
    black:Math.min(1,Math.max(0,(loss-.81)/.19))**2};
}

export function createVisor(helmet:HTMLElement){
  const ice=document.querySelector<HTMLCanvasElement>('#visor-ice')!;
  const reflection=document.querySelector<HTMLCanvasElement>('#visor-light')!;
  const shade=document.querySelector<HTMLElement>('#hypoxia')!;
  let texture='',tint='',previousLoss=-1;
  window.addEventListener('resize',()=>{texture='';});
  function updateVision(bloodOxygen:number){
    const loss=Math.round((100-bloodOxygen)*10)/1000;
    if(loss!==previousLoss){
      previousLoss=loss;
      const {clear,edge,opacity,black}=tunnel(loss);
      shade.style.opacity=String(opacity);
      shade.style.background='radial-gradient(ellipse farthest-corner, rgba(0,0,0,'+black+') '+clear*100+'%, #000 '+edge*100+'%)';
    }
  }
  function updateVisor(frostLevel:number,cracked:boolean,light:{r:number;g:number;b:number;a:number}){
    // Cache the geometry. Only the strength of its reflection pulses.
    const level=Math.round(frostLevel*64)/64;
    const key=level||cracked?level+'/'+cracked:'clear';
    if(key!==texture){
      texture=key;tint='';
      ice.hidden=reflection.hidden=key==='clear';
      if(!ice.hidden){
        const w=helmet.clientWidth,h=helmet.clientHeight;
        if(w<1||h<1){texture='';return;}
        const density=Math.min(devicePixelRatio,1.6,Math.sqrt(2600000/(w*h)));
        ice.width=reflection.width=Math.round(w*density);
        ice.height=reflection.height=Math.round(h*density);
        const ctx=ice.getContext('2d')!;
        ctx.scale(density,density);
        paintGlass(ctx,w,h,helmet.clientLeft,level,cracked);
      }
    }
    if(ice.hidden)return;
    if(light.a===0){reflection.style.opacity='0';return;}
    const color='rgb('+[light.r,light.g,light.b].map(v=>Math.round(v*255)).join(',')+')';
    if(tint!==color){
      tint=color;
      const ctx=reflection.getContext('2d')!;
      ctx.globalCompositeOperation='copy';
      ctx.drawImage(ice,0,0);
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle=tint;
      ctx.fillRect(0,0,ice.width,ice.height);
    }
    reflection.style.opacity=String(Math.min(.81,light.a));
  }
  return {updateVisor,updateVision};
}
