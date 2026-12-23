(()=>{'use strict';
const $=id=>document.getElementById(id);
const section=$('businessIdentityTab');
if(!section)return;
let docs=[],loaded=false,busy=false;
const status=s=>{const el=$('bizStatus');if(el)el.textContent=s};
const ownerCheck=async()=>{if(!MP.session)throw Error('Inicia sesión como propietario.');const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});if(role!=='owner')throw Error('Solo el propietario puede administrar la identidad legal.');};
function renderDocs(){
 const host=$('bizDocumentList');host.replaceChildren();
 if(!docs.length){const p=document.createElement('p');p.textContent='Todavía no hay documentos privados cargados.';host.append(p);return;}
 for(const doc of docs){
  const row=document.createElement('div');row.className='mp-business-doc-row';
  const name=document.createElement('span');name.textContent=doc.name||'Certificado PDF';
  const open=document.createElement('button');open.type='button';open.textContent='Abrir (enlace temporal)';open.onclick=async()=>{try{const path=doc.path.split('/').map(encodeURIComponent).join('/');const result=await MP.request('/storage/v1/object/sign/business-verification-docs/'+path,{method:'POST',body:{expiresIn:300}});const url=MP_CONFIG.url+'/storage/v1'+result.signedURL;window.open(url,'_blank','noopener');}catch(e){status(e.message)}};
  row.append(name,open);host.append(row);
 }
}
async function load(){
 if(busy)return;busy=true;
 try{
  await ownerCheck();
  const rows=await MP.table('mp_business_identity_private','?id=eq.1&select=id,legal_name,trade_name,entity_type,activity_type,public_visible,visibility_mode,meta_status,document_paths,updated_at');
  const row=rows[0]||{};
  $('bizLegalName').value=row.legal_name||'';
  $('bizTradeName').value=row.trade_name||'';
  $('bizActivity').value=row.activity_type||'Actividad comercial de persona natural';
  $('bizVisibilityMode').value=row.visibility_mode|| (row.public_visible?'discreet':'hidden');
  $('bizMetaStatus').value=row.meta_status||'pending';
  docs=Array.isArray(row.document_paths)?row.document_paths:[];
  renderDocs();loaded=true;status('Datos privados cargados. Modo de visibilidad: '+$('bizVisibilityMode').selectedOptions[0].text+'.');
 }catch(e){status(e.message)}finally{busy=false}
}
async function save(){
 await ownerCheck();
 const legal=$('bizLegalName').value.trim(),trade=$('bizTradeName').value.trim(),activity=$('bizActivity').value.trim();
 if(!legal||!trade||!activity)throw Error('Completa el nombre legal, el nombre comercial y la actividad.');
 const visibilityMode=$('bizVisibilityMode').value;const visible=visibilityMode!=='hidden';
 const result=await MP.request('/rest/v1/rpc/save_mp_business_identity_v2',{method:'POST',body:{
  p_legal_name:legal,p_trade_name:trade,p_activity_type:activity,p_public_visible:visible,p_visibility_mode:visibilityMode,
  p_meta_status:$('bizMetaStatus').value,p_document_paths:docs
 }});
 if(!result)throw Error('Supabase no confirmó el guardado.');
 status('Identidad legal guardada. Modo de visibilidad: '+$('bizVisibilityMode').selectedOptions[0].text+'.');
 window.dispatchEvent(new Event('mp:business-identity-saved'));
}
$('bizSave').addEventListener('click',async()=>{
 if(busy)return;busy=true;$('bizSave').disabled=true;status('Guardando…');
 try{await save()}catch(e){status(e.message)}finally{busy=false;$('bizSave').disabled=false}
});
$('bizUploadDocuments').addEventListener('click',async()=>{
 if(busy)return;const files=[...($('bizDocuments').files||[])];if(!files.length){status('Selecciona uno o más certificados PDF.');return}
 busy=true;$('bizUploadDocuments').disabled=true;status('Subiendo documentos al almacenamiento privado…');
 try{
  await ownerCheck();
  for(const file of files){
   if(file.type!=='application/pdf'||file.size>10485760)throw Error('Cada archivo debe ser PDF y pesar como máximo 10 MB.');
   const path=MP.session.user.id+'/'+crypto.randomUUID()+'.pdf';
   await MP.request('/storage/v1/object/business-verification-docs/'+path,{method:'POST',body:file,headers:{'Content-Type':'application/pdf','x-upsert':'false'}});
   docs.push({path,name:file.name,size:file.size,uploaded_at:new Date().toISOString()});
  }
  $('bizDocuments').value='';renderDocs();await save();status('Documentos subidos y registrados de forma privada.');
 }catch(e){status(e.message)}finally{busy=false;$('bizUploadDocuments').disabled=false}
});
const tab=document.querySelector('[data-tab="businessIdentityTab"]');
tab?.addEventListener('click',()=>{if(!loaded)void load()});
window.addEventListener('mp:business-identity-saved',()=>{loaded=false});
})();
