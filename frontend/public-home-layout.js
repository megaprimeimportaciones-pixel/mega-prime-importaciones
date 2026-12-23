// Disposición pública: contacto con QR en Experiencia, calculadora para clientes y orden de los apartados del CMS.
(()=>{
 if(new URLSearchParams(location.search).get('tool')==='calculator')return;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const config=()=>window.MPI_CMS_ACTIVE||window.MPI_CMS_DEFAULTS||{};
 const style=make('style');style.textContent=`#calculadora[hidden]{display:none!important}#experiencia .feature-grid{grid-template-columns:repeat(auto-fit,minmax(250px,1fr));align-items:stretch}#experiencia #contacto{margin:0;padding:22px;border:1px solid #33474f;border-radius:14px;background:#14242c;min-width:0}#experiencia #contacto h2{font-size:22px;line-height:1.2;margin:0 0 16px}#experiencia #contacto .mp-cards{display:flex;flex-direction:column;gap:10px}#experiencia #contacto .mp-card{padding:12px;font-size:13px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px}#experiencia #contacto .mp-contact-qr{display:block;width:160px;height:160px;max-width:100%;padding:8px;border-radius:8px;background:white}#experiencia #contacto>a{font-size:12px;overflow-wrap:anywhere;display:block;margin-top:10px}#calculadora .mp-public-calc-card{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:26px;border:1px solid #a78a3c;border-radius:16px;background:#14242c}#calculadora h2{margin:0 0 12px}#calculadora .mp-public-calc-buttons{display:flex;flex-wrap:wrap;gap:12px;margin-top:16px}#calculadora p{max-width:760px;line-height:1.5}#calculadora .mp-public-calc-note{font-size:12px;color:#b8c7cf}@media(max-width:650px){#calculadora .mp-public-calc-card{display:block;padding:18px}}`;
 style.textContent+=`
/* Tres pasos visibles, del mismo ancho y altura, con acciones alineadas. */
#experiencia .feature-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:16px!important;align-items:stretch!important;width:100%!important}
#experiencia .feature-card{display:flex!important;flex-direction:column!important;align-items:flex-start!important;min-width:0!important;min-height:190px!important;height:100%!important;padding:18px 20px!important;box-sizing:border-box!important}
#experiencia .feature-card .symbol{font-size:24px!important;line-height:1!important;margin-bottom:2px!important}
#experiencia .feature-card h3{font-size:16px!important;line-height:1.25!important;margin:8px 0!important}
#experiencia .feature-card p{font-size:13px!important;line-height:1.45!important;margin:0 0 14px!important;flex:1 1 auto!important}
#experiencia .feature-card .outline,#experiencia .feature-card .btn{margin-top:auto!important;align-self:flex-start!important}
@media(max-width:820px){#experiencia .feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:560px){#experiencia .feature-grid{grid-template-columns:1fr!important}#experiencia .feature-card{min-height:0!important}}
/* Acceso comercial único: el contacto general se conserva en el CMS, pero no se repite como tarjeta/QR. */
#experiencia #contacto,#mp-integrations #contacto{display:none!important}
#experiencia .feature-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px!important}
#experiencia .feature-card{min-width:0}
@media(max-width:820px){#experiencia .feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:560px){#experiencia .feature-grid{grid-template-columns:1fr!important}}
`;
 style.textContent+=`
/* Altura compacta: espacio y tipografía reducidos, sin cortar textos ni opiniones. */
#resenas.reviews-section{padding:14px 0 12px!important}#resenas .reviews-eyebrow{font-size:9px}#resenas h2{font-size:clamp(21px,2vw,27px);line-height:1.1;margin:4px 0}#resenas .reviews-heading{gap:8px}#resenas .reviews-heading p{font-size:12px;line-height:1.3;margin:3px 0;max-width:760px}#resenas .reviews-grid{gap:10px;margin:10px 0 7px}#resenas .review-card{min-height:0!important;padding:10px 12px!important}#resenas .review-stars{font-size:13px;line-height:1}#resenas .review-card h3{font-size:13px;line-height:1.2;margin:6px 0 4px}#resenas .review-card p,#resenas .review-card blockquote{font-size:12px;line-height:1.3;margin:4px 0}#resenas .review-person{padding-top:6px;font-size:11px}#resenas .reviews-disclaimer{font-size:10px;line-height:1.25}#resenas .reviews-actions .btn{font-size:11px;padding:8px 12px}
#mision-vision.mp-section{padding:20px 22px;max-width:1240px}#mision-vision h2{font-size:24px;margin:6px 0 12px}#mision-vision .mp-mission-vision article{padding:14px}#mision-vision .mp-mission-vision p{font-size:13px;line-height:1.45}
@media(max-width:600px){#resenas .reviews-grid{grid-template-columns:1fr}#mision-vision h2{font-size:22px}}`;
 style.textContent+=`
#experiencia{padding-top:24px;padding-bottom:24px}#experiencia .feature-grid{gap:14px}#experiencia .feature-card{padding:14px 16px;min-height:0}#experiencia .feature-card .symbol{font-size:20px;line-height:1}#experiencia .feature-card h3{font-size:14px;line-height:1.2;margin:6px 0}#experiencia .feature-card p{font-size:12px;line-height:1.4;margin:7px 0 10px}#experiencia .feature-card .outline{font-size:11px;padding:8px 12px}#experiencia #contacto{padding:12px 14px}#experiencia #contacto h2{font-size:17px;line-height:1.2;margin:0 0 7px}#experiencia #contacto .mp-card{display:grid;grid-template-columns:minmax(0,1fr) 96px;align-items:center;gap:10px;padding:7px 9px;text-align:left;font-size:11px}#experiencia #contacto .mp-contact-qr{width:96px;height:96px;padding:4px;margin:0;grid-column:2;grid-row:1}#experiencia #contacto>a{font-size:10px;margin-top:5px}#experiencia #contacto .mp-cards{gap:7px}@media(max-width:600px){#experiencia .feature-card{padding:14px}#experiencia #contacto .mp-card{grid-template-columns:minmax(0,1fr) 108px}#experiencia #contacto .mp-contact-qr{width:108px;height:108px}}`;

/* Presentación de las reseñas. */
style.textContent+=`
#resenas.reviews-section{background:#f7f6f2!important;color:#101820!important;padding:30px 0 24px!important}
#resenas .reviews-eyebrow{display:block;color:#b88718!important;font-size:10px!important;font-weight:900;letter-spacing:1.7px!important}
#resenas h2{font-size:clamp(23px,2.6vw,32px)!important;line-height:1.14!important;margin:5px 0 6px!important;color:#101820!important}
#resenas .reviews-heading{display:flex;align-items:center;justify-content:space-between;gap:16px}
#resenas .reviews-heading p{font-size:13px!important;line-height:1.4!important;color:#4d5961!important;margin:4px 0 0!important;max-width:760px}
#resenas .reviews-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:14px!important;margin:15px 0 10px!important}
#resenas .review-card{position:relative;display:grid;grid-template-columns:42px minmax(0,1fr);column-gap:12px;align-content:center;min-height:84px!important;padding:14px 16px!important;border:1px solid #e8dfcc!important;border-radius:10px!important;background:#fffdfa!important;box-shadow:0 3px 12px rgba(16,24,32,.06)!important}
#resenas .review-card:before{content:none!important}#resenas .review-card{grid-template-columns:42px minmax(0,1fr)!important;column-gap:12px!important}#resenas .mpi-review-bubble{grid-column:1;grid-row:1/4;display:flex;align-items:center;justify-content:center;border-right:1px solid #ead7a9;padding-right:10px}#resenas .mpi-review-bubble svg{width:25px;height:25px;stroke:#d99e16;fill:none;stroke-width:1.8}
#resenas .review-stars{grid-column:2;color:#d99e16!important;font-size:13px!important;margin:0 0 3px!important}
#resenas .review-card h3{grid-column:2;color:#17212a!important;font-size:13px!important;line-height:1.25!important;margin:0 0 3px!important}
#resenas .review-card p,#resenas .review-card blockquote{grid-column:2;color:#46515a!important;font-size:12px!important;line-height:1.35!important;margin:0!important}
#resenas .review-placeholder{border-style:solid!important;background:#fffdfa!important}
#resenas .reviews-actions .btn{font-size:11px!important;padding:9px 13px!important;white-space:nowrap}
@media(max-width:600px){#resenas.reviews-section{padding:23px 0 18px!important}#resenas .reviews-heading{align-items:flex-start;flex-direction:column}#resenas .reviews-grid{grid-template-columns:1fr!important;gap:9px!important}#resenas .review-card{min-height:72px!important}}
`;

 document.head.append(style);

 function prepareReviewPlaceholders(){
  const setText=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value};
  const reviewCards=document.querySelectorAll('#reviewsGrid .review-placeholder');
  const reviewTitles=['Ejemplo de reseña','Ejemplo de experiencia','Ejemplo de proyecto'];
  reviewCards.forEach((card,index)=>{
   const title=card.querySelector('h3'),paragraph=card.querySelector('p');
   setText(title,reviewTitles[index]||'Ejemplo de experiencia');
   setText(paragraph,'Reseña pendiente de autorización y publicación.');
   if(!card.querySelector('.mpi-review-bubble'))card.insertAdjacentHTML('afterbegin','<span class="mpi-review-bubble" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9.3 9.3 0 0 1-4-.9L3 21l1.7-4.2A8.4 8.4 0 1 1 20.5 11.5Z"/><circle cx="8.5" cy="11.5" r=".7" fill="#d99e16"/><circle cx="12" cy="11.5" r=".7" fill="#d99e16"/><circle cx="15.5" cy="11.5" r=".7" fill="#d99e16"/></svg></span>');
  });
 }
 function render(){const c=config(),experience=document.getElementById('experiencia'),reviews=document.getElementById('resenas');
  const reviewForm=document.getElementById('reviewForm');if(reviewForm&&!reviewForm.querySelector('[data-mp-review-back]')){const back=make('button','\u2190 Volver','btn');back.type='button';back.setAttribute('data-mp-review-back','1');back.onclick=()=>{reviewForm.classList.remove('open');const trigger=reviews?.querySelector('.reviews-actions button');trigger?.setAttribute('aria-expanded','false');trigger?.focus({preventScroll:true});reviews?.scrollIntoView({behavior:'smooth',block:'start'})};reviewForm.prepend(back);const bottom=make('button','Cerrar y volver','outline');bottom.type='button';bottom.onclick=back.onclick;reviewForm.append(bottom)}
  window.MPSections.apply(c);
  prepareReviewPlaceholders();
  // Reutilizar el mismo renderizador del CMS: nunca crear un segundo nombre ni un eslogan fijo.
  if(typeof window.MPI_RENDER_HEADER_BRAND==='function')window.MPI_RENDER_HEADER_BRAND(config());
  const contact=document.getElementById('contacto');
  // El contacto general ya está cubierto por el botón flotante global de WhatsApp y los datos del pie.
  // Se conserva la configuración del CMS, pero no se duplica como tarjeta/QR dentro de la experiencia.
  if(contact)contact.remove();
  if(!experience)return;
  // La calculadora se abre desde el paso 02 de la experiencia. No se duplica como banner superior.
  document.getElementById('calculadora')?.remove();
  document.querySelectorAll('.nav .wrap [data-mp-public-calculator]').forEach(link=>link.remove());
 }
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',render);else render();window.addEventListener('mpi:cms-updated',render);


 // Menú principal compacto: mantiene las rutas existentes y agrupa enlaces secundarios.
 (()=>{
  const primary=/^(INICIO|CUBIERTAS|ACABADOS|HERRAMIENTAS|MAQUINARIAS|ACCESORIOS|CALCULADORA|CATÁLOGO DIGITAL)$/i;
  const isPrimary=label=>{const name=String(label||'').trim().replace(/\s+/g,' ');if(window.matchMedia('(max-width: 760px)').matches)return /^(INICIO|CUBIERTAS|CALCULADORA)$/i.test(name);return primary.test(name)};
  let button=null,menu=null,observer=null;
  const style=document.createElement('style');
  style.id='mpi-nav-organizer-v1';
  style.textContent=`
   .nav .wrap .mpi-nav-more-button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;margin-left:auto;padding:0 18px;border:0;border-left:1px solid #3b454b;background:transparent;color:#e8b94e;font:800 13px/1 Inter,Arial,sans-serif;letter-spacing:.04em;white-space:nowrap;cursor:pointer}
   .nav .wrap .mpi-nav-more-button:hover,.nav .wrap .mpi-nav-more-button[aria-expanded="true"]{background:#2b2720;color:#f2cb69}
   .nav .wrap .mpi-nav-more-button[hidden]{display:none!important}
   .mpi-nav-more-menu{position:fixed;z-index:10020;width:min(260px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:7px;border:1px solid rgba(232,185,78,.48);border-radius:10px;background:#101a20;box-shadow:0 14px 36px rgba(0,0,0,.42)}
   .mpi-nav-more-menu[hidden]{display:none!important}
   .mpi-nav-more-menu a{display:flex;align-items:center;min-height:43px;padding:11px 13px;border-radius:7px;color:#f5f6f4;font-size:13px;font-weight:750;text-decoration:none;white-space:normal}
   .mpi-nav-more-menu a:hover,.mpi-nav-more-menu a:focus-visible{background:#2b2720;color:#e8b94e;outline:none}
   .mpi-nav-more-menu a[data-mp-hidden="true"]{display:none!important}
   @media(max-width:720px){.nav .wrap .mpi-nav-more-button{min-height:44px;padding:0 12px;font-size:11px;border-left:0}.mpi-nav-more-menu a{min-height:46px;font-size:14px}}
  `;
  if(!document.getElementById(style.id))document.head.append(style);
  const close=()=>{if(!button||!menu)return;button.setAttribute('aria-expanded','false');menu.hidden=true};
  const position=()=>{if(!button||!menu||menu.hidden)return;const r=button.getBoundingClientRect(),width=Math.min(260,window.innerWidth-24);menu.style.width=width+'px';menu.style.top=Math.min(window.innerHeight-12,Math.max(12,r.bottom+6))+'px';if(r.right-width>=12){menu.style.left='auto';menu.style.right=Math.max(12,window.innerWidth-r.right)+'px'}else{menu.style.left='12px';menu.style.right='auto'}};
  const open=()=>{if(!button||!menu)return;menu.hidden=false;button.setAttribute('aria-expanded','true');position()};
  const organize=()=>{
   const nav=document.querySelector('.nav .wrap');if(!nav)return;
   if(button&&button.parentElement!==nav){button.remove();menu?.remove();button=menu=null}
   if(menu){for(const a of [...menu.querySelectorAll('a')])if(isPrimary(a.textContent))nav.insertBefore(a,button||null)}
   const links=[...nav.querySelectorAll(':scope > a')];
   const secondary=links.filter(a=>!primary.test(a.textContent.trim().replace(/\s+/g,' ')));
   if(!secondary.length&&!(button&&button.parentElement===nav&&menu?.querySelector('a'))){button?.remove();menu?.remove();button=menu=null;return}
   if(!button){
    button=document.createElement('button');button.type='button';button.className='mpi-nav-more-button';button.textContent='MÁS OPCIONES ';button.setAttribute('aria-haspopup','true');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','mpiNavMoreMenu');
    const chevron=document.createElement('span');chevron.setAttribute('aria-hidden','true');chevron.textContent='⌄';button.append(chevron);
    button.addEventListener('click',()=>button.getAttribute('aria-expanded')==='true'?close():open());
    menu=document.createElement('div');menu.id='mpiNavMoreMenu';menu.className='mpi-nav-more-menu';menu.setAttribute('aria-label','Más opciones de navegación');menu.hidden=true;menu.addEventListener('click',e=>{if(e.target.closest('a'))close()});
    document.body.append(menu);nav.append(button);
   }
   for(const a of secondary)menu.append(a);
   const visible=[...menu.querySelectorAll('a')].filter(a=>a.getAttribute('data-mp-hidden')!=='true'&&!a.hidden);
   button.hidden=visible.length===0;
   if(!visible.length)close();
  };
  document.addEventListener('pointerdown',e=>{if(button&&!button.contains(e.target)&&menu&&!menu.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&button?.getAttribute('aria-expanded')==='true'){close();button.focus()}});
  window.addEventListener('resize',()=>{organize();position()});window.addEventListener('scroll',()=>{if(button?.getAttribute('aria-expanded')==='true')close()},{passive:true});
  const start=()=>{organize();const nav=document.querySelector('.nav .wrap');if(nav&&!observer){observer=new MutationObserver(organize);observer.observe(nav,{childList:true,subtree:false})}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
  window.addEventListener('mpi:cms-updated',organize);
 })();

})();
