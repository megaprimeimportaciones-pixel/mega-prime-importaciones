(()=>{'use strict';
const KEY='mega_prime_reviews_pending_v8';
const visitor=()=>{let id=localStorage.getItem('mpi_review_visitor');if(!/^[0-9a-f-]{36}$/i.test(id||'')){id=crypto.randomUUID();localStorage.setItem('mpi_review_visitor',id)}return id};
async function submit(name,company,rating,review){return MP.request('/rest/v1/rpc/submit_customer_review',{method:'POST',auth:false,body:{p_visitor:visitor(),p_name:name,p_company:company,p_rating:rating,p_review:review,p_consent:true}})}
async function migrateLocal(){
 let arr;try{arr=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return}
 if(!Array.isArray(arr)||!arr.length)return;
 let remaining=[...arr],migrated=0;
 for(const item of arr){
  try{await submit(String(item.name||'').trim(),String(item.role||item.company||'').trim(),Number(item.rating),String(item.comment||item.review||'').trim());migrated++;remaining.shift();localStorage.setItem(KEY,JSON.stringify(remaining))}
  catch(error){console.warn('Reseña local pendiente de sincronizar:',error.message);break}
 }
 if(migrated)console.info('Reseñas locales transferidas a revisión central:',migrated);
}
const previewSize=2;
const batchSize=100;
function readReviews(limit,offset=0){
 return MP.publicTable('customer_reviews',
  '?select=id,author_name,company_activity,rating,review_text,created_at&status=eq.approved'+
  '&order=created_at.desc,id.desc&limit='+limit+'&offset='+offset);
}
function makeCard(review){
 const card=document.createElement('article');
 card.className='review-card';
 const meta=document.createElement('div');
 meta.className='review-meta';
 const person=document.createElement('div');
 const name=document.createElement('h3');
 name.textContent=review.author_name||'Cliente';
 person.append(name);
 if(review.company_activity){
  const role=document.createElement('small');
  role.textContent=review.company_activity;
  person.append(role);
 }
 const rating=Math.min(5,Math.max(1,Math.round(Number(review.rating)||5)));
 const stars=document.createElement('div');
 stars.className='review-stars';
 stars.setAttribute('role','img');
 stars.setAttribute('aria-label',rating+' de 5 estrellas');
 stars.textContent='★'.repeat(rating)+'☆'.repeat(5-rating);
 meta.append(person,stars);
 const body=document.createElement('p');
 body.textContent=review.review_text;
 card.append(meta,body);
 return card;
}
async function loadApproved(){
 const grid=document.getElementById('reviewsGrid');
 const toggle=document.getElementById('reviewsToggle');
 const status=document.getElementById('reviewsNotice');
 if(!grid||!toggle||!status)return;
 let rows=[],manual=[],expanded=false,complete=false;
 function render(){
  const reviews=rows.concat(manual);
  const visible=expanded?reviews:reviews.slice(0,previewSize);
  grid.replaceChildren(...visible.map(makeCard));
  toggle.hidden=reviews.length<=previewSize;
  toggle.textContent=expanded?'Ver menos':'Ver más reseñas';
  toggle.setAttribute('aria-expanded',String(expanded));
 }
 function updateManual(){
  const items=window.MPI_CMS_ACTIVE?.reviews?.items||[];
  manual=items.filter(r=>r?.approved&&r.permissionConfirmed&&String(r.text||'').trim())
   .map(r=>({author_name:r.name,company_activity:r.role,rating:r.stars,review_text:r.text}));
  render();
 }
 window.addEventListener('mpi:cms-updated',updateManual);
 updateManual();
 toggle.addEventListener('click',async event=>{
  if(toggle.disabled)return;
  const keyboard=event.detail===0;
  status.textContent='';
  if(!expanded&&!complete){
   toggle.disabled=true;
   toggle.textContent='Cargando reseñas…';
   try{
    // Empezar por la más reciente por si se aprobaron reseñas desde la primera visita.
    const all=new Map();
    for(let offset=0;;offset+=batchSize){
     const batch=await readReviews(batchSize,offset);
     const previous=all.size;
     for(const r of batch)all.set(r.id,r);
     if(batch.length<batchSize)break;
     if(all.size===previous)throw Error('Página de reseñas repetida');
    }
    rows=[...all.values()];
    complete=true;
   }catch(e){
    status.textContent='No se pudieron cargar todas las reseñas. Vuelve a intentarlo.';
    render();
    return;
   }finally{toggle.disabled=false}
  }
  expanded=!expanded&&rows.length+manual.length>previewSize;
  render();
  const target=expanded?grid.children[previewSize]:grid;
  if(keyboard){
   target.tabIndex=-1;
   target.focus({preventScroll:true});
  }
  target.scrollIntoView({block:expanded?'nearest':'start'});
 });
 try{
  // Una fila adicional basta para saber si hay más opiniones.
  rows=await readReviews(previewSize+1);
  complete=rows.length<=previewSize;
  render();
 }catch(e){
  console.warn('No se pudieron cargar reseñas publicadas:',e.message);
 }
}
function field(form,ids){for(const id of ids){const el=form.querySelector('#'+id);if(el)return el}return null}
function bindForms(){
 const forms=new Set([...document.querySelectorAll('#reviewForm,form[action="/reviews"],.review-form')]);
 for(const form of forms){
  if(form.dataset.mpiReviewsBound==='true')continue;form.dataset.mpiReviewsBound='true';
  form.addEventListener('submit',async e=>{
   e.preventDefault();
   const nameEl=field(form,['reviewName','reviewer-name']),companyEl=field(form,['reviewRole','reviewer-company']),ratingEl=field(form,['reviewRating','reviewer-rating']),commentEl=field(form,['reviewComment','reviewer-comment']),consentEl=field(form,['reviewConsent','reviewer-consent']);
   const status=field(form,['reviewStatus','reviewer-status'])||(()=>{const p=document.createElement('p');p.className='review-status';p.setAttribute('role','status');form.append(p);return p})();
   const button=form.querySelector('button[type="submit"],button:not([type])');
   const name=nameEl?.value.trim()||'',company=companyEl?.value.trim()||'',rating=Number(ratingEl?.value),review=commentEl?.value.trim()||'';
   if(!name||review.length<15||rating<1||rating>5||!consentEl?.checked){status.textContent='Completa los campos obligatorios y autoriza la revisión de tu reseña.';return}
   if(button)button.disabled=true;status.textContent='Enviando reseña para revisión…';
   try{await submit(name,company,rating,review);status.textContent='Tu reseña fue recibida y quedó pendiente de aprobación. Gracias por compartir tu experiencia.';form.reset()}
   catch(err){status.textContent='No se pudo enviar la reseña. Tus datos permanecen en el formulario; inténtalo nuevamente. '+err.message}
   finally{if(button)button.disabled=false}
  });
 }
}
window.submitReview=e=>{if(e?.preventDefault)e.preventDefault()};
async function start(){if(!window.MP?.request)return;bindForms();await migrateLocal();await loadApproved()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
