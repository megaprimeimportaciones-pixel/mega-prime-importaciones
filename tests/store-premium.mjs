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
 const entries=[...html.matchAll(/(?:src|href)="((?:\.\.\/|\/)?premium-[a-z-]+\.(?:js|css))\?[^"]+"/g)].map(m=>m[1]);
 const expected=['base.css',...modules.flatMap(m=>m==='landing'?['landing.css']:[m+'.css',m+'.js'])];
 assert.deepEqual(entries.map(src=>src.split('premium-').pop()).sort(),expected.sort(),file);
 for(const src of entries){
  const url=src.startsWith('/')?new URL(src.slice(1),base):new URL(src,new URL(file,base));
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

// El texto que usa WhatsApp también debe funcionar con distintas unidades y con cálculos.
const html=read('index.html');
const start=html.indexOf('function buildWhatsAppQuoteText('), end=html.indexOf('function sendQuoteWhatsApp(',start);
assert.ok(start>=0 && end>start);
const quote={money:value=>'$'+value.toFixed(2)};
vm.runInNewContext(html.slice(start,end),quote);
const tile=(length,qty,props={})=>({id:100,unit:'plancha',name:'Teja española PVC / ASA',qty,
  configuration:{format:'Teja española PVC/ASA',color:'Terracota',thickness:'2.5',width:'1.05',length,...props}});
const rows=[tile('6.132',1),tile('4.16',3,{color:'Verde'}),tile('6.13',2),tile('6.132',3),
  tile('3.50',1,{thickness:'3'}),tile('3.50',1,{model:'Nueva'}),tile('4.16',2,{notes:'Retiro en local'})];
const original=structuredClone(rows);
const overview=quote.buildWhatsAppQuoteText(rows,'Vivienda');
assert.deepEqual(rows,original);
assert.equal(overview.match(/Teja española/g)?.length,4);
for(const part of ['Proyecto · Vivienda','6,132 m — 4 planchas','6,13 m — 2 planchas','Total · 8 planchas',
  'Retiro en local','Verde','3 mm','Modelo Nueva','3,50 m — 1 plancha'])assert.ok(overview.includes(part),part);
const various=quote.buildWhatsAppQuoteText([
 {name:'Cinta',unit:'metro lineal',qty:1.125,price:8},{name:'Cinta',unit:'metro lineal',qty:0.25,price:8},
 {name:'Panel WPC',unit:'panel',qty:2,price:10},{name:'Piso SPC',unit:'caja',qty:3,configuration:{yield:'2.2'}},
 {name:'Herramienta',qty:1},{name:'Sellador',qty:7,unit:'unidad'},
 {name:'Malla',unit:'m²',qty:23.1}
],'');
for(const part of ['1,375 metros lineales','2 paneles','3 cajas','2,2 m²/caja','1 unidad','7 unidades','23,1 m²',
 'Subtotal parcial con precio · $31.00'])assert.ok(various.includes(part),part);
const roof=quote.buildWhatsAppQuoteText(['3.73','4.16'].map((length,i)=>({...tile(length,2),
 id:'roof45-1234-'+i,baseName:'Teja',name:'Teja · '+length+' m'})),'');
assert.equal(roof.match(/3,73 m/g)?.length,1);
assert.match(roof,/Total · 4 planchas/);
console.log('PASS cotización breve con variantes, medidas exactas, notas, cantidades fraccionarias y precios parciales.');

// El relleno de Chrome se pinta sobre el fondo del campo mediante una sombra interior.
const adminCSS=read('premium-admin.css');
const ink=read('premium-base.css').match(/--mp-ink:(#[a-f0-9]{6})/i)[1];
const autofill=adminCSS.match(/#login input:-webkit-autofill[^{]*\{([^}]+)\}/)[1];
const alerts=adminCSS.match(/#mpMobileAlerts #mpMobileDisableAll\s*\{([^}]+)\}/)[1];
const lightness=hex=>hex.slice(1).match(/../g).reduce((sum,channel,i)=>{
 const x=parseInt(channel,16)/255;
 return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
},0);
function checkContrast(label,foreground,background){
 const [dark,light]=[foreground,background].map(lightness).sort((a,b)=>a-b);
 const value=(light+.05)/(dark+.05);
 assert.ok(value>=4.5,label+' tiene contraste insuficiente');
 console.log('PASS contraste de '+label+' '+value.toFixed(2));
}
assert.match(autofill,/-webkit-text-fill-color:\s*var\(--mp-ink\)/);
checkContrast('contraseña autocompletada',ink,autofill.match(/(#[a-f0-9]{6})\s+inset/i)[1]);
checkContrast('desactivación de avisos',alerts.match(/;\s*color:\s*(#[a-f0-9]{6})/i)[1],
 alerts.match(/background:\s*(#[a-f0-9]{6})/i)[1]);
