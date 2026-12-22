// Navegación por tipo y modelos publicados, compartida por tienda y catálogo digital.
(()=>{
 const config=()=>window.MP_PUBLIC_CATALOG||window.MPI_CMS_ACTIVE;
 const colorNames=['Terracota','Negro','Verde','Azul','Rojo','Café','Blanco','Gris','Madera','Beige','Marfil','Transparente'];
 const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const detectedColors=value=>{const t=normalize(value);return colorNames.filter(c=>t.includes(normalize(c)))};
 // Buscar solo en textos comerciales. Los nombres de archivo y los campos internos no son productos.
 const words=value=>(normalize(value).replace(/(\d),(?=\d)/g,'$1.').match(/[a-z]+|\d+(?:\.\d+)?/g)||[])
  .map(w=>/^\d/.test(w)?String(Number(w)):w);
 const connectors=new Set(['de','del','la','las','los','el','en','para','con','y']);
 function matching(query){
  const thicknesses=[...normalize(query).matchAll(/(\d+(?:[.,]\d+)?)\s*mm\b/g)].map(m=>Number(m[1].replace(',','.')));
  const terms=words(query).filter(w=>!connectors.has(w)).map(w=>{
   if(/^\d/.test(w))return token=>token===w;
   const stem=w.length>=5?w.replace(/([lnr])es$/,'$1').replace(/([aeiou])s$/,'$1'):w;
   return token=>token.startsWith(stem);
  });
  if(!terms.length)return ()=>true;
  return (family,p)=>{
   const common=[family?.label,family?.description,p.category,p.name,p.subtitle,p.description,p.desc,
    p.catalogDescription,...(p.catalogBenefits||[]),...(p.colors||[])];
   // Todas las medidas solicitadas deben coincidir en una misma presentación.
   const variants=p.presets?.length?p.presets:[{}];
   return variants.some(v=>{
    if(v.published===false)return false;
    if(thicknesses.length){
     const sizes=[...[v.label,v.model,v.format,v.description,p.name,v.thickness&&v.thickness+' mm'].join(' ').matchAll(/(\d+(?:[.,]\d+)?)\s*mm\b/gi)].map(m=>Number(m[1].replace(',','.')));
     if(!thicknesses.every(n=>sizes.includes(n)))return false;
    }
    const values=words([...common,v.label,v.model,v.format,v.description,v.unit,v.yield,
     v.thickness,v.thickness&&'mm',v.width,v.usefulWidth,v.length,(v.width||v.usefulWidth||v.length)&&'m',
     ...(v.benefits||[]),...(v.colors||[])].join(' '));
    return terms.every(test=>values.some(test));
   });
  };
 }
 const models=(c,id)=>{
  const original=(c.products||[]).find(p=>p.id===id);if(!original||original.published===false)return [];
  const siblings=(c.products||[]).filter(p=>p.published!==false&&p.category===original.category&&p.subcategory===original.subcategory);
  const primary=siblings.find(p=>Array.isArray(p.presets)&&p.presets.length)||original;
  const merged={...primary,colors:[...(primary.colors||[])],gallery:[...(primary.gallery||[])],imageSets:Object.fromEntries(Object.entries(primary.imageSets||{}).map(([k,v])=>[k,[...(v||[])]])),colorDescriptions:{...(primary.colorDescriptions||{})},presets:(primary.presets||[]).map(v=>({...v,colors:[...(v.colors||[])],gallery:[...(v.gallery||[])],imageSets:Object.fromEntries(Object.entries(v.imageSets||{}).map(([k,a])=>[k,[...(a||[])]]))}))};
  const thickness=v=>String(v.thickness||v.label?.match(/\d+(?:[.,]\d+)?\s*mm/i)?.[0]||v.name?.match(/\d+(?:[.,]\d+)?\s*mm/i)?.[0]||'').replace(/\s/g,'').replace(',','.').toLowerCase().replace(/mm$/,'');
  // Dos versiones del mismo espesor pueden tener distintos modelos y largos.
  const signature=v=>JSON.stringify([thickness(v)||normalize(v.label||v.name),v.model,v.width,v.usefulWidth,v.length,v.format].map(x=>normalize(x).trim().replace(/(\d),(?=\d)/g,'$1.')));
  for(const sibling of siblings){
   if(sibling.id===primary.id)continue;
   const colors=detectedColors([sibling.name,sibling.description].join(' '));
   merged.colors=[...new Set([...merged.colors,...(sibling.colors||[]),...colors])];
   merged.gallery=[...new Set([...merged.gallery,...(sibling.gallery||[])])];
   for(const [color,photos]of Object.entries(sibling.imageSets||{}))merged.imageSets[color]=[...new Set([...(merged.imageSets[color]||[]),...(photos||[])])];
   const incoming=sibling.presets?.length?sibling.presets:[{label:sibling.name,model:sibling.name,format:sibling.name,thickness:sibling.name?.match(/\d+(?:[.,]\d+)?\s*mm/i)?.[0]?.replace(/\s*mm/i,'').trim()||'',image:sibling.image||'',description:sibling.description||'',colors,technicalSheet:sibling.technicalSheet||null,gallery:[]}];
   for(const candidate of incoming){
    const key=signature(candidate),existing=merged.presets.find(v=>signature(v)===key);
    if(existing){
     existing.colors=[...new Set([...(existing.colors||[]),...(candidate.colors||[])])];
     existing.gallery=[...new Set([...(existing.gallery||[]),...(candidate.gallery||[])])];
     if(!existing.image&&candidate.image)existing.image=candidate.image;
     if(!existing.technicalSheet&&candidate.technicalSheet)existing.technicalSheet=candidate.technicalSheet;
    }else merged.presets.push({...candidate,colors:[...(candidate.colors||[])],gallery:[...(candidate.gallery||[])]});
    if(sibling.image&&colors.length){const primaryColor=colors.find(x=>x==='Verde'&&/verde/i.test(sibling.description||''))||colors[0];merged.imageSets[primaryColor]=[...new Set([...(merged.imageSets[primaryColor]||[]),sibling.image])];}
    for(const color of detectedColors(sibling.description))merged.colorDescriptions[color]=merged.colorDescriptions[color]||sibling.description;
   }
   if(!merged.technicalSheet&&sibling.technicalSheet)merged.technicalSheet=sibling.technicalSheet;
  }
  const internal=typeof products!=='undefined'?(products||[]).find(p=>p.id===primary.id):null;
  if(internal)Object.assign(internal,{colors:merged.colors,gallery:merged.gallery,imageSets:merged.imageSets,colorDescriptions:merged.colorDescriptions,presets:merged.presets,technicalSheet:merged.technicalSheet});
  Object.assign(primary,merged);
  return [{product:primary,model:merged.presets?.[0]||{},index:0,image:merged.image||merged.presets?.[0]?.image,title:primary.name}];
 };
 window.MP_FAMILY_MODELS=models;
 const families=(c,category,q='')=>{
  const result=new Map(),hidden=new Set((c.categories||[]).filter(cat=>cat.visible===false).map(cat=>cat.name));
  for(const p of c.products||[]){
   if(p.published===false||hidden.has(p.category)||category&&p.category!==category)continue;
   const key=p.category+'::'+p.subcategory;
   if(!result.has(key))result.set(key,{category:p.category,key:p.subcategory,label:p.name,image:p.image,description:'',products:[]});
   result.get(key).products.push(p);
  }
  for(const f of c.catalogFamilies||[]){
   const key=f.category+'::'+f.key;
   if(result.has(key))result.set(key,{...result.get(key),...f});
  }
  const match=matching(q);
  return [...result.values()].filter(f=>f.products.some(p=>match(f,p)));
 };
 window.MP_PUBLIC_FAMILIES=families;
 const isBook=Boolean(document.getElementById('heroImage')),name=isBook?'openProduct':'openDetail',original=window[name];if(typeof original!=='function')return;
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 function directoryImage(family){
  const img=make('img');
  img.alt=family.label;
  img.loading='lazy';
  // El catálogo digital ya tiene su propio respaldo de imágenes.
  if(!isBook)img.onerror=()=>{
   img.onerror=null;
   img.classList.add('mp-photo-missing');
   img.alt='Foto no disponible';
   img.src='assets/mpi-emblem.webp';
  };
  img.src=src(family.image);
  return img;
 }
 const src=value=>{if(isBook)return mpiCatalogPhoto(value);if(!value)return '';if(window.MPI_safeImage?.(value))return photo(value);if(/^photo-[a-z0-9-]+$/i.test(value))return 'https://images.unsplash.com/'+value+'?auto=format&fit=crop&w=900&q=80';try{const url=new URL(value,location.href);return ['https:','http:'].includes(url.protocol)?url.href:''}catch{return ''}};
 const dialog=make('dialog'),header=make('div'),title=make('div'),breadcrumb=make('p'),heading=make('h2');
 const grid=make('div'),footer=make('div'),close=make('button','Volver al catálogo');
 dialog.className='mp-family-dialog';
 heading.id='mp-family-heading';
 dialog.setAttribute('aria-labelledby',heading.id);
 header.className='mp-family-head';
 close.type='button';
 close.onclick=()=>dialog.close();
 title.append(breadcrumb,heading);
 header.append(title,close);
 grid.className='mp-family-grid';
 grid.tabIndex=0;
 grid.setAttribute('role','region');
 grid.setAttribute('aria-labelledby',heading.id);
 footer.className='mp-family-footer';
 dialog.append(header,grid,footer);
 document.body.append(dialog);
 const fields=[['model','Modelo'],['format','Formato'],['thickness','Espesor'],['width','Ancho total'],['usefulWidth','Ancho útil'],['length','Largo'],['yield','Rendimiento'],['unit','Unidad']];
 const displayValue=(key,value)=>{
  const unit={thickness:'mm',width:'m',usefulWidth:'m',length:'m'}[key];
  return unit&&/^[0-9., /]+$/.test(String(value).trim())?value+' '+unit:value;
 };
 function showDetails(row){dialog.close();original(row.product.id);if(!isBook){const p=typeof products!=='undefined'?products.find(p=>p.id===row.product.id):null;if(p&&typeof newDetailState==='function'){detailFormState=newDetailState(p,row.index);detailColor=row.model.colors?.[0]||p.colors?.[0]||detailColor;detailFormState.color=detailColor;detailPhoto=0;renderDetail()}}else{const title=document.getElementById('modalTitle');if(title)title.textContent=row.title;const image=document.getElementById('modalImage'),text=document.getElementById('modalDescription');if(image&&row.image)image.src=src(row.image);if(text&&row.model.description)text.textContent=row.model.description;const specs=document.getElementById('modalSpecs');if(specs){specs.replaceChildren();for(const [key,label]of [...fields,['notes','Observaciones']])if(row.model[key]){const item=make('div');item.append(make('b',label),make('span',displayValue(key,row.model[key])));specs.append(item)}}const colors=document.getElementById('modalColors');if(colors){colors.replaceChildren();for(const color of row.model.colors?.length?row.model.colors:row.product.colors||[])colors.append(make('span',color))}}}
 function actionsFor(row,c){
  const actions=make('div'),open=make('button','Ver producto, modelos y fotos');
  actions.className='mp-family-actions';
  open.type='button';
  open.onclick=()=>showDetails(row);
  actions.append(open);
  const number=window.MP_getDepartmentPhone?.(c,'general')||'';
  if(/^[1-9][0-9]{7,14}$/.test(number)){
   const chat=make('a','WhatsApp ↗');
   chat.href='https://wa.me/'+number+'?text='+encodeURIComponent('Quisiera información de '+row.title);
   chat.target='_blank';
   chat.rel='noopener noreferrer';
   actions.append(chat);
  }
  return actions;
 }
 function drawCard(row,c,family,single){
  const {product,model}=row,card=make('article'),info=make('div'),image=src(row.image||family?.image);
  if(image){
   const img=make('img');
   img.alt=row.title;
   img.src=image;
   img.onerror=()=>img.remove();
   card.append(img);
  }
  info.className='mp-family-info';
  if(!single||row.title!==heading.textContent)info.append(make('h3',row.title));
  const description=model.description||product.description||product.desc||'';
  if(single&&family?.description&&family.description!==description)info.append(make('p',family.description));
  if(description)info.append(make('p',description));
  const benefits=model.benefits||product.catalogBenefits||[];
  if(benefits.length){
   const list=make('ul');
   for(const benefit of benefits)list.append(make('li',benefit));
   info.append(list);
  }
  const specs=make('dl');
  for(const [key,label]of fields){
   if(!model[key])continue;
   const field=make('div');
   field.append(make('dt',label),make('dd',displayValue(key,model[key])));
   if(String(model[key]).length>28)field.className='mp-family-wide';
   specs.append(field);
  }
  if(specs.childElementCount){
   let unpaired=null;
   for(const field of specs.children){
    if(field.classList.contains('mp-family-wide')){
     unpaired?.classList.add('mp-family-wide');
     unpaired=null;
    }else unpaired=unpaired?null:field;
   }
   unpaired?.classList.add('mp-family-wide');
   info.append(specs);
  }
  const colors=model.colors?.length?model.colors:product.colors;
  if(colors?.length){
   const palette=make('div'),map=isBook?COLOR_MAP:swatchColors;
   palette.className='mp-family-palette';
   palette.append(make('b','Colores'));
   for(const color of new Set(colors)){
    const chip=make('span',color),hex=map[color];
    if(/^#[0-9a-f]{6}$/i.test(hex))chip.style.setProperty('--tone',hex);
    palette.append(chip);
   }
   info.append(palette);
  }
  card.append(info);
  if(single){
   const hint=make('p','Cada producto puede incluir varios modelos, medidas y colores. Consulta las opciones y la ficha técnica en el detalle.');
   footer.append(hint,actionsFor(row,c));
  }else info.append(actionsFor(row,c));
  return card;
 }
 window[name]=id=>{
  const c=config(),p=c?.products?.find(p=>p.id===id);
  if(!p)return original(id);
  const rows=models(c,id);
  if(!rows.length)return;
  const sort=document.getElementById('sort')?.value;
  if(sort==='asc'||sort==='desc')rows.sort((a,b)=>(sort==='asc'?1:-1)*a.title.localeCompare(b.title,'es'));
  const family=families(c,p.category).find(f=>f.key===p.subcategory);
  breadcrumb.textContent='Catálogo  /  '+p.category;
  heading.textContent=family?.label||p.name;
  let page=0;
  const searchBox=make('input');
  searchBox.type='search';
  searchBox.placeholder='Buscar por nombre, modelo, medida o color';
  searchBox.setAttribute('aria-label','Buscar productos dentro del grupo');
  header.querySelector('input')?.remove();
  if(rows.length>1)header.append(searchBox);
  const draw=()=>{
   const term=searchBox.value.trim().toLowerCase();
   const match=matching(term);
   const matches=rows.filter(row=>match(family,row.product));
   const totalPages=Math.max(1,Math.ceil(matches.length/12));
   page=Math.min(page,totalPages-1);
   const single=matches.length===1;
   grid.replaceChildren();
   footer.replaceChildren();
   dialog.classList.toggle('mp-family-single',single);
   if(!single&&family?.description)grid.append(make('p',family.description));
   for(const row of matches.slice(page*12,page*12+12))grid.append(drawCard(row,c,family,single));
   if(!matches.length)grid.append(make('p','No se encontraron productos con ese nombre o medida.'));
   if(totalPages>1){
    const previous=make('button','← Anterior'),next=make('button','Siguiente →');
    previous.type=next.type='button';
    previous.disabled=page===0;
    next.disabled=page>=totalPages-1;
    previous.onclick=()=>{page--;draw();grid.focus()};
    next.onclick=()=>{page++;draw();grid.focus()};
    footer.append(previous,make('span','Página '+(page+1)+' de '+totalPages),next);
   }
   grid.scrollTop=0;
  };
  searchBox.oninput=()=>{page=0;draw()};
  draw();
  if(!dialog.open)dialog.showModal();
 };
 // Una sola entrada por grupo en todas las categorías: los artículos se abren dentro.
 const directory=make('section');directory.id='mp-family-directory';directory.className='mp-family-directory';
 const target=document.getElementById(isBook?'subcategoryFilters':'subcategories');target?.after(directory);
 const css=make('style');css.textContent=`.mp-family-directory{margin:20px 0}.mp-family-directory h3{color:#f1ca65}.mp-family-directory-grid{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 48px)/4);gap:16px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-padding:2px;padding:4px 2px 12px}.mp-family-directory-grid>article{scroll-snap-align:start;min-width:0}.mp-family-directory-controls{display:flex;justify-content:flex-end;gap:10px;margin:10px 0}.mp-family-directory-controls button{margin:0;padding:8px 16px}.mp-family-directory-grid:focus-visible{outline:2px solid #dfb74e}@media(max-width:1000px){.mp-family-directory-grid{grid-auto-columns:calc((100% - 32px)/3)}}@media(max-width:700px){.mp-family-directory-grid{grid-auto-columns:calc((100% - 16px)/2)}}@media(max-width:450px){.mp-family-directory-grid{grid-auto-columns:85%}}@media(prefers-reduced-motion:reduce){.mp-family-directory-grid{scroll-behavior:auto}}.mp-family-directory article{border:1px solid #6c5c30;border-radius:12px;overflow:hidden;background:#10232b;display:flex;flex-direction:column}.mp-family-directory img{width:100%;height:160px;object-fit:contain;background:#fff}.mp-family-directory article>div{padding:14px;display:flex;flex-direction:column;flex:1}.mp-family-directory p{font-size:.85rem;line-height:1.6}.mp-family-directory button{margin-top:auto;background:#dfb74e;padding:10px;border:0;border-radius:7px;font-weight:700;cursor:pointer}
 #catalogo.mp-family-only .product-carousel-shell,#catalogo.mp-family-only .product-carousel-status,#catalogo.mp-family-only .mpi80-product-meta,#catalogo.mp-family-only #productGrid{display:none!important}
 @media print{.mp-family-dialog{position:static;max-height:none}.mp-family-directory-grid{grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(3,1fr);overflow:visible}.mp-family-directory-controls{display:none}}`;
 document.head.append(css);
 function renderDirectory(){const c=config();if(!c)return;const current=isBook?(typeof currentCategory!=='undefined'?currentCategory:'Todos'):(typeof category!=='undefined'?category:'Todos');const selected=isBook?(typeof currentSub!=='undefined'?currentSub:'Todos'):(typeof subcategory!=='undefined'?subcategory:'Todos');const q=(isBook?(typeof search!=='undefined'?search:''):(typeof query!=='undefined'?query:'')).trim().toLowerCase();
 document.getElementById('catalogo')?.classList.add('mp-family-only');directory.hidden=false;directory.replaceChildren(make('h3','Explora los grupos de '+(current==='Todos'?'nuestro catálogo':current)));const cards=make('div');cards.className='mp-family-directory-grid';cards.tabIndex=0;cards.setAttribute('aria-label','Grupos de productos: desplaza hacia izquierda o derecha');const controls=make('div');controls.className='mp-family-directory-controls';const move=direction=>cards.scrollBy({left:direction*cards.clientWidth,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});for(const [label,direction]of [['\u2190 Anterior',-1],['Siguiente \u2192',1]]){const b=make('button',label);b.type='button';b.onclick=()=>move(direction);controls.append(b)}cards.onkeydown=e=>{if(e.target===cards&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}};
 const entries=families(c,current==='Todos'?null:current,q).filter(f=>selected==='Todos'||selected===f.key);
 if(typeof document.getElementById('sort')?.value==='string'){const order=document.getElementById('sort').value;if(order==='asc')entries.sort((a,b)=>a.label.localeCompare(b.label,'es'));if(order==='desc')entries.sort((a,b)=>b.label.localeCompare(a.label,'es'))}
 for(const family of entries){const card=make('article'),img=directoryImage(family);const body=make('div');body.append(make('h3',family.label));if(family.description)body.append(make('p',family.description));body.append(make('p','Modelos, medidas, colores y fotografías disponibles'));const open=make('button','Ver productos →');open.type='button';open.onclick=()=>window[name](family.products[0].id);body.append(open);card.append(img,body);cards.append(card)}if(!entries.length){const empty=make('p','No encontramos productos. Prueba con otro nombre, medida o categoría.');empty.setAttribute('role','status');cards.append(empty)}controls.hidden=entries.length<2;directory.append(controls,cards)}
 if(typeof window.renderProducts==='function'){const baseRender=window.renderProducts;window.renderProducts=function(...args){const result=baseRender.apply(this,args);renderDirectory();return result}}window.addEventListener('mpi:cms-updated',renderDirectory);window.addEventListener('mpi:catalog-sync',renderDirectory);renderDirectory();
})();
