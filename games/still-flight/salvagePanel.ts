import { duration, type LockerStock, type SuitSupplies, type Transfer } from './supplies.ts';

export function createSalvagePanel(suit:SuitSupplies,getSeal:()=>{percent:number},getStock:()=>LockerStock|undefined){
  const panel=document.createElement('section');
  panel.id='salvage-console';panel.hidden=true;
  panel.setAttribute('aria-label','Left gauntlet service controls');
  panel.innerHTML='<header>LEFT GAUNTLET · SERVICE PORT</header><p>Our fitting. Our release marks. I have no record of this vessel.</p><div class="locker-actions"><button data-patch></button><button data-air></button><button data-cell></button><button data-stow>4 · Stow supplies</button></div><small data-pack></small>';
  document.body.append(panel);
  const patch=panel.querySelector<HTMLButtonElement>('[data-patch]')!;
  const air=panel.querySelector<HTMLButtonElement>('[data-air]')!;
  const cell=panel.querySelector<HTMLButtonElement>('[data-cell]')!;
  const stow=panel.querySelector<HTMLButtonElement>('[data-stow]')!;
  const pack=panel.querySelector<HTMLElement>('[data-pack]')!;
  let line:Transfer|undefined;
  let connected:LockerStock|undefined;
  function disconnect(){line=undefined;connected=undefined;panel.hidden=true;}
  function action(code:string){
    const stock=getStock();
    if(!stock||panel.hidden||stock!==connected)return;
    if(code==='Digit1'){
      if(suit.patches&&getSeal().percent<100)suit.patch(getSeal());
      else suit.takePatch(stock);
    }else if(code==='Digit4'){
      line=undefined;
      suit.stow(stock);
    }else{
      const kind=code==='Digit2'?'oxygen':'battery';
      if(line===kind)line=undefined;
      else if(stock[kind]>0&&suit[kind]<100)line=kind;
    }
  }
  patch.onclick=()=>action('Digit1');air.onclick=()=>action('Digit2');cell.onclick=()=>action('Digit3');
  stow.onclick=()=>action('Digit4');
  function update(dt:number){
    const stock=getStock();
    if(!stock){disconnect();return;}
    if(stock!==connected){line=undefined;connected=stock;}
    panel.hidden=false;
    stow.disabled=!(stock.patches||stock.oxygen>0&&suit.spare.oxygen<100||stock.battery>0&&suit.spare.battery<100);
    pack.textContent='Suit pack · Air '+Math.round(suit.spare.oxygen)+'% · Cell '+Math.round(suit.spare.battery)+'% · Patches '+suit.patches;
    if(line){
      suit.transfer(stock,line,dt);
      if(stock[line]<=0||suit[line]>=100)line=undefined;
    }
    const apply=suit.patches>0&&getSeal().percent<100;
    patch.disabled=!apply&&!stock.patches;
    const patchLabel=apply?'1 · Apply patch':stock.patches?'1 · Take patch':'Cassette empty';
    if(patch.textContent!==patchLabel)patch.textContent=patchLabel;
    function reading(button:HTMLButtonElement,kind:Transfer,label:string,key:string){
      const active=line===kind;
      button.disabled=!active&&(stock![kind]<=0||suit[kind]>=100);
      button.setAttribute('aria-pressed',String(active));
      const caption=key+' · '+(active?'Disconnect ': 'Connect ')+label+' · '+Math.ceil(stock![kind])+' → '+Math.floor(suit[kind])+'%';
      if(button.textContent!==caption)button.textContent=caption;
    }
    reading(air,'oxygen','air','2');reading(cell,'battery','cell','3');
  }
  return {update,action,disconnect,get transferring(){return line;}};
}

export function lifeReading(suit:SuitSupplies,rate:number){
  if(suit.oxygen===0)return 'RESERVE · '+duration(suit.reserve);
  return suit.oxygenDisplay+(rate>0?' ↓ · '+duration(suit.oxygen/rate)+' to reserve':' · sealed');
}
