// El editor y la tienda comparten las mismas posiciones, incluso con publicaciones antiguas.
(()=>{
 'use strict';
 const labels=new Map([
  ['inicio','Portada y círculo de estados'],
  ['beneficios','Beneficios'],
  ['categorias','Categorías'],
  ['catalogo','Catálogo'],
  ['videos','Fotos y videos permanentes'],
  ['experiencia','Cómo comprar y calculadora'],
  ['distribuidores','Distribuidores'],
  ['materiales-y-respaldo','Materiales y respaldo técnico'],
  ['mpi-overview','Indicadores y beneficios técnicos'],
  ['mision-vision','Misión y visión'],
  ['novedades','Novedades y estados'],
  ['resenas','Reseñas']
 ]);
 const keys=[...labels.keys()];
 function normalize(config){
  const items=[],seen=new Set();
  for(const item of Array.isArray(config?.sections)?config.sections:[]){
   if(typeof item?.key!=='string'||!item.key||seen.has(item.key))continue;
   seen.add(item.key);
   items.push({...item,visible:item.visible!==false});
  }
  // Completar huecos sin alterar el orden relativo de los apartados que ya se guardaron.
  for(const [i,key] of keys.entries()){
   if(seen.has(key))continue;
   let pos=items.findIndex(s=>keys.indexOf(s.key)>i);
   if(key==='videos')pos=items.findIndex(s=>s.key==='catalogo')+1;
   items.splice(pos<0?items.length:pos,0,{key,label:labels.get(key),visible:true});
  }
  return items;
 }
 function rows(config){
  const sections=normalize(config).filter(s=>labels.has(s.key));
  const groups=new Map();
  for(const [index,block] of (config.customBlocks||[]).entries()){
   if(!block)continue;
   const after=block.after==='primero'||labels.has(block.after)?block.after:'final';
   if(!groups.has(after))groups.set(after,[]);
   groups.get(after).push({key:'custom-'+index,index,label:block.title||'Apartado personalizado '+(index+1),visible:block.visible!==false});
  }
  const list=[...(groups.get('primero')||[])];
  for(const section of sections){
   list.push({...section,label:labels.get(section.key)},...groups.get(section.key)||[]);
  }
  return list.concat(groups.get('final')||[]);
 }
 // Mantener las claves antiguas, incluida la calculadora ahora integrada en Cómo comprar.
 function reorder(config,ordered){
  let anchor='primero';
  const sections=[],customBlocks=[];
  for(const row of ordered){
   if(row.index!==undefined){
    customBlocks.push({...config.customBlocks[row.index],after:anchor});
   }else{
    anchor=row.key;
    sections.push(anchor);
   }
  }
  const source=normalize(config),byKey=new Map(source.map(s=>[s.key,s]));
  const result={sections:source.map(s=>labels.has(s.key)?byKey.get(sections.shift()):s)};
  if(customBlocks.length)result.customBlocks=customBlocks;
  return result;
 }
 function move(config,key,offset){
  const ordered=rows(config);
  const i=ordered.findIndex(row=>row.key===key),j=i+offset;
  if(i<0||Math.abs(offset)!==1||j<0||j>=ordered.length)return null;
  [ordered[i],ordered[j]]=[ordered[j],ordered[i]];
  return reorder(config,ordered);
 }
 function apply(config){
  const main=document.querySelector('main');
  if(!main)return;
  const nodes=new Map(keys.map(key=>[key,document.getElementById(key)]));
  nodes.set('beneficios',main.querySelector('.benefits')?.parentElement);
  nodes.set('categorias',document.getElementById('categories')?.closest('section'));
  for(const node of main.querySelectorAll('[data-mpi-custom-block]'))nodes.set(node.dataset.mpSection,node);
  // Evitar desconectar reproductores y otros elementos si el orden ya es correcto.
  let cursor=main.firstElementChild;
  for(const row of rows(config)){
   const node=nodes.get(row.key);
   if(!node||node===main)continue;
   node.dataset.mpSection=row.key;
   node.classList.toggle('mpi-cms-hidden',row.visible===false);
   if(cursor===node)cursor=node.nextElementSibling;
   else main.insertBefore(node,cursor);
  }
 }
 window.MPSections=Object.freeze({normalize,rows,move,reorder,apply});
})();
