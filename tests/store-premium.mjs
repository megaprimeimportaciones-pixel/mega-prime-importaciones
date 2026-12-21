// Regresión del diseño y de los vínculos entre proyectos y fichas publicadas.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const base=new URL('../frontend/',import.meta.url);
const read=name=>readFileSync(new URL(name,base),'utf8');
const pages={
 'index.html':['home','media','quote','prime','calc'],
 'catalogo-digital.html':['catalog'],
 'panel.html':['admin','media','prime','calc'],
 'calculadora-mpi/Calculadora_Mega_Prime_Unificada.html':['calc']
};
for(const stem of ['tejas-y-cubiertas-ecuador','paneles-wpc-ecuador','pisos-spc-y-acabados','policarbonato-ecuador',
                    'cielo-raso-pvc-ecuador','herramientas-y-maquinarias-ecuador','fichas-tecnicas']){
 pages[stem+'.html']=['landing'];
}
for(const [file,modules] of Object.entries(pages)){
 const html=read(file);
 assert.match(html,/<html[^>]*\bclass="mp-premium /,file);
 const entries=[...html.matchAll(/(?:src|href)="((?:\.\.\/)?premium-[a-z-]+\.(?:js|css))\?[^"]+"/g)].map(m=>m[1]);
 const expected=['base.css',...modules.flatMap(m=>m==='landing'?['landing.css']:[m+'.css',m+'.js'])];
 assert.deepEqual(entries.map(src=>src.split('premium-').pop()).sort(),expected.sort(),file);
 for(const src of entries){
  const url=new URL(src,new URL(file,base));
  const source=readFileSync(url,'utf8');
  assert.ok(source.trim(),file+' requiere '+src);
  if(!src.endsWith('.css'))continue;
  for(const match of source.matchAll(/url\(["']?(premium-[a-zA-Z0-9_.-]+)["']?\)/g)){
   assert.ok(readFileSync(new URL(match[1],url)).length>100,match[1]);
  }
 }
}
class Node {
 constructor(){this.children=[];this.dataset={};this.style={}}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items}
 setAttribute(key,value){this[key]=value}
 addEventListener(event,fn){this[event]=fn}
}
const nodes=new Map();
const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id)};
const window=new Node(), opened=[];
window.openProduct=id=>opened.push(id);
vm.runInNewContext(read('premium-catalog.js'),{
 window, document:{getElementById:get,createElement:()=>new Node()}, location:{hash:''}
});
function publish(...products){
 window.MP_PUBLIC_CATALOG={products};
 window['mp:catalog-ready']();
}
publish({id:100,name:'No publicado',published:false});
assert.equal(get('proyectos').hidden,true);
publish({id:100,name:'Teja de prueba'},{id:201,name:'Pared'},{id:203,name:'Piso',published:false});
assert.equal(get('projectTabs').children.length,2);
assert.equal(get('projectMaterials').children.length,1);
get('projectPhoto').children[1].click();
get('projectTabs').children[1].click();
get('projectMaterials').children[0].click();
assert.deepEqual(opened,[201,100]);
publish({id:105,name:'Placa'});
assert.equal(get('projectTabs').children.length,1);
get('projectPhoto').children[1].click();
assert.equal(opened.at(-1),105);
publish();
assert.equal(get('proyectos').hidden,true);
console.log('PASS diseño en 11 páginas, recursos locales y enlaces a materiales vigentes.');

// Solo los archivos sin referencias pueden retirarse de la carpeta de videos.
{
 const url='https://store.example.test', account='owner-test';
 const media=key=>url+'/storage/v1/object/public/media/'+account+'/'+key+'.mp4';
 const member={id:account,role:'owner'};
 const db={
  content:[{config:{videoLibrary:{guideUrl:media('active')}}}],
  versions:[{config:{videoLibrary:{guideUrl:media('previous')}}}],
  videos:[{url:media('library')}], posts:[{media:media('story')}]
 };
 const MP={session:{user:{id:account}},async table(name){
  if(!db[name])throw Error('Error de lectura');
  return db[name];
 }};
 const fields={workspace:{},postMedia:{value:media('draft'),closest:()=>null}};
 const panel={MP,MP_CONFIG:{url},MP_can:()=>true,addEventListener(){}};
 vm.runInNewContext(read('premium-media.js'),{
  window:panel,MP,member,URL,document:{getElementById:key=>fields[key]}
 });
 const candidates=['active','previous','library','story','draft','unused'].map(key=>account+'/'+key+'.mp4');
 const available=async()=>[...await panel.MP_unusedMedia([...candidates,'other/unused.mp4'])];
 assert.deepEqual(await available(),[account+'/unused.mp4']);
 member.role='editor';
 assert.deepEqual(await available(),[]);
 member.role='owner';
 db.versions=[];
 assert.deepEqual(await available(),[]);
 delete db.versions;
 assert.deepEqual(await available(),[]);
 console.log('PASS protección de la guía, respaldo, videoteca, estado y borrador oculto al retirar videos.');
}

await import('./prime-advisor.mjs');
await import('./prime-roof.mjs');
