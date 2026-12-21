import {Gestures} from './gestures.mjs';
let pending;
export function loadModel(){
 if(!pending)pending=(async()=>{
    const {FilesetResolver,HandLandmarker}=await import('./tracking/vision_bundle.mjs');
    const dir = new URL('./tracking',self.location.href).href;
    const files = await FilesetResolver.forVisionTasks(dir);
    return await HandLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:dir+'/hand_landmarker.task',delegate:'CPU'},
      runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.52,minTrackingConfidence:.48,minHandPresenceConfidence:.5
    });
 })().catch(e=>{pending=null;throw e});
 return pending;
}
const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]];
function overlay(c,h,s){
 c.clearRect(0,0,320,240);if(!h)return;
 c.lineWidth=3;c.lineJoin='round';c.lineCap='round';
 c.strokeStyle=s.armed||s.fist?'#56ff97':'#ffe354';
 c.beginPath();
 for(const chain of edges)chain.forEach((i,j)=>c[j===0?'moveTo':'lineTo'](h[i].x*320,h[i].y*240));
 c.stroke();
 for(const p of h){c.fillStyle='#111537';c.fillRect(p.x*320-4,p.y*240-4,8,8);c.fillStyle='white';c.fillRect(p.x*320-2.5,p.y*240-2.5,5,5)}
}
export class Camera{
 constructor(video,canvas,onFail){
  this.video=video;this.c=canvas.getContext('2d');this.g=new Gestures();this.onFail=onFail;this.token=0;
  this.buffer=document.createElement('canvas');this.buffer.width=384;this.buffer.height=288;
  this.thumb=this.buffer.getContext('2d',{alpha:false});
 }
 async start(){
   this.stop();
   const token=this.token;
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('unavailable');
   const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user',frameRate:{ideal:30}},audio:false});
   if(this.token!==token){stream.getTracks().forEach(t=>t.stop());return false}
   this.stream=stream;this.video.srcObject=stream;
   const lost=()=>{if(this.token===token)this.onFail(new Error('lost'))};
   stream.getVideoTracks()[0].addEventListener('ended',lost,{once:true});
   await Promise.all([this.video.play(),this.configure(token)]);
   if(this.token!==token)return false;
   this.active=true;this.lastVideo=-1;this.latency=0;this.rate=33;this.previous=0;this.fistAt=null;
   this.readTimer=setInterval(()=>this.pump(token),33);
   return true;
 }
 async configure(token){
   if(globalThis.Worker&&globalThis.OffscreenCanvas&&globalThis.createImageBitmap){
     try{
      const w=this.worker=new Worker(new URL('track-worker.js',document.baseURI));
      await new Promise((resolve,reject)=>{
        this.reject=reject;
        const fail=e=>{if(token!==this.token)return;if(this.active)this.useMain(token);else reject(e)};
        w.onmessage=({data})=>{
         if(data.error)return fail(new Error(data.error));
         if(data.ready)resolve();
         else if(token===this.token)this.receive(data.hand,data.time);
        };
        w.onerror=fail;w.postMessage({init:true});
      });
      this.reject=null;return;
     }catch(e){if(token!==this.token)return}
   }
   await this.useMain(token);
 }
 async useMain(token){
   this.worker?.terminate();this.worker=null;
   try{
    const main=await loadModel();if(token!==this.token)return;
    this.main=main;this.busy=false;
   }catch(e){if(this.active&&token===this.token)this.onFail(e);else throw e}
 }
 stop(){
   this.token++;this.active=false;this.g.reset();
   this.reject?.(new Error('stopped'));this.reject=null;
   this.worker?.terminate();this.worker=null;this.main=null;this.busy=false;this.next=null;
   clearInterval(this.readTimer);
   if(this.stream)this.stream.getTracks().forEach(t=>t.stop());
   this.stream=null;this.video.srcObject=null;this.c.clearRect(0,0,320,240);
 }
 async pump(token){
   if(!this.active||token!==this.token||this.busy||this.video.readyState<2||this.lastVideo===this.video.currentTime)return;
   this.lastVideo=this.video.currentTime;this.busy=true;
   const t=performance.now();
   try{
    this.thumb.drawImage(this.video,0,0,384,288);
    if(this.worker){
     const image=await createImageBitmap(this.buffer);
     if(!this.active||token!==this.token){image.close();return}
     this.worker.postMessage({image,time:t},[image]);
    }else if(this.main)this.receive(this.main.detectForVideo(this.buffer,t).landmarks[0],t);
   }catch(e){
    if(token!==this.token)return;
    if(this.worker){this.useMain(token);return}
    this.onFail(e);
   }
 }
 receive(points,time){
   if(!this.active)return;
   this.busy=false;
   if(this.previous)this.rate=.75*this.rate+.25*(time-this.previous);
   this.previous=time;this.latency=performance.now()-time;
   const phase=this.phase?.()||'idle';
   const s=this.g.update(points,time,phase);
   if(!s.fist)this.fistAt=null;
   else if(this.fistAt===null)this.fistAt=time;
   s.time=s.catch?Math.max(this.fistAt,time-160):time;
   overlay(this.c,points,s);
   this.onPose?.(s,phase);
 }
}
