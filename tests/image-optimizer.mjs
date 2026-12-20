import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const src=readFileSync(new URL('../frontend/client.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf('function validImageCopy'),src.indexOf('async function optimizePdf'));
let pixels=[210,170,100,255], bytes=5,mode='ok';
const ctx={drawImage(){},clearRect(){},getImageData(){return {data:this.read++?pixels:[210,170,100,255]}}};
const env={animatedImage:async()=>false,TextDecoder,File,document:{createElement(){ctx.read=0;return {getContext:()=>ctx,toBlob(cb){cb(new Blob(['x'.repeat(bytes)],{type:'image/webp'}))}}}},
createImageBitmap:async f=>{
 if(mode==='broken'||(mode==='badcopy'&&f.type==='image/webp'))throw Error('unreadable');
 return {width:f.type==='image/jpeg'?3840:1920,height:f.type==='image/jpeg'?2160:1080};
}};
env.decodeImage=env.createImageBitmap;vm.runInNewContext(code,env);
const file=new File(['x'.repeat(20)],'foto.jpg',{type:'image/jpeg'});
const run=()=>env.optimizeImageUpload(file);
assert.equal((await run()).type,'image/webp');
pixels=[0,0,0,255];assert.equal(await run(),file);
pixels=[210,170,100,0];assert.equal(await run(),file);
pixels=[210,170,100,255];bytes=21;assert.equal(await run(),file);
bytes=5;mode='badcopy';assert.equal(await run(),file);
mode='broken';await assert.rejects(run,/unreadable/);
assert(env.validImageCopy([0,0,0,255],[0,0,0,255]));
assert(!env.validImageCopy([0,0,0,0],[0,0,0,255]));
console.log('PASS: conversión simulada, tamaño, transparencia, negro legítimo, pérdida de imagen y errores.');
