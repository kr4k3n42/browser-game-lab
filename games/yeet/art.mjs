// Custom lettering, an animated phone sprite and small skyline details.
const navy='#101333',cream='#fffdee',gold='#ffdb27';
const tau=Math.PI*2;
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
export function makeLogo(el) {
  const E='M0 0H17V5H7V8H15V13H7V16H17V22H0Z';
  const letters=[
    [0,'M0 0H7V6H9V9H11V6H13V0H20V8H18V11H16V14H14V22H6V14H4V11H2V8H0Z'],
    [22,E],[41,E],[60,'M0 0H20V6H14V22H6V6H0Z'],
    [82,'M0 0H10V6H9V10H8V14H2V10H1V6H0ZM1 16H9V22H1Z']
  ];
  const glyphs=letters.map(([x,d])=>'<path transform="translate('+x+')" d="'+d+'"/>').join('');
  el.innerHTML='<defs><g id="glyphs">'+glyphs+'</g><clipPath id="inside">'+glyphs+'</clipPath>'+
   '<linearGradient id="sun" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffef47"/><stop offset=".45" stop-color="#ffde26"/><stop offset=".46" stop-color="#ffcb19"/><stop offset="1" stop-color="#ffb119"/></linearGradient></defs>'+
   '<g transform="rotate(-5 55 19) translate(11 4) skewX(-9)" stroke-linejoin="miter">'+
   '<g fill="#111238" stroke="#111238" stroke-width="4"><use href="#glyphs" y="4.8" x="1.2"/><use href="#glyphs" y="3.3" x=".9"/><use href="#glyphs" y="1"/><use href="#glyphs"/></g>'+
   '<use href="#glyphs" fill="#d93931" stroke="#d93931" stroke-width=".4" y="3.6" x=".45"/>'+
   '<use href="#glyphs" fill="#ff8023" stroke="#ff8023" stroke-width=".4" y="2"/>'+
   '<use href="#glyphs" fill="url(#sun)" stroke="#111238" stroke-width="1.25"/>'+
   '<g clip-path="url(#inside)"><path fill="#fffbbb" d="M0 .75h93V2.5H0zM1 2h1.4v3H1zm22 0h1.5v3H23zm19 0h1.5v3H42zm19 0h1.5v2H61zm22 0h1.5v3H83zM83 16.8h9v1.4h-9z"/>'+
   '<path fill="#fff281" d="M29 8.8h7v1.1h-7zm0 8h9V18h-9zm19-8h7v1.1h-7zm0 8h9V18h-9z"/><path fill="#ff9224" d="M0 19.6h94v1.6H0z"/></g></g>';
}
function pixelPhone(type){
 const tex=document.createElement('canvas');tex.width=46;tex.height=78;
 const c=tex.getContext('2d');
 function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function cut(x,y,w,h,a,col){
   r(x+a,y,w-2*a,h,col);r(x,y+a,w,h-2*a,col);
   for(let k=1;k<a;k++)r(x+k,y+a-k,w-k*2,h-2*(a-k),col);
 }
 cut(0,4,44,74,6,navy);cut(1,2,44,75,6,navy);cut(2,0,44,75,6,navy);
 cut(2,4,41,72,5,'#475996');cut(3,3,41,72,5,'#8799cd');
 r(2,22,2,13,'#ccd8ff');r(2,43,2,24,'#253563');r(4,70,2,3,'#4e518d');
 r(11,74,11,2,'#bceaff');r(31,74,6,2,'#212957');
 cut(4,2,40,71,5,'#f2faff');cut(5,3,39,70,4,'#9baedf');
 cut(5,4,38,68,4,'#161934');cut(6,4,37,67,4,'#303557');cut(7,5,35,65,3,'#0c1027');
 r(1,17,2,6,navy);r(0,26,3,9,navy);r(0,37,3,8,navy);r(44,23,2,11,navy);
 r(2,18,1,4,'#b7c9fe');r(1,27,1,6,'#c6d1ff');r(1,38,1,5,'#c6d1ff');
 const ok=type==='saved',broken=type==='broken';
 const bg=ok?['#60ffb8','#21e1ac','#0abd9d','#00838b']:['#ff7f65','#ff534f','#ff3948','#d41949'];
 cut(8,6,33,63,3,bg[1]);
 r(8,26,33,38,bg[2]);cut(8,51,33,18,3,bg[3]);r(8,51,33,5,bg[3]);
 for(let i=0;i<16;i++){
  r(9+i*2,25-i,2,5,bg[1]);r(9+i*2,58-i,2,6,bg[2]);
  r(9+i*2,26-i,2,6,'#ffffff26');r(9+i*2,35-i,2,2,'#ffffff22');
 }
 r(10,7,7,1,bg[0]);r(9,9,1,8,bg[0]);r(39,11,1,40,'#ffffff28');
 cut(17,7,15,4,2,'#12152e');r(28,8,2,2,'#314078');r(29,8,1,1,'#7692ef');
 cut(17,65,15,2,1,'#fff4ea');
 if(!ok){
   const skull=[
   '       ############       ',
   '     ###..........###     ',
   '   ###..............###   ',
   '  ##..................##  ',
   ' ##....................## ',
   ' #......................# ',
   '##......................##',
   '#....##...##..##...##....#',
   '#....###.###..###.###....#',
   '#.....#####....#####.....#',
   '#......###......###......#',
   '#.....#####....#####.....#',
   '#....###.###..###.###....#',
   '##...##...##..##...##...##',
   ' #..........##..........# ',
   ' ##........####........## ',
   '  ####..............####  ',
   '     ##............##     ',
   '      #...#....#...#      ',
   '      #...#....#...#      ',
   '      ##############      '];
   for(let s=1;s>=0;s--)skull.forEach((row,j)=>[...row].forEach((pix,i)=>{
     if(pix!==' ') r(i+12,j+27+s*2,1,1,s?'#a8114180':pix==='#'?navy:j>15?'#ffeac6':cream);
   }));
 }else{
   for(let i=0;i<2;i++){let x=14+i*13;r(x,31,8,3,navy);r(x+2,29,4,2,navy);r(x,34,2,1,navy);r(x+6,34,2,1,navy)}
   r(16,39,17,3,navy);r(18,41,13,4,navy);r(20,45,9,2,navy);r(20,41,9,1,cream);r(13,37,5,2,'#ff7896');r(31,37,5,2,'#ff7896');
 }
 if(broken){
  c.lineWidth=1.5;c.lineJoin='miter';
  for(const path of ['M7 16L17 25L16 30L22 34L26 47L34 51L31 56L39 68','M40 9L30 24L32 28L22 34L10 46L12 55L6 60','M26 47L20 53L21 62L16 70','M40 40L31 38L22 34L17 13L13 6','M17 25L8 27','M32 28L42 27','M16 30L8 40']){
    c.strokeStyle='#221536';c.stroke(new Path2D(path));c.translate(1,0);c.strokeStyle='#fffaff';c.lineWidth=.65;c.stroke(new Path2D(path));c.translate(-1,0);c.lineWidth=1.5;
  }
 }
 return tex;
}
function spark(c,x,y,n,a,color){
 c.save();c.globalAlpha=a;c.fillStyle=color;
 const u=n/8;
 c.translate(Math.round(x),Math.round(y));c.fillRect(-u,-4*u,2*u,8*u);c.fillRect(-4*u,-u,8*u,2*u);c.fillRect(-2*u,-2*u,4*u,4*u);c.fillStyle='#ffffef';c.fillRect(-u,-u,2*u,2*u);c.restore();
}
const sprites={normal:pixelPhone(),broken:pixelPhone('broken'),saved:pixelPhone('saved')};
export function phone(c,x,y,h,angle=0,type='normal',alpha=1){
 c.save();c.imageSmoothingEnabled=false;c.globalAlpha=alpha;
 c.translate(x,y);c.rotate(angle);c.scale(h/78,h/78);c.drawImage(sprites[type],-23,-39);c.restore();
}
function floatPhone(c,x,y,h,t){
 const f=lowMotion?0:Math.sin(t*2.65);
 const v=y+f*h*.044;
 c.save();c.translate(x,v);
 // A short fan of streaks travels with the phone.
 c.save();c.rotate(.385);c.scale(h/100,h/100);
 for(const [sx,sy,w,len] of [[-37,6,2,39],[-44,26,1.7,14],[-25,46,3,26],[-13,55,1.6,24],[8,56,2,9],[30,36,2.3,23],[34,10,1.6,16]]){
   c.fillStyle='#f9ffffed';c.fillRect(sx,sy,w,len+f*3);
 }
 c.restore();
 const sparkles=[[-.64,-.26,.132,0],[-.49,-.42,.06,1.5],[.66,.27,.14,1],[.79,.16,.06,2],[-.81,.25,.073,.3],[.5,-.5,.07,.3]];
 for(const [u,w,s,p] of sparkles)spark(c,u*h,w*h,s*h*(1+(lowMotion?0:.17*Math.sin(t*4+p*5))),1,p===0||p===1?'#ffe12f':'#fffef7');
 phone(c,0,0,h,.38+f*.05);
 c.restore();
}
function bird(c,x,y,z,p){
 c.save();c.translate(x,y);c.scale(z,z);
 c.fillStyle='#24325c';const raised=Math.sin(p)>.35,low=Math.sin(p)<-.35;
 c.fillRect(-4,-1,8,2);c.fillRect(3,-2,3,2);
 for(const dx of [-1,1]){
  for(let i=0;i<3;i++) c.fillRect((i*3+2)*dx-1,-2+(raised?-i-1:low?i+1:0),3,2);
 }
 c.fillStyle='#fffdf4';c.fillRect(-3,-1,6,1);c.fillRect(3,-2,2,1);c.restore();
}
function target(c,x,y,h,hot,late,shrink){
 const w=Math.min(innerWidth*.77,h*2.35),z=h*.44;
 c.save();c.translate(x,y);
 const col=late?'#ffdf30':hot?'#65ff9b':'#f6fffe';
 c.fillStyle=hot?'#62fb95a1':'#132f634a';c.fillRect(-w/2,-z/2,w,z);
 for(const m of [-1,1]){
  c.save();c.scale(m,1);
  for(const dy of [-1,1]){
   c.save();c.scale(1,dy);
   c.fillStyle=navy;c.fillRect(-w/2-6,-z/2-6,30,z*.082+7);c.fillRect(-w/2-6,-z/2,10,z*.37);
   c.fillStyle=col;c.fillRect(-w/2-3,-z/2-3,24,z*.082+1);c.fillRect(-w/2-3,-z/2,4,z*.37-3);
   c.restore();
  }
  for(let i=0;i<4;i++){
   c.fillStyle=hot?navy:'#fff';c.fillRect(-w*.45+w*.065*i,-2,w*.038,4);
  }
  c.restore();
 }
 if(shrink!==undefined){
  c.fillStyle=navy;c.fillRect(-w*.48,z/2+10,w*.96,11);
  c.fillStyle=col;c.fillRect(-w*.48+3,z/2+13,(w*.96-6)*shrink,5);
 }
 c.restore();
}
export class Stage{
 constructor(canvas,bg){
  this.canvas=canvas;this.c=canvas.getContext('2d');this.bg=bg;this.bits=[];
  this.resize();addEventListener('resize',()=>this.resize());
 }
 resize(){
   const d=Math.min(devicePixelRatio||1,2);
   this.W=this.canvas.clientWidth;this.H=this.canvas.clientHeight;
   this.canvas.width=Math.round(this.W*d);this.canvas.height=Math.round(this.H*d);
   this.c.setTransform(d,0,0,d,0,0);
 }
 burst(bad=false,big=false){
   const {W,H}=this;
   for(let i=0;i<(lowMotion?5:big?96:38);i++){
     const a=tau*Math.random(),v=(.1+Math.random()*.66)*H;
     this.bits.push({x:W/2,y:H*.60,vx:v*Math.cos(a),vy:v*Math.sin(a)-H*.4,ttl:.65+Math.random()*.74,born:performance.now(),sz:H*(.005+.012*Math.random()),spin:Math.random()*6,col:(bad?['#ff4658','#b7fbff','#fff','#1e2a67']:['#ffdf24','#ff5656','#fff','#00ff95','#71efff'])[i% (bad?4:5)]});
   }
 }
 draw(time,s){
   const {W,H,c}=this,x=W/2,t=time*.001,portrait=W/H<.75;
   c.clearRect(0,0,W,H);
   const off=lowMotion?0:(s.lift||0)*.32*H;
   const pos='translate3d(0,'+Math.round(off)+'px,0)';
   if(this.bg.style.transform!==pos)this.bg.style.transform=pos;
   const u=Math.min(H*.00165,W*.0026);
   if(!lowMotion)for(let i=0;i<3;i++){
     const px=(W*.22+t*W*.017-i*24*u)%(W+100)-50;
     bird(c,px,H*.41+off+Math.sin(t*.9+i*2)*7+(i===0?0:i===1?-17:18)*u,u*(i===0?1.2:.9),t*4+i*2);
   }
   const handset=Math.min(H*.221,W*.395);
   if(s.state==='home'){
     floatPhone(c,x,H*(portrait?.497:.534),handset,t);
   } else if(s.state==='ready'){
     const y=.598*H;
     target(c,x,y,handset,false,false);
     phone(c,x,y+(lowMotion?0:Math.sin(t*3)*5)+(s.power||0)*18,handset*.88,Math.sin(t*2)*.049);
   } else if(s.state==='flight'||s.state==='impact'){
     const h=handset*(.83-.29*Math.max(0,s.alt));
     const apex=H*(portrait?.302:.258),ground=H*.598,margin=handset*.22;
     let y=ground-(ground-apex)*s.alt;
     // Ease the last few feet into slow motion. The phone's center enters and
     // exits the green brackets at the exact limits of the scoring interval.
     if(s.state==='flight'&&s.progress>.5){
       const fall=Math.min(1,(s.progress-.5)/(.5-s.zone/s.seconds));
       y=s.hot?ground+margin*s.delta/s.zone:apex+(ground-margin-apex)*fall*fall;
     }
     const arc=Math.sin(s.progress*tau)*(portrait?.046:.06)*Math.min(W,H);
     if(s.state==='flight')target(c,x,H*.598,handset,s.hot,s.late,s.hot?s.remaining:undefined);
     if(!lowMotion && s.alt>.12){
      for(let i=0;i<26;i++){
       const sx=((i*137+30)%997)/997*W;
       if(Math.abs(sx-x)<h*.55)continue;
       c.fillStyle='rgba(255,255,255,'+((i%4+1)*.105)+')';
       c.fillRect(sx,((500+i*.137+t*(s.progress<.5?.91:-.91))%1)*H,1+i%3,9+i%5*7);
      }
     }
     if(s.visible!==false)phone(c,x+arc,y,h,lowMotion?0:s.theta,s.sprite||'normal');
     if(s.cracks&&!lowMotion){
       c.save();c.translate(x,H*.60);c.globalAlpha=.78;
       for(let i=0;i<13;i++){
         const a=i*tau/13+.18*Math.sin(i*33);
         c.save();c.rotate(a);c.beginPath();c.moveTo(0,0);
         for(let j=1;j<10;j++){
           const u=j*.071*H*s.cracks,v=Math.sin(i*3+j*15)*u*.092;
           c.lineTo(u,v);
           if((j+i)%4===0){c.lineTo(u+H*.032,v+H*.048);c.lineTo(u+H*.10,v+H*.068);c.moveTo(u,v)}
         }
         c.strokeStyle=navy;c.lineWidth=3;c.stroke();c.translate(0,-1.5);c.strokeStyle='#ecfdff';c.lineWidth=1.45;c.stroke();c.restore();
       }
       c.restore();
     }
     if(s.flash){c.fillStyle='rgba(255,255,255,'+s.flash+')';c.fillRect(0,0,W,H)}
   } else if(s.state==='result'){
     const win=s.sprite!=='broken';
     phone(c,x,H*.436,Math.min(H*.184,W*.302),(win?.18:-.26)+(lowMotion?0:.047*Math.sin(t*3)),s.sprite);
     if(win)for(let i=0;i<4;i++)spark(c,x+H*.106*(i%2?1:-1),H*(i>1?.48:.394),H*(.017+.004*Math.sin(t*5+i)),1,i%3?cream:gold);
   }
   this.bits=this.bits.filter(o=>time-o.born<o.ttl*1000);
   for(const b of this.bits){
     const dt=(time-b.born)*.001;
     c.save();c.translate(b.x+b.vx*dt,b.y+b.vy*dt+H*dt*dt*.79);c.rotate(dt*12+b.spin);c.globalAlpha=Math.max(0,Math.min(1,(b.ttl-dt)*3));c.fillStyle=b.col;c.fillRect(0,0,b.sz*.65,b.sz*1.25);c.restore();
   }
 }
}
