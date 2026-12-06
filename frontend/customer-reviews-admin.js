(()=>{'use strict';
const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
let section,container,status;
async function load(){
 if(!MP_can('manage_posts'))throw Error('Tu cuenta no tiene permiso para moderar reseñas.');
 const rows=await MP.table('customer_reviews','?select=id,author_name,company_activity,rating,review_text,status,created_at&order=created_at.desc&limit=200');
 container.replaceChildren();
 const pending=rows.filter(r=>r.status==='pending').length,approved=rows.filter(r=>r.status==='approved').length;
 status.textContent= pending+' pendientes · '+approved+' publicadas · '+rows.filter(r=>r.status==='rejected').length+' rechazadas';
 if(!rows.length){container.append(make('p','Todavía no hay reseñas recibidas.'));return}
 for(const r of rows){
  const card=make('article');card.className='mpi-review-admin-card';
  card.append(make('h3',r.author_name+' · '+'★'.repeat(r.rating)+'☆'.repeat(5-r.rating)));
  if(r.company_activity)card.append(make('p',r.company_activity));
  card.append(make('p',r.review_text),make('small',new Date(r.created_at).toLocaleString('es-EC')+' · '+({pending:'Pendiente',approved:'Publicada',rejected:'Rechazada'}[r.status]||r.status)));
  const actions=make('div');
  if(r.status!=='approved')actions.append(button('Aprobar y publicar',async()=>{await MP.update('customer_reviews',r.id,{status:'approved',moderated_at:new Date().toISOString(),moderated_by:MP.session.user.id});await load()}));
  if(r.status!=='rejected')actions.append(button('Rechazar',async()=>{await MP.update('customer_reviews',r.id,{status:'rejected',moderated_at:new Date().toISOString(),moderated_by:MP.session.user.id});await load()}));
  actions.append(button('Eliminar',async()=>{if(confirm('¿Eliminar definitivamente esta reseña?')){await MP.remove('customer_reviews',r.id);await load()}}));
  card.append(actions);container.append(card);
 }
}
function button(label,fn){const b=make('button',label);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}catch(e){status.textContent='Error: '+e.message}finally{b.disabled=false}});return b}
function open(){document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t!==section);load().catch(e=>status.textContent='No se pudieron cargar las reseñas: '+e.message)}
function init(){
 const workspace=document.getElementById('workspace'),nav=workspace?.querySelector('nav');if(!workspace||!nav||document.getElementById('customerReviewsTab'))return;
 section=make('section');section.id='customerReviewsTab';section.className='tab';section.hidden=true;
 section.append(make('h1','Reseñas de clientes'),make('p','Revisa las reseñas recibidas. Solo las aprobadas aparecen en la tienda pública.'));
 status=make('p');status.setAttribute('role','status');container=make('div');section.append(status,button('Actualizar reseñas',()=>load()),container);workspace.append(section);
 const navButton=button('Reseñas de clientes',open);navButton.id='customerReviewsNav';const postsButton=nav.querySelector('[data-tab="postsTab"]');if(postsButton)postsButton.after(navButton);else nav.append(navButton);
 const sync=()=>{navButton.hidden=!MP_can('manage_posts');if(!MP_can('manage_posts')&&section&&!section.hidden){section.hidden=true}};
 window.addEventListener('mp:permissions',sync);window.addEventListener('mp:session-locked',sync);sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
