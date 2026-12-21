// Run from the repository root with node games/yeet/export.mjs.
import {build} from 'vite';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const at = path => new URL(path,import.meta.url);
const read = (path, encoding='utf8') => readFile(at(path),encoding);
const dataURL = async (path,type) => 'data:'+type+';base64,'+await read(path,'base64');
const rewrite = (text, pattern, value) => {
  if (!text.match(pattern)) throw Error('Check the offline export against '+pattern);
  return text.replace(pattern,()=>value);
};

// Keep both camera paths and the same model settings as the web game. A
// standalone HTML file has no adjacent folder to resolve relative URLs from.
let camera = await read('camera.mjs');
camera = rewrite(camera, /import\(['"]\.\/tracking\/vision_bundle\.mjs['"]\)/,
  "import(/* @vite-ignore */ globalThis.yeetFiles()['vision_bundle.mjs'])");
camera = rewrite(camera, /const dir\s*=[^;]+;\s*const files\s*=[^;]+;/,
  `const files = await FilesetResolver.forVisionTasks('');
    for (const key of ['wasmLoaderPath','wasmBinaryPath'])
      files[key]=globalThis.yeetFiles()[files[key].split('/').pop()];`);
camera = rewrite(camera, /dir\s*\+\s*['"]\/hand_landmarker.task['"]/,
  "globalThis.yeetFiles()['hand_landmarker.task']");
camera = rewrite(camera, /new Worker\(new URL\(['"](?:\.\/)?track-worker\.js['"],[^)]+\)\)/,
  'new Worker(globalThis.yeetWorker())');
const loader = camera.match(/let pending;[\s\S]+?export function loadModel\(\)[\s\S]*?\n\}/)?.[0];
if (!loader) throw Error('Missing hand model loader');
const worker = loader.replace('export ','')+'\n'+rewrite(await read('track-worker.js'),
  /const \{loadModel\}\s*=\s*await import\(['"]\.\/camera\.mjs['"]\);/, '');

const bundle = await build({
  configFile:false, publicDir:false, logLevel:'warn',
  plugins:[{name:'yeet-offline', enforce:'pre', load(id){if(id.endsWith('/camera.mjs'))return camera}}],
  build:{
    lib:{entry:fileURLToPath(at('game.mjs')),name:'Yeet',formats:['iife']},
    minify:'oxc', write:false, reportCompressedSize:false
  }
});
const chunks = [bundle].flat().flatMap(b=>b.output).filter(c=>c.type==='chunk');
if(chunks.length!==1) throw Error('Expected one game script');

// Decode only on the first webcam request. The page and classic worker
// share Blob URLs for the module, WASM loader, binary and hand model.
function embedCamera(encoded, workerCode) {
  const urls={};
  let workerURL;
  globalThis.yeetFiles=()=>{
    for(const [name,data] of Object.entries(encoded)){
      const type=name.endsWith('.wasm')?'application/wasm':name.endsWith('.task')?'application/octet-stream':'text/javascript';
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      urls[name]=URL.createObjectURL(new Blob([bytes],{type}));
      delete encoded[name];
    }
    return urls;
  };
  globalThis.yeetWorker=()=>{
    const prelude='self.yeetFiles=()=>('+JSON.stringify(globalThis.yeetFiles())+');\n';
    return workerURL??=URL.createObjectURL(new Blob([prelude,workerCode],{type:'text/javascript'}));
  };
}
const assets={}, notices=[await read('fonts/jersey.txt'),await read('fonts/space.txt')];
for(const file of (await readdir(at('tracking/'))).sort()){
  if(file.endsWith('.txt')) notices.push(await read('tracking/'+file));
  else if(/\.(m?js|wasm|task)$/.test(file)) assets[file]=await read('tracking/'+file,'base64');
}
const setup='('+embedCamera.toString()+')('+JSON.stringify(assets)+','+JSON.stringify(worker)+');\n';
let page=(await read('index.html')).replace(/<link rel="preload"[^>]+>\s*/g,'');
page=rewrite(page, /<link rel="stylesheet"[^>]+>/,'<style>'+await read('style.css')+'</style>');
for(const [path,mime] of Object.entries({'fonts/jersey.woff2':'font/woff2','fonts/space.woff2':'font/woff2','icon.svg':'image/svg+xml','portrait.png':'image/png','rooftops.png':'image/png'})){
  const data=await dataURL(path,mime);
  page=page.replaceAll('./'+path,path).replaceAll(path,()=>data);
}
page=rewrite(page, /<script type="module" src="(?:\.\/)?game\.mjs"><\/script>/,
  '<script type="text/plain">'+notices.join('\n\n')+'</script>\n<script>'+
  (setup+chunks[0].code).replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir(at('../../outputs/'),{recursive:true});
await writeFile(at('../../outputs/Yeet.html'),page);
console.log('Yeet.html',Buffer.byteLength(page),'bytes');
