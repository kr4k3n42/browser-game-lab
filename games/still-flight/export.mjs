// Package the playable game in one file for viewing offline, without a dev server.
import {build} from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const at=file=>new URL(file,import.meta.url);
const bundle=await build({
  configFile:false,publicDir:false,logLevel:'warn',
  build:{
    lib:{entry:fileURLToPath(at('main.ts')),name:'StillFlight',formats:['iife']},
    minify:'oxc',write:false,reportCompressedSize:false
  }
});
const assets=[bundle].flat().flatMap(output=>output.output);
const chunks=assets.filter(chunk=>chunk.type==='chunk');
if(chunks.length!==1)throw Error('Expected a single JavaScript bundle');
const css=assets.find(asset=>asset.fileName.endsWith('.css'))?.source;
if(!css)throw Error('Missing flight HUD styles');
const page=(await readFile(at('index.html'),'utf8'))
  .replace('href="../../"','href="https://kr4k3n42.github.io/browser-game-lab/"')
  .replace('</head>',()=>'<style>'+css+'</style></head>')
  .replace('<script type="module" src="./main.ts"></script>',()=>'<script>'+chunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');
await mkdir(at('../../outputs/'),{recursive:true});
await writeFile(at('../../outputs/Still.html'),page);
console.log('Still.html',page.length);
