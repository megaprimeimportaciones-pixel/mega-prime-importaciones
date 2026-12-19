// node tests/tejas-editor.mjs — sin usuarios, red ni escritura en la base.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');
const panel=read('panel.html'), js=read('panel.js');
const events={}, ids={};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
class Node {
  constructor(tag) {
    this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.hidden=false;
    this.classList={toggle:()=>{}};
  }
  set id(name){ids[name]=this}
  set src(url){assert.match(url,/^tejas-y-cubiertas-ecuador.html/);queueMicrotask(()=>this.onload())}
  addEventListener(kind,fn){this[kind]=fn}
  append(...args){for(const child of args)this.children.push(child)}
  replaceChildren(...args){this.children=args}
  scrollIntoView(){}
  querySelectorAll(){return this.children.flatMap(x=>[...(x.required?[x]:[]),...x.querySelectorAll()])}
}
for(const [,tag,id] of panel.matchAll(/<(\w+) [^>]*?\bid="([^"]+)"/g))ids[id]=new Node(tag);
const document={getElementById:id=>ids[id],createElement:t=>new Node(t),createTextNode:()=>new Node('text')};
const window={addEventListener:(kind,fn)=>events[kind]=fn,MP_can:()=>true};
const env={document,window,location:new URL('https://example.com/panel.html?entry=owner&seccion=tejas'),
  structuredClone,URL,URLSearchParams,setTimeout:(fn,ms)=>ms>0?null:queueMicrotask(fn),clearTimeout(){},
  localStorage:{setItem(){}},confirm:()=>true,fields(){},preview(){},$:document.getElementById};
runInNewContext(read('tejas-page.js'),env);
const api=window.MP_Tejas;
const seed=Object.fromEntries(api.groups.flatMap(g=>g[1]).map(([k])=>[k,'Original '+k]));
seed.faq=[{question:'Pregunta',answer:'Respuesta'}];seed.catalogPhotos=false;
const config={seo:{title:'Inicio',description:'Sitio',indexable:true,roofingPage:seed},
  products:[{id:100,name:'Teja española',description:'Catálogo',published:true,price:20}],other:{text:'Original'}};
let stored={revision:7,config:structuredClone(config)}, posted=0, lastPreview;
api.template=()=>structuredClone(seed);
api.render=(doc,c)=>{lastPreview=c.seo.roofingPage.heading};
ids.roofFrame.contentDocument={getElementById:()=>true,addEventListener(){}};
env.MP={
  table:async()=>[structuredClone(stored)],
  async request(path,{body}){
    assert.equal(path,'/rest/v1/rpc/publish_content');
    assert.equal(body.expected_revision,stored.revision);
    stored={config:structuredClone(body.payload),revision:stored.revision+1};
    posted++;return stored.revision;
  }
};
env.current=structuredClone(config);env.draft=structuredClone(config);env.revision=7;
env.draft.other.text='Borrador sin publicar';
runInNewContext(js.slice(js.indexOf('function mergePublishedDraft('),js.indexOf("$('publish').onclick")),env);
runInNewContext(read('tejas-editor.js'),env);
events['mp:permissions']();
await tick();
const find=k=>ids.roofInputs.querySelectorAll().find(n=>n.dataset.roofField===k);
const type=(k,text)=>{const n=find(k);assert(n,k);n.value=text;n.oninput()};
assert.equal(find('heading').value,seed.heading);
assert.equal(find('homeTitle').value,'Inicio');
type('heading','Cubiertas para Ambato');type('productText','Ficha de prueba');type('homeTitle','Tejas y cubiertas');
assert.equal(lastPreview,'Cubiertas para Ambato');
assert.equal(posted,0);
await ids.roofPublish.onclick();
assert.equal(posted,1,ids.roofStatus.textContent);
assert.equal(stored.config.other.text,'Original');
assert.equal(env.draft.other.text,'Borrador sin publicar');
assert.equal(stored.config.seo.roofingPage.heading,'Cubiertas para Ambato');
assert.equal(stored.config.seo.title,'Tejas y cubiertas');
assert.equal(stored.config.products[0].description,'Ficha de prueba');
assert.equal(stored.config.products[0].price,20);
assert.equal(env.draft.seo.roofingPage.heading,'Cubiertas para Ambato');
assert.equal(env.draft.products[0].description,'Ficha de prueba');
assert.equal(env.revision,8);
type('intro','Mi texto');
stored.config.seo.roofingPage.intro='Cambio de otro editor';stored.revision++;
await ids.roofPublish.onclick();
assert.equal(posted,1);assert.match(ids.roofStatus.textContent,/mismo campo/);
assert.equal(find('intro').value,'Mi texto');
await ids.roofReset.onclick();await tick();
assert.equal(find('intro').value,'Cambio de otro editor');
type('faqHeading','Dudas frecuentes');
stored.config.other.text='Edición simultánea de otro campo';stored.revision++;
await ids.roofPublish.onclick();
assert.equal(posted,2);
assert.equal(stored.config.other.text,'Edición simultánea de otro campo');
assert.equal(stored.config.seo.roofingPage.faqHeading,'Dudas frecuentes');
assert.equal(env.revision,8);
// Un respaldo anterior al editor puede no tener el bloque nuevo.
delete stored.config.seo.roofingPage;stored.revision++;
await ids.roofReset.onclick();await tick();
type('contact','Solicita tu cotización');
await ids.roofPublish.onclick();
assert.equal(posted,3);
assert.equal(stored.config.seo.roofingPage.contact,'Solicita tu cotización');
assert.equal(stored.config.seo.roofingPage.heading,seed.heading);
// Los campos siguen accesibles si falla la vista previa.
ids.roofFrame.contentDocument=null;
await ids.roofReset.onclick();await tick();
assert.equal(find('contact').value,'Solicita tu cotización');
assert.match(ids.roofPreviewNote.textContent,/no disponible/);
type('heading','Intento sin permisos');
window.MP_can=()=>false;await ids.roofPublish.onclick();assert.equal(posted,3);
console.log('OK: entrada directa, vista previa, publicación aislada, borradores, permisos y conflictos.');
