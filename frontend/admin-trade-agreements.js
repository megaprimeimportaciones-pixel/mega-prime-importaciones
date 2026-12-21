(()=> {
 // Reutilizar solo la fuente privada leída y verificada al reprocesar el mismo acuerdo.
 const recoveredFiles=new WeakMap();
 const workspace=document.getElementById('workspace');if(!workspace||!window.MP)return;
 const nav=workspace.querySelector('nav');if(!nav)return;
 const tab=document.createElement('section');tab.id='tradeAgreementsTab';tab.className='tab';tab.hidden=true;tab.innerHTML=`
 <style>
 #tradeAgreementsTab .ta-card{background:#fff!important;border:1px solid #cbd6e0;border-radius:12px;padding:16px;margin:12px 0;color:#24384a!important;opacity:1!important}
 #tradeAgreementsTab .ta-card *,#tradeAgreementsTab .ta-card summary,#tradeAgreementsTab .ta-card p,#tradeAgreementsTab .ta-card strong,#tradeAgreementsTab .ta-card h2{color:#24384a!important;opacity:1!important}
 #tradeAgreementsTab .ta-card .ta-meta{color:#40566a!important}
 #tradeAgreementsTab .ta-card .ta-status{color:#173750!important;font-weight:800}
 #tradeAgreementsTab .ta-card a{color:#805600!important}
 #tradeAgreementsTab .ta-card button{background:#173750!important;color:#fff!important}
 #tradeAgreementsTab .ta-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
 #tradeAgreementsTab label,#tradeAgreementsTab .ta-card label{display:flex;flex-direction:column;gap:5px;font-weight:700;font-size:.88rem;color:#24384a!important}
 #tradeAgreementsTab input,#tradeAgreementsTab select{padding:10px;border:1px solid #8da1b2;border-radius:7px;min-width:0;width:100%;min-height:44px;background:#fff!important;color:#172b3b!important;opacity:1!important;-webkit-text-fill-color:#172b3b!important}
 #tradeAgreementsTab input::placeholder{color:#64788a!important;opacity:1}
 #tradeAgreementsTab input:focus,#tradeAgreementsTab select:focus{outline:3px solid #e7b84f!important;outline-offset:1px;border-color:#8b650d}
 #tradeAgreementsTab input[type=file]{background:#f4f7fa!important;color:#172b3b!important}
 #tradeAgreementsTab .ta-meta{color:#526779!important;font-size:.86rem;line-height:1.5}
 #tradeAgreementsTab .ta-status{font-weight:700;color:#24384a!important}
 #tradeAgreementsTab .ta-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
 #tradeAgreementsTab .ta-error{color:#9b1c1c!important;white-space:pre-wrap}
 #tradeAgreementsTab .ta-good{color:#12613f!important}
 #tradeAgreementsTab a{color:#805600!important;text-decoration:underline}
 #tradeAgreementsTab table{width:100%;border-collapse:collapse;color:#24384a!important}
 #tradeAgreementsTab th,#tradeAgreementsTab td{padding:8px;border-bottom:1px solid #d5dfe7;text-align:left;font-size:.84rem;color:#24384a!important}
 #tradeAgreementsTab th{background:#e8eff5!important;color:#172b3b!important}
 #tradeAgreementsTab button{background:#173750!important;color:#fff!important;border:1px solid #31536d!important;border-radius:8px;padding:10px 14px;font-weight:700}
 #tradeAgreementsTab button:disabled{opacity:.55}
 #tradeAgreementsTab summary{color:#172b3b!important;cursor:pointer}
 #tradeAgreementsTab .ta-meta strong{color:#172b3b!important}
 @media(max-width:760px){#tradeAgreementsTab .ta-grid{grid-template-columns:1fr}}
 </style>
 <h1>Acuerdos comerciales y preferencias TLC</h1>
 <p>Control de plantillas oficiales, versiones, vigencia y publicación de preferencias arancelarias. Solo el propietario puede cargar y aprobar versiones.</p>
 <div id="taStatus" role="status" aria-live="polite"></div><div class="ta-actions"><button type="button" id="taDownloadTemplate">Descargar formato normalizado TLC (Excel)</button></div>
 <div id="taAgreementList"></div>
 <details class="ta-card" id="taUploadDetails"><summary><strong>Cargar actualización de un acuerdo comercial</strong></summary>
 <form id="taUploadForm">
 <div class="ta-grid" style="margin-top:14px">
 <label>Acuerdo comercial<select id="taAgreement" required></select></label>
 <label>Tipo de cronograma<select id="taMethod"><option value="annual_schedule">Desgravación anual</option><option value="fixed_rate">Preferencia fija</option></select></label>
 <label>País de origen (código ISO)<input id="taOriginCode" maxlength="3" placeholder="CN" required></label>
 <label>Nombre del país<input id="taOriginName" placeholder="China" required></label>
 <label>Nombre del acuerdo<input id="taTitle" placeholder="Tratado de Libre Comercio Ecuador–China" required></label>
 <label>Código interno<input id="taCode" placeholder="EC-CHINA" required></label>
 <label>Fecha de inicio de vigencia<input id="taFrom" type="date" required></label>
 <label>Fecha de caducidad / fin de vigencia<input id="taTo" type="date" required></label>
 <label>Fuente oficial (URL)<input id="taSourceUrl" type="url" placeholder="https://sitio-oficial.gob.ec/..." required></label>
 <label>Archivo oficial Excel o CSV<input id="taDataFile" type="file" accept=".xlsx,.xls,.csv" required></label>
 </div>
 <p class="ta-meta">El archivo oficial original TARIFF-ECUADOR-SPANISH.xlsx se carga directamente, sin copiar ni convertir a otra plantilla: se omiten filas de capítulos y partidas de agrupación y se procesan únicamente las 8.260 subpartidas nacionales de 10 dígitos con sus 20 años. También se admiten formatos normalizados. Los formatos no reconocidos se rechazan; no se inventan tasas. Para importaciones desde China hacia Ecuador, utiliza el archivo TARIFF ECUADOR-SPANISH del <a href="https://www.produccion.gob.ec/cronogramas-de-desgravacion/" target="_blank" rel="noopener">portal oficial de cronogramas del MPCEIP</a> y confirma que el cronograma corresponde a la parte importadora.</p>
 <div class="ta-actions"><button type="submit">Validar, comparar y guardar borrador</button></div>
 </form></details>
 <div class="ta-card" id="taDiff" hidden></div>
 <div class="ta-card" id="taVersions"><h2>Historial de versiones</h2><p class="ta-meta">Selecciona un acuerdo para consultar sus cargas anteriores.</p></div>
 `;
 workspace.append(tab);
 const navButton=document.createElement('button');navButton.type='button';navButton.textContent='Plantillas y actualizaciones TLC';navButton.dataset.permission='manage_visibility';navButton.dataset.moduleKey='calculators';nav.append(navButton);
 const $=id=>document.getElementById(id),status=(msg,error=false)=>{$('taStatus').textContent=msg;$('taStatus').className=error?'ta-error':'ta-good'};
 let agreements=[],selectedAgreement=null,lastDiff=null;
 let formOwner=null,loadNumber=0,historyNumber=0;
 const allowedAccount=()=>window.MP_can?.('manage_visibility')&&window.MP_enabledModules?.has('calculators')!==false?MP.session?.user?.id:null;
 const edited=new Set();
 const form=$('taUploadForm');
 const localFields=['taMethod','taOriginCode','taOriginName','taTitle','taCode','taFrom','taTo','taSourceUrl'];
 let pendingDraft=null,fileId=null;
 window.MPDrafts?.register('trade',{
  allowed:()=>!!allowedAccount(),
  restore(data){
   // Esperar la validación del propietario y la lista real de acuerdos antes de aplicar los cambios.
   if(data?.fields&&allowedAccount())pendingDraft={account:allowedAccount(),data};
  }
 });
 function markEdit(event){
  if(!formOwner||formOwner!==allowedAccount()||form.inert)return;
  const id=event.target.id;
  edited.add(id);
  if(!window.MPDrafts)return;
  if(id==='taDataFile'){
   if(event.type!=='change')return;
   if(fileId)window.MPDrafts.file('trade',fileId,null);
   const file=event.target.files[0];
   fileId=file?crypto.randomUUID():null;
   if(file)window.MPDrafts.file('trade',fileId,file);
  }
  const fields={};
  for(const key of localFields)if(edited.has(key))fields[key]=$(key).value;
  window.MPDrafts.save('trade',{agreement:$('taAgreement').value,fields,fileId});
 }
 function restoreUpload(data){
  $('taUploadDetails').open=true;
  edited.add('taAgreement');
  for(const id of localFields){
   if(typeof data.fields[id]!=='string'||$(id).disabled)continue;
   $(id).value=data.fields[id];
   edited.add(id);
  }
  if(!data.fileId)return;
  const account=formOwner;
  fileId=data.fileId;
  window.MPDrafts.readFile('trade',fileId).then(file=>{
   if(account!==formOwner||account!==allowedAccount()||fileId!==data.fileId||$('taDataFile').files.length)return;
   try{
    if(!file)throw Error();
    const transfer=new DataTransfer();
    transfer.items.add(file);
    $('taDataFile').files=transfer.files;
    if(!$('taDataFile').files.length)throw Error();
   }catch{status('Vuelve a seleccionar el archivo del acuerdo. Se conservaron los demás campos.',true)}
  });
 }
 form.addEventListener('input',markEdit);
 form.addEventListener('change',markEdit);
 function newAgreementFields(enabled){
  for(const id of ['taOriginCode','taOriginName','taTitle','taCode'])$(id).disabled=!enabled;
 }
 function revoke(){
  ++loadNumber;++historyNumber;
  pendingDraft=fileId=null;
  formOwner=selectedAgreement=lastDiff=null;agreements=[];edited.clear();
  navButton.hidden=true;tab.hidden=true;
  form.inert=false;form.reset();newAgreementFields(false);$('taUploadDetails').open=false;
  for(const id of ['taAgreement','taAgreementList','taVersions','taDiff','taStatus'])$(id).replaceChildren();
  $('taDiff').hidden=true;
 }
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const normalize=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
 const get=(row,...keys)=>{const map=Object.fromEntries(Object.entries(row).map(([k,v])=>[normalize(k),v]));for(const key of keys){const k=normalize(key);if(Object.prototype.hasOwnProperty.call(map,k))return map[k]}return undefined};
 const numRaw=value=>{const raw=String(value??'').trim().replace(',','.').replace(/%$/,'').trim();if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))return null;const n=Number(raw);return Number.isFinite(n)?(Math.abs(n)<1e-10?0:n):null};
 const tariffCodeRaw=value=>{if(value===null||value===undefined||value==='')return '';if(typeof value==='number'){if(!Number.isSafeInteger(value)||value<0)return '';return String(value)}const raw=String(value).trim();if(raw.startsWith('-'))return '';if(/[eE][+-]?\d+/.test(raw)){const n=Number(raw);return Number.isSafeInteger(n)&&n>=0?String(n):''}return raw.replace(/[.\s-]/g,'').replace(/[^0-9]/g,'')};
 const officialTariffCodeRaw=value=>{if(value===null||value===undefined||value==='')return '';if(typeof value==='number'){if(!Number.isSafeInteger(value)||value<0)return '';const digits=String(value);return digits.length===9?digits.padStart(10,'0'):digits.length===10?digits:''}const raw=String(value).trim();if(raw.startsWith('-'))return '';let digits;if(/[eE][+-]?\d+/.test(raw)){const n=Number(raw);if(!Number.isSafeInteger(n)||n<0)return '';digits=String(n)}else digits=raw.replace(/[^0-9]/g,'');return digits.length===9?digits.padStart(10,'0'):digits.length===10?digits:''};
 const arrayRaw=value=>String(value??'').split(/[|;]/).map(x=>x.trim()).filter(Boolean);
 function showTab(){
  const account=allowedAccount();
  if(!account||navButton.disabled)return;
  if(formOwner&&formOwner!==account)revoke();
  formOwner=account;navButton.hidden=false;
  document.querySelectorAll('#workspace .tab').forEach(x=>x.hidden=x!==tab);
  if(pendingDraft)form.inert=true;
  loadAll(true).catch(e=>status(e.message,true));
 }
 navButton.addEventListener('click',showTab);
 $('taDownloadTemplate').addEventListener('click',async()=>{
  let XLSX;
  try{XLSX=await window.MP_loadXlsx()}catch(error){return status(error.message,true)}
  const wb=XLSX.utils.book_new(),rows=[['tariff_code','description','category_code','base_rate_raw','fixed_preferential_rate','annual_schedule_raw'],['0101210000','Descripción de ejemplo','A0','15','','0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0']];const ws=XLSX.utils.aoa_to_sheet(rows);if(ws.A2){ws.A2.t='s';ws.A2.v='0101210000';ws.A2.z='@'}ws['!cols']=[{wch:20},{wch:42},{wch:18},{wch:18},{wch:24},{wch:70}];ws['!freeze']={xSplit:0,ySplit:1};ws['!autofilter']={ref:'A1:F2'};XLSX.utils.book_append_sheet(wb,ws,'Cronograma TLC');const info=XLSX.utils.aoa_to_sheet([['MEGA PRIME IMPORTACIONES · FORMATO DE CARGA TLC'],['Una fila por subpartida. No cambies los encabezados.'],['tariff_code: subpartida de 10 dígitos.'],['description: descripción oficial del producto.'],['category_code: categoría del cronograma.'],['base_rate_raw: tasa base nacional expresada como texto.'],['fixed_preferential_rate: tasa fija si el acuerdo no usa desgravación anual.'],['annual_schedule_raw: tasas separadas por | en orden anual desde la fecha de inicio de vigencia.'],['Para cronogramas por año también puedes usar columnas con encabezados 2024, 2025, 2026, etc.'],['La fila de ejemplo es ilustrativa. El administrador valida y compara antes de permitir publicar.']]);info['!cols']=[{wch:110}];XLSX.utils.book_append_sheet(wb,info,'Instrucciones');XLSX.writeFile(wb,'Mega_Prime_Formato_Normalizado_TLC.xlsx');});
 async function isOwner(){
  const account=allowedAccount();
  if(!account||account!==formOwner)return false;
  const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
  return role==='owner'&&account===allowedAccount()&&account===formOwner;
 }
 async function loadAll(onOpen=false){
  // Al volver, conservar el formulario, el archivo elegido y cualquier carga
  // de la lista de acuerdos que siga en curso. Verificar siempre el acceso.
  const keepForm=()=>edited.size>0&&$('taAgreement').options.length>0;
  const verifyOnly=onOpen&&keepForm();
  const request=verifyOnly?loadNumber:++loadNumber;
  const allowed=await isOwner();
  if(request!==loadNumber)return;
  if(!allowed){revoke();return}
  if(verifyOnly)return;
  const rows=await MP.table('trade_agreements','?select=*&order=title.asc');
  if(request!==loadNumber||formOwner!==allowedAccount())return;
  agreements=rows;
  if(!keepForm()){
   $('taAgreement').innerHTML=rows.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.title)+' · '+esc(a.agreement_code)+'</option>').join('')+'<option value="__new__">+ Crear otro acuerdo comercial</option>';
   const saved=pendingDraft?.account===formOwner?pendingDraft.data:null;
   pendingDraft=null;
   if(saved){
    form.inert=false;
    selectedAgreement=rows.find(a=>a.id===saved.agreement)?.id||null;
    if(!selectedAgreement&&saved.agreement!=='__new__'){
     $('taAgreement').prepend(new Option('El acuerdo anterior ya no está disponible. Selecciona uno.',''));
     $('taAgreement').value='';
    }else $('taAgreement').value=saved.agreement;
   }else{
    if(!rows.some(a=>a.id===selectedAgreement))selectedAgreement=rows[0]?.id||null;
    $('taAgreement').value=selectedAgreement||'__new__';
   }
   newAgreementFields($('taAgreement').value==='__new__');
   if(saved)restoreUpload(saved);
   if(selectedAgreement)await renderVersions(selectedAgreement,true);
  }
  if(request!==loadNumber||formOwner!==allowedAccount())return;
  if(rows.length)await renderAgreementList(request);
  else renderEmpty();
 }
 function renderEmpty(){$('taAgreementList').innerHTML='<div class="ta-card">Todavía no hay acuerdos registrados. Carga el primer cronograma oficial.</div>'}
 async function renderAgreementList(request){
  const host=$('taAgreementList');host.replaceChildren();
  for(const a of agreements){
   const allVersions=await MP.table('trade_agreement_versions','?agreement_id=eq.'+encodeURIComponent(a.id)+'&select=*&order=version_no.desc'),latest=allVersions[0],readyDraft=allVersions.find(x=>x.status==='draft'&&Number(x.total_rows)===8260&&Number(x.valid_rows)===8260&&Number(x.invalid_rows)===0&&Boolean(x.source_storage_path)&&Boolean(x.source_sha256));
   const active=a.active_version_id?await MP.table('trade_agreement_versions','?id=eq.'+encodeURIComponent(a.active_version_id)+'&select=*&limit=1'):[],v=active[0];
   if(request!==loadNumber||formOwner!==allowedAccount())return;
   const card=document.createElement('article');card.className='ta-card';
   const title=document.createElement('h2');title.textContent=a.title+' · '+a.agreement_code;card.append(title);
   const p=document.createElement('p');p.className='ta-meta';p.textContent='Origen: '+(a.origin_country_name||a.origin_country)+' · Destino: '+a.destination_country+' · Método vigente: '+((v?.calculation_method||a.calculation_method)==='fixed_rate'?'Preferencia fija':'Desgravación anual');card.append(p);
   const meta=document.createElement('p');meta.className='ta-status';meta.textContent=v?'VERSIÓN VIGENTE '+v.version_no+' · PUBLICADA':'SIN VERSIÓN PUBLICADA';card.append(meta);
   const dates=document.createElement('p');dates.className='ta-meta';dates.textContent=v?'Archivo: '+v.source_file+' · Fecha de carga: '+new Date(v.loaded_at).toLocaleString('es-EC')+' · Última actualización / publicación: '+(v.published_at?new Date(v.published_at).toLocaleString('es-EC'):'Pendiente de publicación')+' · Vigencia: '+v.effective_from+' hasta '+v.effective_to+' · Filas: '+v.valid_rows+'/'+v.total_rows+' válidas · Fuente oficial: '+(v.source_verified?'verificada':'pendiente de aprobación'):readyDraft?'No hay versión publicada. La versión '+readyDraft.version_no+' conserva el cronograma completo: 8.260/8.260 subpartidas válidas, 0 errores y archivo original adjunto. El último intento de carga no reemplaza este borrador íntegro.':'No se ha publicado una plantilla; los borradores no afectan los cálculos.';card.append(dates);
   if(v?.source_url){const source=document.createElement('a');source.href=v.source_url;source.target='_blank';source.rel='noopener';source.textContent='Abrir fuente oficial ↗';card.append(source)}
   if(readyDraft&&!v){
    const ready=document.createElement('p');ready.className='ta-good';ready.textContent='Versión íntegra lista para aprobación: '+readyDraft.version_no+' · 8.260 subpartidas válidas · 0 errores · archivo original adjunto y SHA-256 coincidente.';card.append(ready);
    const approve=document.createElement('button');approve.type='button';approve.textContent='Confirmar fuente oficial y publicar versión '+readyDraft.version_no;
    approve.addEventListener('click',async()=>{
     if(!await isOwner())return status('Solo el propietario puede publicar acuerdos comerciales.',true);
     if(!confirm('Confirma que revisaste el archivo oficial TARIFF-ECUADOR-SPANISH.xlsx. La versión '+readyDraft.version_no+' contiene 8.260 subpartidas únicas, 8.260 válidas y cero errores. Se activará como cronograma Ecuador–China y la versión anterior se conservará en el historial. ¿Publicar?'))return;
     approve.disabled=true;
     try{const result=await MP.request('/rest/v1/rpc/publish_trade_agreement_version',{method:'POST',body:{p_version_id:readyDraft.id,p_confirm_official_source:true}});if(!result?.ok)throw Error('Supabase no confirmó la publicación.');status('Versión '+readyDraft.version_no+' publicada y activada para las consultas Ecuador–China.');await loadAll();}
     catch(error){status('No se pudo publicar la versión: '+error.message,true);approve.disabled=false}
    });
    card.append(approve);
   }
   if(v?.source_storage_path){const download=document.createElement('button');download.type='button';download.textContent='Descargar archivo cargado';download.addEventListener('click',async()=>{download.disabled=true;try{const signed=await MP.request('/storage/v1/object/sign/trade-agreements/'+v.source_storage_path.split('/').map(encodeURIComponent).join('/'),{method:'POST',body:{expiresIn:300}});const link=document.createElement('a');const signedPath=signed.signedURL||signed.signedUrl;if(!signedPath)throw Error('Supabase no devolvió el enlace temporal.');const storagePath=signedPath.startsWith('/storage/v1/')?signedPath:'/storage/v1/'+(signedPath.startsWith('/')?signedPath.slice(1):signedPath);link.href=/^https?:\/\//i.test(signedPath)?signedPath:MP_CONFIG.url+storagePath;link.target='_blank';link.rel='noopener';link.click()}catch(error){status('No se pudo generar el enlace temporal: '+error.message,true)}finally{download.disabled=false}});card.append(download)}
   if(latest&&latest.status==='draft'&&(!readyDraft||latest.id===readyDraft.id)){
    const draft=document.createElement('p');draft.className='ta-meta';draft.textContent='Borrador en revisión: versión '+latest.version_no+' · '+new Date(latest.loaded_at).toLocaleString('es-EC')+' · '+latest.invalid_rows+' filas con errores. La versión vigente se conserva hasta aprobar el borrador.';card.append(draft);
    if(latest.source_storage_path){
     const reprocess=document.createElement('button');reprocess.type='button';reprocess.textContent='Reprocesar archivo oficial ya cargado';
     reprocess.addEventListener('click',async()=>{reprocess.disabled=true;try{
      if(!await isOwner())throw Error('Solo el propietario puede reprocesar el archivo oficial.');
      const path=String(latest.source_storage_path).split('/').map(encodeURIComponent).join('/');
      const response=await fetch(MP_CONFIG.url+'/storage/v1/object/trade-agreements/'+path,{headers:{apikey:MP_CONFIG.anonKey,Authorization:'Bearer '+MP.session.access_token}});
      if(!response.ok)throw Error('No se pudo recuperar el archivo privado original (HTTP '+response.status+').');
      const blob=await response.blob(),extension=String(latest.source_file||'TARIFF-ECUADOR-SPANISH.xlsx').toLowerCase().split('.').pop();
      const file=new File([blob],latest.source_file||'TARIFF-ECUADOR-SPANISH.xlsx',{type:extension==='csv'?'text/csv':extension==='xls'?'application/vnd.ms-excel':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      if(!formOwner||formOwner!==allowedAccount()||form.inert)return;
      if(edited.size&&!confirm('Reprocesar el archivo reemplazará lo que estás editando en la carga de TLC. ¿Continuar?'))return;
      ++historyNumber;edited.clear();fileId=null;newAgreementFields(false);
      const transfer=new DataTransfer();transfer.items.add(file);$('taDataFile').files=transfer.files;
      recoveredFiles.set($('taDataFile').files[0],{agreement:a.id,path:latest.source_storage_path,sha:latest.source_sha256,owner:MP.session.user.id});
      selectedAgreement=a.id;$('taAgreement').value=a.id;$('taMethod').value=latest.calculation_method||'annual_schedule';$('taFrom').value=latest.effective_from;$('taTo').value=latest.effective_to;$('taSourceUrl').value=latest.source_url||'https://www.produccion.gob.ec/cronogramas-de-desgravacion/';
      status('Archivo original recuperado del almacenamiento privado. Se procesará con el importador corregido; la versión anterior se conserva.');$('taUploadForm').requestSubmit();
     }catch(error){status('No se pudo reprocesar el archivo original: '+error.message,true);reprocess.disabled=false}});
     card.append(reprocess);
    }
    if(!latest.source_storage_path){
     const sourceInput=document.createElement('input');sourceInput.type='file';sourceInput.accept='.xlsx,.xls,.csv';sourceInput.hidden=true;sourceInput.setAttribute('aria-label','Archivo fuente original del borrador TLC');
     const attach=document.createElement('button');attach.type='button';attach.textContent='Adjuntar archivo fuente al borrador existente';
     attach.addEventListener('click',()=>sourceInput.click());
     sourceInput.addEventListener('change',async()=>{
      const file=sourceInput.files?.[0];if(!file)return;attach.disabled=true;
      let uploadedPath='';
      try{
       if(!await isOwner())throw Error('Solo el propietario puede adjuntar el archivo fuente.');
       const extension=String(file.name||'').toLowerCase().split('.').pop();if(!['xlsx','xls','csv'].includes(extension))throw Error('Selecciona un archivo XLSX, XLS o CSV.');
       if(file.size>24*1024*1024)throw Error('El archivo supera el límite de 24 MB.');
       const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer()),sha=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
       if(!latest.source_sha256||sha.toLowerCase()!==String(latest.source_sha256).toLowerCase())throw Error('El archivo no coincide con la huella SHA-256 del borrador. No se adjuntó ni modificó ningún dato.');
       const parsed=await parseSource(file,latest.calculation_method||'annual_schedule');
       if(parsed.errors.length||parsed.valid.length!==8260)throw Error('El archivo oficial debe producir exactamente 8.260 subpartidas válidas y cero errores. Resultado: '+parsed.valid.length+' válidas y '+parsed.errors.length+' errores. No se modificó el borrador.');
       const stored=await fetchAllRates(latest.id),storedMap=new Map(stored.map(row=>[row.tariff_code,row]));
       const equivalent=(a,b)=>{const na=numRaw(a),nb=numRaw(b);return na!==null&&nb!==null?Math.abs(na-nb)<1e-8:String(a??'').trim()===String(b??'').trim()};
       let differences=0;
       for(const row of parsed.valid){const old=storedMap.get(row.tariff_code);if(!old||old.description?.trim()!==row.description.trim()||old.category_code!==row.category_code||!equivalent(old.base_rate_raw,row.base_rate_raw)||(old.annual_schedule_raw||[]).length!==(row.annual_schedule_raw||[]).length||(old.annual_schedule_raw||[]).some((value,index)=>!equivalent(value,(row.annual_schedule_raw||[])[index]))){differences++;if(differences>10)break}}
       if(stored.length!==8260||differences)throw Error('El archivo es oficial, pero los datos guardados en el borrador no coinciden completamente ('+differences+' diferencias detectadas). No se adjuntó el archivo ni se publicó. Se debe importar como una nueva versión revisada.');
       const path=MP.session.user.id+'/'+crypto.randomUUID()+'/'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');uploadedPath=path;
       const mime=extension==='csv'?'text/csv':extension==='xls'?'application/vnd.ms-excel':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
       await MP.request('/storage/v1/object/trade-agreements/'+path,{method:'POST',body:file,headers:{'Content-Type':mime,'x-upsert':'false'}});
       try{await MP.update('trade_agreement_versions',latest.id,{source_storage_path:path})}
       catch(error){try{await MP.request('/storage/v1/object/trade-agreements/'+path,{method:'DELETE'})}catch{}uploadedPath='';throw error}
       status('Archivo fuente adjuntado al borrador existente. La huella coincide exactamente. No se creó otra versión ni se publicó el TLC.');
       await loadAll();
      }catch(error){status('No se pudo adjuntar el archivo fuente: '+error.message,true)}
      finally{attach.disabled=false;sourceInput.value=''}
     });
     card.append(sourceInput,attach);
    }
   }
   const choose=document.createElement('button');choose.type='button';choose.textContent='Ver historial y diferencias';choose.addEventListener('click',()=>renderVersions(a.id).catch(e=>status(e.message,true)));card.append(choose);host.append(card);
  }
 }
 async function renderVersions(id,fillForm=false){
  const request=++historyNumber;
  const agreement=agreements.find(x=>x.id===id);if(!agreement)return;
  const versions=await MP.table('trade_agreement_versions','?agreement_id=eq.'+encodeURIComponent(id)+'&select=*&order=version_no.desc');
  if(request!==historyNumber||!formOwner||formOwner!==allowedAccount())return;
  if(fillForm&&id===$('taAgreement').value&&!form.inert){
   const latest=versions[0];
   const fill=(key,value)=>{if(!edited.has(key))$(key).value=value};
   fill('taMethod',latest?.calculation_method||agreement.calculation_method||'annual_schedule');
   if(latest){
    fill('taFrom',latest.effective_from);
    fill('taTo',latest.effective_to);
    fill('taSourceUrl',latest.source_url||'https://www.produccion.gob.ec/cronogramas-de-desgravacion/');
   }
  }
  const host=$('taVersions');host.innerHTML='<h2>Historial · '+esc(agreement.title)+'</h2>';
  if(!versions.length){host.innerHTML+='<p>No hay versiones registradas.</p>';return}
  const table=document.createElement('table');table.innerHTML='<thead><tr><th>Versión</th><th>Estado</th><th>Fecha de carga</th><th>Publicación / actualización</th><th>Vigencia</th><th>Registros</th><th>Fuente</th></tr></thead>';
  const body=document.createElement('tbody');
  versions.forEach(v=>{const tr=document.createElement('tr');[String(v.version_no),v.status,new Date(v.loaded_at).toLocaleString('es-EC'),v.published_at?new Date(v.published_at).toLocaleString('es-EC'):'Sin publicar',v.effective_from+' → '+v.effective_to,v.valid_rows+'/'+v.total_rows+' válidas',v.source_file].forEach(x=>{const td=document.createElement('td');td.textContent=x;tr.append(td)});body.append(tr)});
  table.append(body);host.append(table);
  const latest=versions[0];if(latest.status==='draft'){const note=document.createElement('p');note.className='ta-meta';note.textContent='El borrador no afecta la calculadora. Solo una versión aprobada y publicada se consulta automáticamente.';host.append(note)}
 }
 $('taAgreement').addEventListener('change',()=>{
  const id=$('taAgreement').value;
  selectedAgreement=id==='__new__'?null:id;
  edited.clear();edited.add('taAgreement');
  newAgreementFields(!selectedAgreement);
  ++historyNumber;
  if(selectedAgreement)renderVersions(id,true).catch(e=>status(e.message,true));
  else $('taVersions').replaceChildren();
 });
 newAgreementFields(false);
 async function parseSource(file,method){
  const XLSX=await window.MP_loadXlsx();
  const buffer=await file.arrayBuffer(),book=XLSX.read(buffer,{type:'array',cellDates:false});let sheet=null,headerIndex=-1;
  for(const name of book.SheetNames){const candidate=book.Sheets[name],matrix=XLSX.utils.sheet_to_json(candidate,{header:1,defval:'',raw:false}),index=matrix.findIndex(row=>{const names=row.map(normalize);return names.some(x=>['tariff_code','subpartida','subpartida_nacional','subpartida_arancelaria','codigo_arancelario','codigo_hs','hs_code','national_subheading','codigo_subpartida','tariff_line','tariff_line_code','national_tariff_line_code','national_tariff_line','tariff_line_number','subheading','subheading_code','codigo_sa','codigo_sa_2021','codigo_nandina','nandina'].includes(x))&&names.some(x=>['description','descripcion','descripcion_arancelaria','descripcion_de_la_subpartida','product_description','tariff_description','description_of_goods'].includes(x));});if(index>=0){sheet=candidate;headerIndex=index;break;}}
  if(!sheet)throw Error('No se identificaron encabezados reconocibles en ninguna hoja. Descarga el formato normalizado TLC y adapta las columnas del archivo oficial.');
  const displayRows=XLSX.utils.sheet_to_json(sheet,{defval:'',raw:false,cellDates:false,range:headerIndex}),rawRows=XLSX.utils.sheet_to_json(sheet,{defval:'',raw:true,cellDates:false,range:headerIndex});
  if(!displayRows.length)throw Error('El archivo no contiene filas de productos.');
  const headers=Object.keys(displayRows[0]),headerKeys=headers.map(normalize);
  const yearColumns=headers.filter(h=>{const key=normalize(h);return /^(19|20)\d{2}$/.test(key)||/^(ano|year|etapa|stage|tasa|annual)_?\d{1,2}$/.test(key)}).sort((a,b)=>{const ya=Number(normalize(a).match(/\d+/)?.[0]||0),yb=Number(normalize(b).match(/\d+/)?.[0]||0);return ya-yb;});
  const exactNumericAliases=['base_rate_raw','arancel base','arancel base (%)','arancel_nmf','base rate','base rate (%)','base tariff rate','base duty','tariff base','arancel general','base_rate','ad valorem','fixed_preferential_rate','tasa preferencial','preferential rate','tasa fija'].map(normalize);
  const exactNumericHeaders=new Set([...yearColumns,...headers.filter(h=>exactNumericAliases.includes(normalize(h)))]);
  let rows=displayRows.map((row,index)=>{const raw=rawRows[index]||{},merged={...row};for(const header of exactNumericHeaders)if(Object.prototype.hasOwnProperty.call(raw,header)&&raw[header]!==undefined&&raw[header]!==null&&raw[header]!=='')merged[header]=raw[header];return merged;});
  const officialEcuadorWorkbook=headerKeys.includes('codigo_sa_2021')&&headerKeys.some(h=>h==='arancel_base'||h.startsWith('arancel_base_'))&&headerKeys.some(h=>h==='categoria'||h.startsWith('categoria_'));
  if(officialEcuadorWorkbook){rows=rows.filter(row=>/^\d{10}$/.test(officialTariffCodeRaw(get(row,'codigo_sa_2021'))));if(rows.length!==8260)throw Error('El archivo TARIFF-ECUADOR-SPANISH no coincide con la estructura oficial esperada: se detectaron '+rows.length+' subpartidas nacionales de 10 dígitos (se esperaban 8.260). No se creó ninguna versión.');}
  if(officialEcuadorWorkbook&&yearColumns.length!==20)throw Error('El archivo oficial de Ecuador debe contener las 20 columnas del cronograma anual. Se encontraron '+yearColumns.length+'. No se importó ningún dato.');
  const seen=new Set(),valid=[],errors=[];
  rows.forEach((row,index)=>{
   const code=officialEcuadorWorkbook?officialTariffCodeRaw(get(row,'codigo_sa_2021')):tariffCodeRaw(get(row,'tariff_code','subpartida','subpartida nacional','subpartida arancelaria','codigo arancelario','codigo arancelario nacional','codigo subpartida','codigo hs','codigo sa','codigo sa 2021','hs code','national tariff code','national subheading','national tariff line code','national tariff line','tariff line','tariff line code','tariff line number','subheading','subheading code','codigo nandina','nandina'));
   const description=String(get(row,'description','descripcion','descripción','descripcion arancelaria','descripcion de la subpartida','descripcion nacional','product description','tariff description','hs description','description of goods')??'').trim();
   const category=String(get(row,'category_code','categoria','categoría','categoria de desgravacion','category','staging category','tariff elimination category')??'').trim();
   const baseRaw=String(get(row,'base_rate_raw','arancel base','arancel base (%)','arancel_nmf','base rate','base rate (%)','base tariff rate','base duty','tariff base','arancel general','base_rate','ad valorem')??'').trim();
   const base=numRaw(baseRaw);
   let annualRaw=[],fixed=numRaw(get(row,'fixed_preferential_rate','tasa preferencial','preferential rate','tasa fija'));
   const packed=get(row,'annual_schedule_raw','cronograma anual','cronograma de desgravacion','cronograma de desgravación','annual schedule','tasas anuales','desgravacion anual','cronograma');
   if(packed!==undefined&&packed!=='')annualRaw=arrayRaw(packed);
   else if(yearColumns.length)annualRaw=yearColumns.map(y=>String(row[y]??'').trim());
   else if(method==='fixed_rate'&&fixed===null)fixed=numRaw(get(row,'preferential_rate','tasa preferencial','tasa'));
   if(method==='annual_schedule'&&!annualRaw.length&&['P','E'].includes(category.toUpperCase()))annualRaw=[category.toUpperCase()];
   annualRaw=annualRaw.map(value=>{const numeric=numRaw(value);return numeric===null?String(value??'').trim():String(numeric)});
   const issues=[];
   if(!/^\d{10}$/.test(code))issues.push('Subpartida debe tener exactamente 10 dígitos.');
   // Algunas líneas oficiales pueden carecer de descripción; se conservan por su código y cronograma sin inventar texto.

   if(!baseRaw)issues.push('Falta arancel base.');if(method==='fixed_rate'&&base===null)issues.push('El arancel base debe ser numérico para comparar la preferencia fija.');
   if(!category)issues.push('Falta categoría.');
   if(method==='annual_schedule'&&!annualRaw.length)issues.push('Falta cronograma anual (o columnas con años).');
   if(method==='fixed_rate'&&fixed===null)issues.push('Falta tasa preferencial fija numérica.');if(base!==null&&(base<0||base>100))issues.push('El arancel base debe estar entre 0 y 100%.');if(fixed!==null&&(fixed<0||fixed>100))issues.push('La tasa preferencial fija debe estar entre 0 y 100%.');if(annualRaw.some(x=>numRaw(x)!==null&&(numRaw(x)<0||numRaw(x)>100)))issues.push('El cronograma contiene una tasa fuera del rango 0–100%.');
   if(seen.has(code))issues.push('Subpartida duplicada.');seen.add(code);
   if(issues.length){errors.push({row:index+2,code:code||'—',message:issues.join(' ')});return}
   valid.push({tariff_code:code,description,category_code:category,base_rate_raw:baseRaw,base_rate:base,annual_schedule_raw:annualRaw,annual_rates:annualRaw.map(numRaw),fixed_preferential_rate:fixed,row_status:'valid',validation_message:''});
  });
  return {rows,valid,errors,yearColumns,officialEcuadorWorkbook};
 }
 async function fetchAllRates(versionId){const all=[];for(let offset=0;offset<100000;offset+=1000){const page=await MP.request('/rest/v1/trade_agreement_rates?version_id=eq.'+encodeURIComponent(versionId)+'&select=tariff_code,description,base_rate_raw,category_code,annual_schedule_raw,fixed_preferential_rate',{headers:{Range:offset+'-'+(offset+999),'Range-Unit':'items'}});if(!Array.isArray(page))throw Error('No se pudo comparar el historial de subpartidas.');all.push(...page);if(page.length<1000)break;}return all;}
 async function compareRows(agreementId,valid){
  const agreementsForDiff=await MP.table('trade_agreements','?id=eq.'+encodeURIComponent(agreementId)+'&select=active_version_id');const activeId=agreementsForDiff[0]?.active_version_id;const previous=activeId?await MP.table('trade_agreement_versions','?id=eq.'+encodeURIComponent(activeId)+'&select=id,version_no,status,calculation_method'):await MP.table('trade_agreement_versions','?agreement_id=eq.'+encodeURIComponent(agreementId)+'&select=id,version_no,status,calculation_method&order=version_no.desc&limit=1');
  if(!previous.length)return {previousVersion:null,added:valid.length,removed:0,changed:0,unchanged:0};
  const oldRows=await fetchAllRates(previous[0].id);
  const oldMap=new Map(oldRows.map(r=>[r.tariff_code,r])),newMap=new Map(valid.map(r=>[r.tariff_code,r]));
  let added=0,changed=0,unchanged=0,removed=0;
  for(const [code,row] of newMap){const old=oldMap.get(code);if(!old){added++;continue}const same=old.base_rate_raw===row.base_rate_raw&&old.category_code===row.category_code&&JSON.stringify(old.annual_schedule_raw||[])===JSON.stringify(row.annual_schedule_raw||[])&&Number(old.fixed_preferential_rate??-1)===Number(row.fixed_preferential_rate??-1);if(same)unchanged++;else changed++;}
  for(const code of oldMap.keys())if(!newMap.has(code))removed++;
  return {previousVersion:previous[0].version_no,methodChanged:previous[0].calculation_method!==$('taMethod').value,added,removed,changed,unchanged};
 }
 $('taUploadForm').addEventListener('submit',async event=>{
  event.preventDefault();const button=$('taUploadForm').querySelector('button[type=submit]');if(button.disabled)return;button.disabled=true;form.inert=true;lastDiff=null;$('taDiff').hidden=true;
  const owner=formOwner;
  try{
   if(!await isOwner())throw Error('Solo el propietario puede cargar versiones.');
   const file=$('taDataFile').files?.[0];if(!file)throw Error('Selecciona el archivo Excel o CSV oficial.');const extension=String(file.name||'').toLowerCase().split('.').pop();if(!['xlsx','xls','csv'].includes(extension))throw Error('Solo se admiten archivos XLSX, XLS o CSV.');
   if(file.size>24*1024*1024)throw Error('El archivo supera el límite de 24 MB.');
   const method=$('taMethod').value,from=$('taFrom').value,to=$('taTo').value,sourceUrl=$('taSourceUrl').value.trim();
   if(!from||!to||to<from)throw Error('Revisa las fechas de vigencia.');
   if(!/^https:\/\//i.test(sourceUrl))throw Error('Registra una URL HTTPS de la fuente oficial.');
   const parsed=await parseSource(file,method);
   if(!parsed.valid.length)throw Error('No hay subpartidas válidas. Primeros errores:\n'+parsed.errors.slice(0,8).map(e=>'Fila '+e.row+' · '+e.code+': '+e.message).join('\n'));
   let agreementId=$('taAgreement').value;
   if(agreementId==='__new__'){
    const agreement=await MP.insert('trade_agreements',{agreement_code:$('taCode').value.trim().toUpperCase(),title:$('taTitle').value.trim(),origin_country:$('taOriginCode').value.trim().toUpperCase(),origin_country_name:$('taOriginName').value.trim(),destination_country:'EC',calculation_method:method,description:'Acuerdo comercial administrado desde el panel.'});
    agreementId=agreement[0]?.id;if(!agreementId)throw Error('No se pudo crear el acuerdo comercial.');
   }
   const agreement=agreements.find(a=>a.id===agreementId);
   const comparison=await compareRows(agreementId,parsed.valid);
   const versions=await MP.table('trade_agreement_versions','?agreement_id=eq.'+encodeURIComponent(agreementId)+'&select=version_no&order=version_no.desc&limit=1');
   const versionNo=(versions[0]?.version_no||0)+1;
   const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer()),sha=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
   const source=recoveredFiles.get(file);
   let path;
   if(source && source.agreement===agreementId && source.owner===MP.session.user.id){
    if(!source.sha || String(source.sha).toLowerCase()!==sha)throw Error('El archivo recuperado no coincide con la huella original. Revisa el documento antes de reprocesar.');
    path=source.path;
   }else{
    path=MP.session.user.id+'/'+crypto.randomUUID()+'/'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
    const uploadMime=extension==='csv'?'text/csv':extension==='xls'?'application/vnd.ms-excel':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    await MP.request('/storage/v1/object/trade-agreements/'+path,{method:'POST',body:file,headers:{'Content-Type':uploadMime,'x-upsert':'false'}});
   }
   const versionRows=await MP.insert('trade_agreement_versions',{agreement_id:agreementId,version_no:versionNo,calculation_method:method,status:'draft',source_file:file.name,source_sha256:sha,source_storage_path:path,source_url:sourceUrl,effective_from:from,effective_to:to,total_rows:parsed.rows.length,valid_rows:parsed.valid.length,invalid_rows:parsed.errors.length,source_verified:false,change_summary:{...comparison,yearColumns:parsed.yearColumns,invalidExamples:parsed.errors.slice(0,30)},notes:'Borrador importado. Pendiente de revisión y aprobación de la fuente oficial.',created_by:MP.session.user.id});
   const versionId=versionRows[0]?.id;if(!versionId)throw Error('No se pudo registrar la versión del acuerdo.');
   for(let offset=0;offset<parsed.valid.length;offset+=300){await MP.request('/rest/v1/trade_agreement_rates',{method:'POST',body:parsed.valid.slice(offset,offset+300).map(r=>({...r,version_id:versionId})),headers:{Prefer:'return=minimal'}});}
   if(!owner||owner!==formOwner||owner!==allowedAccount())return;
   lastDiff={versionId,versionNo,agreementId,comparison,valid:parsed.valid.length,total:parsed.rows.length,errors:parsed.errors};
   $('taDiff').hidden=false;
   $('taDiff').innerHTML='<h2>Comparación de la versión '+versionNo+'</h2><p>Anterior: '+(comparison.previousVersion??'Sin versión anterior')+' · Método de cálculo: '+(comparison.methodChanged?'cambió':'sin cambios')+'</p><div class="ta-grid"><p>Subpartidas nuevas: <strong>'+comparison.added+'</strong></p><p>Subpartidas modificadas: <strong>'+comparison.changed+'</strong></p><p>Subpartidas retiradas: <strong>'+comparison.removed+'</strong></p><p>Sin cambios: <strong>'+comparison.unchanged+'</strong></p><p>Filas válidas: <strong>'+parsed.valid.length+'</strong></p><p>Filas con errores: <strong class="'+(parsed.errors.length?'ta-error':'ta-good')+'">'+parsed.errors.length+'</strong></p></div>';
   if(parsed.errors.length){const list=document.createElement('p');list.className='ta-error';list.textContent='No se puede publicar esta versión mientras existan filas inválidas. Ejemplos:\n'+parsed.errors.slice(0,12).map(e=>'Fila '+e.row+' · '+e.code+': '+e.message).join('\n');$('taDiff').append(list)}
   const confirm=document.createElement('label');confirm.style.marginTop='14px';confirm.innerHTML='<input type="checkbox" id="taConfirmOfficial"> Confirmo que contrasté el archivo con la fuente oficial, revisé las diferencias y la vigencia.';
   const publish=document.createElement('button');publish.type='button';publish.textContent='Aprobar y publicar esta versión';publish.disabled=parsed.errors.length>0||parsed.valid.length!==parsed.rows.length;
   publish.addEventListener('click',async()=>{if(!document.getElementById('taConfirmOfficial')?.checked){status('Marca la confirmación de revisión oficial antes de publicar.',true);return}publish.disabled=true;try{const result=await MP.request('/rest/v1/rpc/publish_trade_agreement_version',{method:'POST',body:{p_version_id:versionId,p_confirm_official_source:true}});if(!result?.ok)throw Error('Supabase no confirmó la publicación.');status('Versión '+versionNo+' publicada. La calculadora consultará automáticamente este cronograma vigente.');await loadAll();}catch(error){status(error.message,true);publish.disabled=false}});
   $('taDiff').append(confirm,publish);
   if(parsed.errors.length){const exportErrors=document.createElement('button');exportErrors.type='button';exportErrors.textContent='Descargar reporte de errores CSV';exportErrors.addEventListener('click',()=>{const csv='Fila,Subpartida,Error\n'+parsed.errors.map(e=>[e.row,e.code,e.message].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='errores_TLC_version_'+versionNo+'.csv';a.click();URL.revokeObjectURL(url)});$('taDiff').append(exportErrors)}
   status((parsed.officialEcuadorWorkbook?'Archivo oficial TARIFF-ECUADOR-SPANISH reconocido directamente: ':'')+'Borrador guardado. '+parsed.valid.length+' subpartidas válidas de '+parsed.rows.length+' filas; '+parsed.yearColumns.length+' columnas anuales. La versión anterior sigue activa hasta que el propietario confirme y publique. '+(parsed.errors.length?'Se encontraron '+parsed.errors.length+' errores.':''));
   selectedAgreement=agreementId;edited.clear();fileId=null;$('taDataFile').value='';
   window.MPDrafts?.clear('trade');
   await loadAll();
  }catch(error){status(error.message||'No se pudo importar el archivo.',true)}finally{button.disabled=false;form.inert=false}
 });
 function syncAccess(){
  const account=allowedAccount();
  if((formOwner&&formOwner!==account)||(pendingDraft&&pendingDraft.account!==account))revoke();
  navButton.hidden=!account;
  if(!account)tab.hidden=true;
 }
 window.addEventListener('mp:permissions',syncAccess);
 window.addEventListener('mpi:admin-modules-updated',syncAccess);
 window.addEventListener('mp:session-locked',revoke);
 syncAccess();
 if(new URLSearchParams(location.search).get('tab')==='tradeAgreementsTab'){
  window.addEventListener('mpi:admin-modules-updated',event=>{
   if(!event.detail?.hasNavigated&&MP.session&&!navButton.hidden&&!navButton.disabled&&window.MP_can?.('manage_visibility'))navButton.click();
  },{once:true});
 }
})();
