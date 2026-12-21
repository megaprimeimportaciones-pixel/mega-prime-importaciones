// node tests/panel-draft-files.mjs — todo se resuelve en memoria.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const origin='https://example.invalid';
const objects=new Map(),calls=[];
let images=0,workers=0;
const env={
 MP_CONFIG:{url:origin,anonKey:'public-test'},
 crypto,File,Blob,URL,ArrayBuffer,AbortController,setTimeout,clearTimeout,
 sessionStorage:{getItem(){},setItem(){},removeItem(){}},
 document:{documentElement:{dataset:{}},createElement(){
  return {
   getContext(){return {drawImage(){},clearRect(){},getImageData:()=>({data:[100,150,200,255]})}},
   toBlob(cb){images++;cb(new Blob(['webp'],{type:'image/webp'}))}
  };
 }},
 createImageBitmap:async()=>({width:1024,height:768}),
 Worker:class {
  postMessage(){workers++;this.onmessage({data:new TextEncoder().encode('%PDF-1.7 optimizado').buffer})}
  terminate(){}
 },
 async fetch(url,{method,headers,body,cache,credentials,redirect}){
  calls.push(url);
  assert.equal(headers.apikey,'public-test');
  assert.equal(headers.Authorization,'Bearer usuario-a');
  assert(!url.includes('usuario-a'));
  if(url.startsWith(origin+'/storage/v1/object/media/a/')||url.startsWith(origin+'/storage/v1/object/product-documents/'))
   return new Response('{}');
  assert.equal(cache,'no-store');
  assert.equal(credentials,'omit');
  assert.equal(redirect,'error');
  const hash=url.split('/').pop();
  assert.equal(url,origin+'/storage/v1/object/'+(method==='POST'?'':'authenticated/')+'panel-drafts/a/'+hash);
  if(method==='POST'){
   assert.equal(headers['x-upsert'],'false');
   assert.equal(body.type,headers['Content-Type']);
   assert.equal(hash,createHash('sha256').update(new Uint8Array(await body.arrayBuffer())).digest('hex'));
   if(objects.has(hash))return Response.json({error:'Duplicate'},{status:409});
   objects.set(hash,body);
   return Response.json({Key:'panel-drafts/a/'+hash});
  }
  return objects.has(hash)?new Response(objects.get(hash)):new Response('',{status:404});
 }
};
env.window=env;
vm.createContext(env);
for(const name of ['client.js','panel-draft-files.js'])vm.runInContext(
 readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8'),env);
const {MP,MPDraftFiles:files}=env;
MP.store({user:{id:'a'},access_token:'usuario-a'});
const photo=new File(['fotografía en el dispositivo'],'Imagen 1.jpg',{type:'image/jpeg',lastModified:123});
const prepared=await files.prepare(photo);
assert.equal(prepared.file.name,'Imagen 1.webp');
assert.equal(prepared.file.type,'image/webp');
assert.equal(await photo.text(),'fotografía en el dispositivo');
assert.equal(prepared.file.lastModified,123);
assert.equal(images,1);
assert.equal(calls.length,0);
await assert.rejects(files.upload('b',prepared));
await assert.rejects(files.upload('a',{...prepared,file:photo}));
assert.equal(calls.length,0);
await Promise.all([files.upload('a',prepared),files.upload('a',prepared)]);
assert.equal(calls.length,1);
await files.upload('a',prepared);
assert.equal(objects.size,1);
const {name,size,type,lastModified}=prepared.file;
const meta={name,size,type,lastModified,hash:prepared.hash};
const received=await files.download('a',meta);
assert.equal(await received.text(),'webp');
assert.equal(received.name,name);
assert.equal((await files.prepare(received)).hash,prepared.hash);
await MP.upload(received);
await MP.upload(photo);
assert.equal(images,1);
await assert.rejects(files.download('a',{...meta,size:size+1}));
objects.set(meta.hash,new Blob(['xxxx']));
await assert.rejects(files.download('a',meta));
await assert.rejects(files.download('a',{...meta,hash:'../otro'}));
await assert.rejects(files.download('b',meta));
await assert.rejects(files.prepare(new File(['dato'],'prueba.html',{type:'text/html'})));
await assert.rejects(files.prepare(new File(['falso'],'ficha.pdf',{type:'application/pdf'})));
const pdf=new File(['%PDF-1.7','1'.repeat(35000)],'ficha.pdf',{type:'application/pdf'});
const compact=await files.prepare(pdf);
assert(compact.file.size<pdf.size);
await MP.uploadTechnicalDocument(pdf,'products/23.pdf');
assert.equal(workers,1);
const video=new File(['video preparado'],'cubierta.mp4',{type:'video/mp4'});
assert.equal((await files.prepare(video)).file,video);
const csv=new File(['id,producto'],'archivo.csv');
assert.equal((await files.prepare(csv)).file.type,'text/csv');
MP.store(null);
await assert.rejects(files.upload('a',compact));
console.log('PASS borradores privados, imágenes, PDF, video, CSV, cuenta, duplicados e integridad.');
