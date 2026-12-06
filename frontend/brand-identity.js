/* Identidad de marca compartida. El contenido procede exclusivamente del CMS. */
(()=>{
 'use strict';
 const defaults={name:'Mega Prime Importaciones',tagline:'CALIDAD · CONFIANZA · DURABILIDAD'};
 const el=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;if(text!==undefined)node.textContent=text;return node};
 function values(config){
  const brand=config?.branding||{};
  const name=String(brand.name??defaults.name).trim()||defaults.name;
  const tagline=String(brand.tagline??defaults.tagline).trim();
  return {name:name.toLocaleUpperCase('es'),words:tagline.split(/\s*[·•]\s*/).map(s=>s.trim().toLocaleUpperCase('es')).filter(Boolean)};
 }
 function renderAt(host,config,kind){
  if(!host)return;
  const v=values(config),brand=config?.branding||{},header=kind==='header';
  const copyClass=header?'mpi-header-brand-copy':'mpi-footer-brand-copy';
  const nameClass=header?'mpi-header-name':'mpi-footer-name';
  const tagClass=header?'mpi-header-tagline':'mpi-footer-tagline';
  const emblem=host.querySelector(header?'.mpi-brand-emblem':'.mpi-footer-emblem');
  let copy=host.querySelector('.'+copyClass);
  if(!copy){copy=el('span',copyClass+' mpi-brand-copy');if(header)copy.id='mpiHeaderBrandCopy';host.append(copy)}
  // Un único bloque de nombre/eslogan; conservar el emblema y su presentación existente.
  for(const node of [...host.children])if(node!==emblem&&node!==copy)node.remove();
  const title=copy.querySelector('.'+nameClass),tag=copy.querySelector('.'+tagClass);
  const tagline=v.words.join(' · '),signature=JSON.stringify([v.name,v.words]);
  if(copy.dataset.brandSignature!==signature||title?.textContent!==v.name||tag?.textContent!==tagline||tag?.querySelectorAll('.mpi-tagline-dot').length!==Math.max(0,v.words.length-1)){
   const titleNode=el('span',nameClass+' mpi-brand-name');
   if(header)titleNode.id='mpiHeaderName';
   for(const part of v.name.split(/(\bPRIME\b)/)){if(part)titleNode.append(el('span',part==='PRIME'?'mpi-brand-prime':'mpi-brand-white',part))}
   const taglineNode=el('span',tagClass+' mpi-brand-tagline');
   if(header)taglineNode.id='mpiHeaderTagline';
   taglineNode.hidden=!v.words.length;
   v.words.forEach((word,index)=>{
    if(index){const dot=el('span','mpi-tagline-dot',' · ');dot.setAttribute('aria-hidden','true');taglineNode.append(dot)}
    taglineNode.append(el('span','mpi-tagline-gold',word));
   });
   copy.replaceChildren(titleNode,taglineNode);
   copy.dataset.brandSignature=signature;
  }
  const resolve=value=>value==='auto'||!value?'':(/^#[0-9a-f]{6}$/i.test(value)?value:'');
  const resolvedName=resolve(brand[header?'headerNameColor':'footerNameColor']);
  const resolvedTagline=resolve(brand[header?'headerTaglineColor':'footerTaglineColor']);
  for(const node of copy.querySelectorAll('.'+nameClass+' > span'))node.style.color=resolvedName||'';
  for(const node of copy.querySelectorAll('.'+tagClass+' .mpi-tagline-gold'))node.style.color=resolvedTagline||'';
  for(const node of copy.querySelectorAll('.'+tagClass+' .mpi-tagline-dot'))node.style.color='#FFFFFF';
  const label=[v.name,tagline].filter(Boolean).join(' — ');
  if(host.getAttribute('aria-label')!==label)host.setAttribute('aria-label',label);
 }
 const current=()=>window.MPI_CMS_ACTIVE||window.MPI_CMS_DEFAULTS||{};
 const api={
  renderHeader(config=current()){renderAt(document.querySelector('.mpi-header-brand'),config,'header')},
  renderFooter(config=current()){renderAt(document.querySelector('.mpi-footer-lockup'),config,'footer')},
  render(config=current()){api.renderHeader(config);api.renderFooter(config)}
 };
 window.MPI_BRAND=Object.freeze(api);
 window.MPI_RENDER_HEADER_BRAND=config=>api.renderHeader(config||current());
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>api.render(),{once:true});else api.render();
 window.addEventListener('mpi:cms-updated',()=>api.render());
})();
