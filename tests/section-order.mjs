import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const ctx={structuredClone,URL,location:{href:'https://example.invalid/'},document:{documentElement:{dataset:{}}}};
ctx.window=ctx;
vm.createContext(ctx);
for(const file of ['calc-rules.js','cms_shared.js','integrations-defaults.js','section-order.js']){
 vm.runInContext(readFileSync(new URL('../frontend/'+file,import.meta.url),'utf8'),ctx);
}
const order=ctx.MPSections;
const old=structuredClone(ctx.MPI_CMS_DEFAULTS);
old.sections=old.sections.filter(s=>!['videos','materiales-y-respaldo','mpi-overview','mision-vision','novedades'].includes(s.key));
old.sections.push({key:'otra-extension',visible:false,data:9},{key:'catalogo'});
const keys=config=>Array.from(order.rows(config),row=>row.key);
const expected='inicio beneficios categorias catalogo videos experiencia distribuidores materiales-y-respaldo mpi-overview mision-vision novedades resenas'.split(' ');
assert.deepEqual(keys(old),expected);
assert.deepEqual(keys(ctx.MPI_CMS_DEFAULTS),expected);
const withStories={...structuredClone(old),customBlocks:[{title:'Seguimiento',after:'novedades',visible:true}]};
assert.deepEqual(keys(ctx.MPI_cleanConfig(withStories)).slice(-3),['novedades','custom-0','resenas']);
assert.deepEqual(keys({}),expected);
assert.equal(order.move(old,'inicio',-1),null);
assert.equal(order.move(old,'resenas',1),null);
const copy=structuredClone(old);
for(const key of expected){
 const config=structuredClone(old);
 const initial=keys(config).indexOf(key);
 for(let i=0;i<initial;i++)Object.assign(config,order.move(config,key,-1));
 assert.equal(keys(config)[0],key);
 for(let i=1;i<expected.length;i++)Object.assign(config,order.move(config,key,1));
 const reloaded=ctx.MPI_cleanConfig(JSON.parse(JSON.stringify(config)));
 assert.equal(keys(reloaded).at(-1),key);
 assert.deepEqual(keys(reloaded).slice(0,-1),expected.filter(k=>k!==key));
 assert.equal(reloaded.sections.find(s=>s.key==='otra-extension').data,9);
}
assert.deepEqual(old,copy);
const data=structuredClone(old);
data.customBlocks=[{title:'A',after:'catalogo',visible:true},{title:'B',after:'videos',visible:false}];
Object.assign(data,order.move(data,'videos',-1));
assert.deepEqual(keys(data).slice(3,7),['catalogo','videos','custom-0','custom-1']);
for(let i=0;i<5;i++)Object.assign(data,order.move(data,'custom-0',-1));
const saved=ctx.MPI_cleanConfig(JSON.parse(JSON.stringify(data)));
assert.equal(keys(saved)[0],'custom-0');
assert.equal(saved.customBlocks[0].after,'primero');
assert.equal(saved.customBlocks[1].after,'videos');
assert.equal(saved.customBlocks[1].visible,false);
console.log('PASS orden histórico, los 12 apartados, los bloques personalizados y la recarga del CMS.');
