import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
let change,panel,mode='normal',events=0;
const track={stop(){}}, stream={getTracks:()=>[track],getAudioTracks:()=>[track],addTrack(){}};
class Element{
 constructor(){this.style={};this.children=[];this.duration=10;this.videoWidth=1920;this.videoHeight=1080;}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 setAttribute(){} removeAttribute(){} remove(){} pause(){} load(){}
 set src(value){this.url=value;if(value.name.endsWith('optimizado.mp4')||mode==='small'){this.videoWidth=1280;this.videoHeight=720}queueMicrotask(()=>this.onloadeddata?.())}
 get src(){return this.url}
 captureStream(){return stream}
 getContext(){return {drawImage(){}}}
 async play(){this.ended=true;this.onended()}
}
class Recorder{
 static isTypeSupported(){return mode!=='unsupported'}
 start(){this.state='recording'}
 stop(){this.state='inactive';this.ondataavailable({data:new Blob(['compressed'])});this.onstop()}
}
const ctx={window:{MediaRecorder:Recorder},MediaRecorder:Recorder,document:{addEventListener:(k,f)=>change=f,createElement:()=>new Element()},URL:{createObjectURL:f=>f,revokeObjectURL(){}},queueMicrotask,AbortController,File,Event,setInterval,clearInterval,setTimeout,clearTimeout,cancelAnimationFrame(){},DataTransfer:class{files=[];items={add:f=>this.files.push(f)}}};
vm.runInNewContext(fs.readFileSync(new URL('../frontend/video-optimizer.js',import.meta.url),'utf8'),ctx);
const el={isConnected:true,id:'videoFile',closest(){},after:p=>panel=p,dispatchEvent(){events++}};
const guard=()=>ctx.window.MP_checkVideo(el);
const run=async (bytes,cancel=false)=>{
 el.files=[{name:'a.mp4',type:'video/mp4',size:bytes}];
 change({target:el,stopImmediatePropagation(){}});
 assert.throws(guard);
 if(cancel)panel.children[1].onclick();
 await new Promise(r=>setImmediate(r));
};
await run(30000000);guard();assert.equal(el.files[0].name,'a-optimizado.mp4');
el.id='statePreviewFile';
await run(3);guard();assert.equal(el.files[0].name,'a.mp4');
mode='small';await run(2000);guard();assert.equal(el.files[0].name,'a.mp4');
mode='unsupported';await run(30000000);assert.throws(guard);assert.equal(panel.children.length,1);
await run(10000);assert.throws(guard);panel.children[1].onclick();guard();
mode='normal';await run(1234,true);assert.throws(guard);assert.equal(events,4);
console.log('PASS video optimizer - simulated media and DOM');
