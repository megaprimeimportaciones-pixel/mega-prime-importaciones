(()=>{'use strict';
const KEY='mega_prime_reviews_pending_v8';
const visitor=()=>{let id=localStorage.getItem('mpi_review_visitor');if(!/^[0-9a-f-]{36}$/i.test(id||'')){id=crypto.randomUUID();localStorage.setItem('mpi_review_visitor',id)}return id};
async function submit(name,company,rating,review){return MP.request('/rest/v1/rpc/submit_customer_review',{method:'POST',auth:false,body:{p_visitor:visitor(),p_name:name,p_company:company,p_rating:rating,p_review:review,p_consent:true}})}
async function migrateLocal(){
 let arr;try{arr=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return}
 if(!Array.isArray(arr)||!arr.length)return;
 let remaining=[...arr],migrated=0;
 for(const item of arr){
  try{await submit(String(item.name||'').trim(),String(item.role||'').trim(),Number(item.rating),String(item.comment||'').trim());migrated++;remaining.shift();localStorage.setItem(KEY,JSON.stringify(remaining))}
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
window.submitReview=async function(e){
 e.preventDefault();const form=e.target,status=document.getElementById('reviewStatus'),button=form.querySelector('button[type=submit]');
 const name=document.getElementById('reviewName').value.trim(),role=document.getElementById('reviewRole').value.trim(),rating=Number(document.getElementById('reviewRating').value),comment=document.getElementById('reviewComment').value.trim();
 if(!name||comment.length<15||rating<1||rating>5||!document.getElementById('reviewConsent').checked)return;
 button.disabled=true;status.textContent='Enviando reseña para revisión…';
 try{await submit(name,role,rating,comment);status.textContent='Tu reseña fue recibida y quedó pendiente de aprobación. Gracias por compartir tu experiencia.';form.reset()}
 catch(err){status.textContent='No se pudo enviar la reseña. Tus datos permanecen en el formulario; inténtalo nuevamente. '+err.message}
 finally{button.disabled=false}
};
async function start(){if(!window.MP?.request)return;await migrateLocal();await loadApproved()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
