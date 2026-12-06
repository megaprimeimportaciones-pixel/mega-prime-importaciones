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
async function loadApproved(){
 const grid=document.getElementById('reviewsGrid');if(!grid)return;
 try{
  const rows=await MP.publicTable('customer_reviews','?select=id,author_name,company_activity,rating,review_text,created_at&status=eq.approved&order=created_at.desc&limit=12');
  if(!rows.length)return;
  grid.replaceChildren();
  for(const r of rows){const card=document.createElement('article');card.className='review-card';const stars=document.createElement('div');stars.className='review-stars';stars.textContent='★'.repeat(r.rating)+'☆'.repeat(5-r.rating);const title=document.createElement('h3');title.textContent=r.author_name;const body=document.createElement('p');body.textContent=r.review_text;card.append(stars,title);if(r.company_activity){const role=document.createElement('small');role.textContent=r.company_activity;card.append(role)}card.append(body);grid.append(card)}
 }catch(e){console.warn('No se pudieron cargar reseñas publicadas:',e.message)}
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
window.submitReview=async e=>{if(e?.target){e.preventDefault();e.target.requestSubmit?.()}};
async function start(){if(!window.MP?.request)return;bindForms();await migrateLocal();await loadApproved()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
