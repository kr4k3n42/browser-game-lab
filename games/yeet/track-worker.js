// This classic worker can load MediaPipe's WASM glue with importScripts.
// Only the newest frame is sent, so slow inference cannot queue old gestures.
let model;
self.onmessage=async({data})=>{
 const {image,time}=data;
 try{
   if(!image){
     const {loadModel}=await import('./camera.mjs');
     model=await loadModel();self.postMessage({ready:true});return;
   }
   const hand=model.detectForVideo(image,time).landmarks[0];
   self.postMessage({hand,time});
 }catch(e){self.postMessage({error:e.message||'Inference unavailable'})}
 finally{image?.close()}
};
