/* Ambientes del catálogo. Cada punto abre la ficha del producto que está publicado. */
(() => {
 'use strict';
 const byId = id => document.getElementById(id);
 const section = byId('proyectos');
 if (!section) return;
 const projects = [
  {key:'interior',label:'Interiores',name:'Acabados interiores',image:'acabados',alt:'Sala con pared de listones y piso de madera clara',pins:[[201,69,22],[203,39,83]]},
  {key:'techo',label:'Cubiertas',name:'Renueva tu techo',image:'portada',alt:'Casa con cubierta de teja y cumbrera superior',pins:[[100,25,35],[262,59,18]]},
  {key:'terraza',label:'Terrazas',name:'Una terraza con luz natural',image:'materiales',alt:'Pérgola con cubierta translúcida y vigas de soporte',pins:[[105,61,21],[280,24,47]]}
 ];
 let selection,anchored=false;
 function node(tag,cls,copy) {
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(copy)n.textContent=copy;
  return n;
 }
 function button(cls,copy,act) {
  const b=node('button',cls,copy);
  b.type='button';
  b.addEventListener('click',act);
  return b;
 }
 function refresh() {
  const products=window.MP_PUBLIC_CATALOG?.products;
  if(!Array.isArray(products))return;
  const available=new Map(products.filter(p=>p.published!==false).map(p=>[p.id,p]));
  const active=projects.filter(p=>p.pins.some(([id])=>available.has(id)));
  section.hidden=!active.length;
  if(!active.length)return;
  const tabs=byId('projectTabs');
  const photo=byId('projectPhoto');
  const list=byId('projectMaterials');
  const display=project=>{
   selection=project.key;
   for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.key===selection));
   byId('projectName').textContent=project.name;
   const entries=project.pins.filter(([id])=>available.has(id));
   byId('projectCount').textContent=entries.length===1?'Material del ambiente':'Materiales del ambiente';
   const img=node('img','look-image');
   img.src='premium-'+project.image+'.webp';
   img.alt=project.alt;
   img.width=756;img.height=500;
   photo.replaceChildren(img);
   list.replaceChildren();
   entries.forEach(([id,x,y],i)=>{
    const product=available.get(id);
    const open=()=>window.openProduct(id);
    const pin=button('look-pin',String(i+1),open);
    pin.style.left=x+'%';pin.style.top=y+'%';
    pin.setAttribute('aria-label','Ver ficha de '+product.name);
    const row=button('look-material','',open);
    const desc=node('span','look-desc');
    desc.append(node('strong','',product.name),node('small','',product.category));
    row.append(node('span','look-number',String(i+1)),desc,node('span','look-arrow','↗'));
    row.setAttribute('aria-label','Ver ficha de '+product.name);
    for(const item of [pin,row]){
     const other=item===pin?row:pin;
     for(const event of ['mouseenter','focus'])item.addEventListener(event,()=>other.classList.add('linked'));
     for(const event of ['mouseleave','blur'])item.addEventListener(event,()=>other.classList.remove('linked'));
    }
    photo.append(pin);
    list.append(row);
   });
  };
  tabs.replaceChildren();
  for(const project of active){
   const tab=button('look-tab',project.label,()=>display(project));
   tab.dataset.key=project.key;
   tabs.append(tab);
  }
  display(active.find(p=>p.key===selection)||active[0]);
  if(!anchored&&['#proyectos','#catalogo'].includes(location.hash)){
   anchored=true;
   requestAnimationFrame(()=>byId(location.hash.slice(1))?.scrollIntoView({block:'start'}));
  }
 }
 window.addEventListener('mp:catalog-ready',refresh);
 refresh();
})();
