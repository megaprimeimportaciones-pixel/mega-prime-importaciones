(()=>{
const host=document.getElementById('contactsTab');
const label=document.createElement('label');label.textContent='Importar contactos (DOCX, XLS, XLSX, PDF, CSV)';const file=document.createElement('input');file.type='file';file.accept='.docx,.xls,.xlsx,.pdf,.txt,.csv';label.append(file);host.prepend(label);
let importGeneration=0;
file.onchange=run(async()=>{
 const request=++importGeneration,selected=file.files[0],phones=$('phones');
 if(!selected||!canReadCampaigns())return;
 if(phones.value.trim()&&!confirm('¿Reemplazar los números escritos con los del archivo?')){file.value='';return}
 const before=phones.value,account=MP.session.user.id;
 const numbers=await MP_importContacts(selected);
 if(request!==importGeneration||!canReadCampaigns()||MP.session.user.id!==account)return;
 if(phones.value!==before||!numbers.length){
  file.value='';
  say(numbers.length?'Se conservaron los números que editaste. Selecciona el archivo de nuevo para importarlo.':'No se encontraron números en el archivo.');
  return;
 }
 phones.value=numbers.join('\n');
 say('Extracción completada. Corrige los números sin código de país y revisa antes de guardar. No se ha enviado ningún mensaje.');
});
const exportX=button('Exportar Excel',async()=>{const XLSX=await window.MP_loadXlsx();const {valid}=normalize();const b=XLSX.utils.book_new();XLSX.utils.book_append_sheet(b,XLSX.utils.aoa_to_sheet([['telefono'],...valid.map(n=>[n])]),'Contactos');XLSX.writeFile(b,'contactos.xlsx')});host.append(exportX);
const section=document.createElement('div');section.innerHTML='<h2>Mensajería por WhatsApp Business</h2><p>Requiere proveedor configurado y plantilla aprobada por Meta con un parámetro de texto. El envío se ejecuta en el servidor, mediante cola persistente.</p><label>Nombre de campaña<input id="campaignName"></label><label>Plantilla aprobada<input id="campaignTemplate"></label><label>Código de idioma<input id="campaignLanguage" value="es"></label><label>Mensaje para el parámetro de la plantilla<textarea id="campaignMessage"></textarea></label><label>Imagen HTTPS (solo plantilla con cabecera de imagen)<input id="campaignImage" type="url"></label><div id="campaigns"></div>';host.append(section);
// Nunca recordar una autorización, el archivo importado ni los destinatarios.
const campaignFields=['campaignName','campaignTemplate','campaignMessage','campaignImage','campaignLanguage'];
const campaignValues=()=>Object.fromEntries(campaignFields.map(id=>[id,$(id).value]));
const original=JSON.stringify(campaignValues());
window.MPDrafts?.register('campaign',{allowed:canReadCampaigns,restore(data){
 for(const id of campaignFields)if(typeof data[id]==='string')$(id).value=data[id];
}});
window.MPDrafts?.register('list',{allowed:canReadCampaigns,restore(data){
 if(typeof data.name==='string')$('listName').value=data.name;
}});
$('listName').oninput=()=>$('listName').value?window.MPDrafts?.save('list',{name:$('listName').value}):window.MPDrafts?.clear('list');
section.addEventListener('input',()=>{
 const values=campaignValues();
 if(JSON.stringify(values)===original)window.MPDrafts?.clear('campaign');
 else window.MPDrafts?.save('campaign',values);
});
section.insertBefore(button('Confirmar autorización y poner en cola',async()=>{const {valid,invalid}=normalize();if(!valid.length||invalid.length||!$('consent').checked)throw Error('Revisa números y autorización');for(const id of ['campaignName','campaignTemplate','campaignMessage'])if(!$(id).value.trim())throw Error('Completa campaña, plantilla y mensaje');if(!confirm('¿Confirmas la autorización y el envío a '+valid.length+' contactos?'))return;const image=$('campaignImage').value;if(image&&!/^https:\/\//.test(image))throw Error('La imagen debe usar HTTPS');const submitted=JSON.stringify(campaignValues());const [campaign]=await MP.insert('campaigns',{name:$('campaignName').value,template:$('campaignTemplate').value,language:$('campaignLanguage').value,message:$('campaignMessage').value,image:image||null,consent_at:new Date().toISOString()});await MP.request('/rest/v1/rpc/enqueue_campaign',{method:'POST',body:{campaign:campaign.id,phones:valid}});if(submitted===JSON.stringify(campaignValues()))window.MPDrafts?.clear('campaign');await campaigns();say('Campaña en cola. El servidor procesará los envíos si está configurado y en ejecución.')}),$('campaigns'));
let generation=0,loading=false;
function canReadCampaigns(){
 return !!MP.session&&member?.role==='owner'&&!$('workspace').hidden;
}
function clearContacts(){
 importGeneration++;generation++;loading=false;
 file.value='';$('consent').checked=false;
 for(const id of ['phones','listName','campaignName','campaignTemplate','campaignMessage','campaignImage'])$(id).value='';
 $('campaignLanguage').value='es';
 $('lists').replaceChildren();$('campaigns').replaceChildren();
}
window.addEventListener('mp:session-locked',clearContacts);
window.addEventListener('mp:permissions',()=>{if(!canReadCampaigns())clearContacts()});
async function campaigns(){
 if(!canReadCampaigns())return;
 const request=++generation;
 loading=true;
 try{
  // Transferir los totales por estado y solo el detalle de las incidencias.
  const states=['pendiente','procesando','enviado','fallido','incierto','cancelado'];
  const totals=states.map(key=>key+':message_queue(count)').join(',');
  const filters=states.map(key=>'&'+key+'.status=eq.'+key).join('');
  const rows=await MP.table('campaigns','?select=id,name,'+totals+',issues:message_queue(error)&order=created_at.desc,id.desc&limit=30&issues.error=not.is.null&issues.limit=1000'+filters);
  if(request!==generation||!canReadCampaigns())return;
  $('campaigns').replaceChildren();
  for(const c of rows){
   const counts={};
   for(const key of states){
    const count=Number(c[key]?.[0]?.count||0);
    if(count)counts[key]=count;
   }
   const total=Object.values(counts).reduce((sum,n)=>sum+n,0);
   const a=card('campaigns',c.name,JSON.stringify(counts));
   const p=document.createElement('progress');
   p.max=total||1;
   p.value=total-(counts.pendiente||0)-(counts.procesando||0);
   p.setAttribute('aria-label','Progreso de campaña');
   a.append(p,button('Cancelar pendientes',async()=>{await MP.update('campaigns',c.id,{cancelled:true});await campaigns()}));
   if(c.issues?.length){
    const e=document.createElement('p');
    e.textContent=c.issues.map(j=>j.error).join(' · ');
    a.append(e);
   }
  }
 }finally{if(request===generation)loading=false}
}
section.insertBefore(button('Actualizar progreso',campaigns),$('campaigns'));
setInterval(()=>{if(!document.hidden&&!host.hidden&&!loading&&canReadCampaigns())run(campaigns)()},30000);
})();
