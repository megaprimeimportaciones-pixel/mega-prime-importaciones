(()=>{
 const root=document.getElementById('cartModal');if(!root)return;
 const section=document.createElement('section');section.className='mp-quote-contact';
 section.innerHTML=`
  <h3>Datos para tu proforma</h3>
  <p class="mp-quote-help">Puedes enviar tu solicitud a la tienda o compartirla por WhatsApp. Elige un solo canal para evitar duplicados.</p>
  <div class="mp-quote-fields">
   <label>Nombre completo o razón social <span>*</span><input id="quoteSender" maxlength="190" autocomplete="name" required></label>
   <label>WhatsApp de contacto <span>*</span><input id="quoteContact" maxlength="24" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXX o +5939XXXXXXXX" required></label>
   <label>Correo electrónico <small>(opcional)</small><input id="quoteEmail" maxlength="190" type="email" autocomplete="email" placeholder="nombre@correo.com"></label>
   <label>Cédula o RUC <small>(solo para WhatsApp)</small><input id="quoteIdentification" maxlength="13" inputmode="numeric" autocomplete="off" placeholder="10 o 13 dígitos"></label>
  </div>
  <label class="mp-quote-consent"><input type="checkbox" id="quoteConsent" required>Autorizo a Mega Prime Importaciones a usar los datos que envíe para preparar mi proforma y contactarme.</label>
  <p id="quoteSendStatus" role="status" aria-live="polite"></p>
  <div class="mp-quote-inbox">
   <p id="quoteInboxHelp" class="mp-quote-help">La tienda recibirá tu carrito y tus datos de contacto. El campo de cédula o RUC queda fuera de este envío.</p>
   <div id="quoteInboxCaptcha"></div>
   <button id="quoteInboxSend" type="button" aria-describedby="quoteInboxHelp">Enviar cotización a la tienda</button>
   <p id="quoteInboxStatus" role="status" aria-live="polite"></p>
  </div>`;
 const dialog=root.querySelector('.dialog')||root.firstElementChild;const contentGrid=root.querySelector('.mpi80-content-grid');if(contentGrid){contentGrid.append(section);section.classList.add('mpi80-contact-column')}else{(root.querySelector('.mpi80-summary')||dialog).append(section)}
 const oldButton=root.querySelector('[onclick="sendQuoteWhatsApp()"]');
 const link=document.createElement('a');link.id='quoteWhatsAppLink';link.className='cart-whatsapp-btn mpi78-action-main';link.target='_blank';link.rel='noopener noreferrer';
 const icon=oldButton?.querySelector('svg');if(icon)link.append(icon);
 const label=document.createElement('span');label.textContent='Enviar cotización por WhatsApp';link.append(label);
 if(oldButton){oldButton.before(link);oldButton.remove()}
 const style=document.createElement('style');style.textContent=`
 #cartModal .mpi78-cart-dialog{display:flex;flex-direction:column;width:min(15cm,92vw)!important;max-width:15cm!important;max-height:92dvh;overflow:hidden}
 #cartModal .mpi80-content-grid{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:10px;align-items:start;flex:1;min-height:0;overflow:auto;padding:0 2px 2px}
 #cartModal .mpi80-summary,#cartModal .mpi80-contact-column{min-width:0}
 #cartModal .mp-quote-contact{margin:0;padding:10px;border:1px solid #536773;border-radius:10px;background:#101d25;color:#f4f7f8}
 #cartModal .mp-quote-contact h3{margin:0 0 5px;font-size:15px;color:#f0cb72}
 #cartModal .mp-quote-help{margin:0 0 8px;color:#c4d0d5;font-size:12px;line-height:1.4}
 #cartModal .mp-quote-fields{display:grid;grid-template-columns:minmax(0,1fr);gap:7px}
 #cartModal .mp-quote-fields label{display:block;min-width:0;margin:0;color:#edf2f4;font-size:12px;font-weight:650}
 #cartModal .mp-quote-fields label span{color:#f0cb72}
 #cartModal .mp-quote-fields label small{color:#b8c8cf;font-weight:400}
 #cartModal .mp-quote-fields input{display:block;width:100%;min-width:0;min-height:36px;margin-top:4px;padding:7px 9px;border:1px solid #607580;border-radius:7px;background:#08151d;color:#fff;font:inherit;font-size:13px;box-sizing:border-box}
 #cartModal .mp-quote-consent{display:flex;align-items:flex-start;gap:7px;margin:8px 0 3px;color:#dce6e9;font-size:11px;line-height:1.4}
 #cartModal .mp-quote-consent input{flex:0 0 auto;width:16px;height:16px;margin:1px 0 0;accent-color:#e8b94e}
 #cartModal #quoteSendStatus{margin:7px 0 0;padding:8px 10px;border-radius:7px;background:#332b1b;color:#ffe2a1;font-size:12px;line-height:1.4}
 #cartModal #quoteSendStatus:empty{display:none}
 #cartModal .mp-quote-inbox{border-top:1px solid #536773;margin-top:10px;padding-top:10px;min-width:0}
 #cartModal #quoteInboxCaptcha:not(:empty){display:flex;justify-content:center;margin-bottom:8px}
 #cartModal #quoteInboxSend{display:block;width:100%;min-height:44px;border:0;border-radius:8px;padding:10px;background:#f1c75e;color:#10212a;font:inherit;font-size:13px;font-weight:800;cursor:pointer;white-space:normal}
 #cartModal #quoteInboxSend:focus-visible{outline:3px solid white;outline-offset:2px}
 #cartModal #quoteInboxSend:disabled{opacity:.7;cursor:wait}
 #cartModal #quoteInboxStatus{margin:8px 0 0;color:#ffe2a1;font-size:13px;line-height:1.45;overflow-wrap:anywhere}
 #cartModal #quoteInboxStatus:empty{margin:0}
 #cartModal .mpi78-modal-actions{position:sticky;bottom:0;z-index:12;background:#10212a;padding:8px 0 0;margin-top:8px}
 #cartModal .mpi78-quote-note{font-size:10px;margin:5px 0;flex:none}
 #cartModal .mpi78-modal-actions,#cartModal .mpi69-cart-header,#cartModal .mpi78-quote-fields,#cartModal .mpi78-cart-divider{flex:none}
 @media(max-width:760px){#cartModal .mpi78-cart-dialog{width:min(15cm,94vw)!important;max-width:15cm!important;max-height:92dvh}#cartModal .mpi80-content-grid{grid-template-columns:minmax(0,1fr);overflow-y:auto;max-height:calc(90dvh - 190px)}#cartModal .mp-quote-contact{padding:11px}#cartModal .mp-quote-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:480px){#cartModal .mpi78-cart-dialog{width:94vw!important;max-width:94vw!important}#cartModal .mp-quote-fields{grid-template-columns:minmax(0,1fr)}}
 `;document.head.append(style);
 const byId=id=>document.getElementById(id);
 const phone=()=>{const config=window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS,w=config.whatsapp||{},route=window.MP_CONTACTS?.route(config,'quote');return String(route?.number||w.number||'').replace(/\D/g,'')};
 function customer(show=true,inbox=false){
  const contact=byId('quoteContact').value.replace(/[\s().-]/g,'').replace(/^\+(?=593)/,'');
  const data={name:byId('quoteSender').value.trim(),contact,email:byId('quoteEmail').value.trim()};
  if(!inbox)data.identification=byId('quoteIdentification').value.trim();
  let error='',focus=null;
  if(!data.name){error='Escribe tu nombre completo o razón social.';focus=byId('quoteSender')}
  else if(!inbox&&!/^(\d{10}|\d{13})$/.test(data.identification)){error='Para WhatsApp, ingresa una cédula de 10 dígitos o un RUC de 13 dígitos.';focus=byId('quoteIdentification')}
  else if(!/^(09\d{8}|5939\d{8})$/.test(data.contact)){error='Ingresa un WhatsApp móvil válido de Ecuador: 09XXXXXXXX o +5939XXXXXXXX.';focus=byId('quoteContact')}
  else if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)){error='Revisa el formato del correo electrónico o déjalo vacío.';focus=byId('quoteEmail')}
  else if(!byId('quoteConsent').checked){error='Debes autorizar el uso de tus datos para gestionar la proforma.';focus=byId('quoteConsent')}
  if(error&&show){byId(inbox?'quoteInboxStatus':'quoteSendStatus').textContent=error;focus?.focus();focus?.scrollIntoView({block:'center'})}
  if(error)return null;
  data.contact=data.contact.startsWith('593')?'+'+data.contact:data.contact;
  return data;
 }
 function quoteMessage(){
  const data=customer(false);if(!data)return '';
  return [buildWhatsAppQuoteText(),'', '*Datos para la proforma*',data.name,
    (data.identification.length===13?'RUC ':'Cédula ')+data.identification,
    'WhatsApp '+data.contact,...(data.email?[data.email]:[])].join('\n');
 }
 function prepareLink(){
  const number=phone(),data=customer(false);
  if(!cart.length||!data||!(/^[1-9]\d{7,14}$/).test(number)){link.removeAttribute('href');return false}
  link.href='https://wa.me/'+number+'?text='+encodeURIComponent(quoteMessage());return true;
 }
 function syncLink(){link.hidden=!(/^[1-9]\d{7,14}$/).test(phone());prepareLink()}
 // La opción de la tienda registra la cotización únicamente al pulsar su botón.
 // Mantener una lista explícita de campos evita copiar la identificación, precios
 // internos, imágenes o datos de otros formularios desde el carrito.
 const inboxButton=byId('quoteInboxSend'),inboxStatus=byId('quoteInboxStatus');
 const consent=byId('quoteConsent'),captcha=byId('quoteInboxCaptcha');
 const unavailable='No se pudo verificar la solicitud. Intenta de nuevo o usa WhatsApp.';
 let widget,loading,previousSubmission='',consentVersion=0;
 function inboxBody(show=true){
  if(!cart.length){inboxStatus.textContent='Agrega al menos un producto a la cotización.';return}
  const data=customer(show,true);
  if(!data)return;
  if(cart.length>100){inboxStatus.textContent='La tienda admite hasta 100 líneas por solicitud. Divide el carrito o usa WhatsApp.';return}
  const items=cart.map(item=>({
   name:String(item.name||'').trim(),quantity:Number(item.qty),
   unit:String(item.unit||'unidad'),details:cartSpecLines(item).join(' · ')
  }));
  if(items.some(item=>!item.name||!Number.isFinite(item.quantity)||item.quantity<=0||item.quantity>1000000)){
   inboxStatus.textContent='Revisa los productos y sus cantidades antes de enviar.';return;
  }
  const project=root.querySelector('.mpi78-quote-fields')?.hidden?'':byId('projectName')?.value.trim()||'';
  const quote={client:data.name,project,
   paper:byId('mpi85QuotePaper')?.value==='A5'?'A5':'A4',items};
  const json=JSON.stringify(quote);
  if(items.some(i=>i.name.length>200||i.unit.length>20||i.details.length>1000)||
     json.length>50000||new TextEncoder().encode(json).length>58000){
   inboxStatus.textContent='La cotización es demasiado extensa. Reduce las observaciones o divide el carrito.';return;
  }
  return {kind:'cotizacion',name:data.name,contact:data.contact.startsWith('+')?data.contact:'+593'+data.contact.slice(1),
   question:'Solicito una cotización de los productos del carrito.'+(data.email?' Mi correo es '+data.email:''),
   consent:true,quote};
 }
 function releaseVerification(){
  if(widget!==undefined){
   try{window.turnstile?.remove?.(widget)}catch{captcha.replaceChildren()}
  }
  widget=undefined;
 }
 function verify(){
  if(widget!==undefined)return;
  if(loading)return loading;
  if(!window.MP_CONFIG?.turnstileSiteKey||!window.MP_loadTurnstile){
   inboxStatus.textContent=unavailable;return;
  }
  inboxStatus.textContent='Cargando la verificación para la tienda…';
  loading=window.MP_loadTurnstile().then(api=>{
   if(!consent.checked||!root.classList.contains('open'))return;
   inboxStatus.textContent='';
   widget=api.render(captcha,{
    sitekey:MP_CONFIG.turnstileSiteKey,size:'compact',theme:'dark',
    callback:()=>{if(!inboxButton.disabled)inboxStatus.textContent=''},
    'expired-callback':()=>{inboxStatus.textContent='La verificación venció. Complétala otra vez.'},
    'error-callback':()=>{inboxStatus.textContent=unavailable;return true}
   });
  }).catch(()=>{inboxStatus.textContent=unavailable}).finally(()=>{loading=null});
  return loading;
 }
 consent.addEventListener('change',()=>{
  ++consentVersion;
  if(!consent.checked){releaseVerification();if(!inboxButton.disabled)inboxStatus.textContent=''}
  else if(root.classList.contains('open')&&cart.length)verify();
 });
 inboxButton.onclick=async()=>{
  if(inboxButton.disabled||!root.classList.contains('open'))return;
  byId('quoteSendStatus').textContent='';
  const body=inboxBody();
  if(!body)return;
  const signature=JSON.stringify(body),approved=consentVersion;
  if(signature===previousSubmission){
   inboxStatus.textContent='Ya recibimos esta cotización. El equipo revisará tu solicitud.';return;
  }
  inboxButton.disabled=true;
  let token;
  try{
   await verify();
   if(widget===undefined||!consent.checked||approved!==consentVersion||!root.classList.contains('open'))return;
   if(signature!==JSON.stringify(inboxBody())){
    inboxStatus.textContent='Los datos cambiaron. Revísalos y vuelve a pulsar Enviar.';return;
   }
   token=window.turnstile.getResponse(widget);
   if(!token){
    inboxStatus.textContent='Completa la verificación y vuelve a pulsar Enviar. También puedes usar WhatsApp.';return;
   }
   inboxStatus.textContent='Enviando tu cotización…';
   const saved=await MP.request('/functions/v1/inquiry',{method:'POST',auth:false,body:{...body,token}});
   if(saved?.ok!==true)throw Error();
   previousSubmission=signature;
   inboxStatus.textContent=signature===JSON.stringify(inboxBody(false))
    ?'Cotización recibida. El equipo revisará tu solicitud y te contactará.'
    :'Se recibió la cotización anterior. Los cambios posteriores no se enviaron.';
  }catch{
   inboxStatus.textContent=token?'No pudimos confirmar el registro. Conservamos tu carrito. Puedes consultar por WhatsApp.':unavailable;
  }finally{
   inboxButton.disabled=false;
   if(token)releaseVerification();
   if(inboxStatus.textContent&&root.classList.contains('open'))inboxStatus.scrollIntoView({block:'nearest'});
  }
 };
 link.addEventListener('click',event=>{
  event.preventDefault();
  if(!cart.length){byId('quoteSendStatus').textContent='Agrega al menos un producto a la cotización.';return}
  if(!customer(true))return;
  if(!prepareLink()){byId('quoteSendStatus').textContent='No se pudo preparar el envío. Revisa el número comercial de Mega Prime Importaciones.';return}
  byId('quoteSendStatus').textContent='Se abrirá WhatsApp de Mega Prime Importaciones. Revisa el mensaje y pulsa Enviar para completar tu solicitud.';
  const popup=window.open(link.href,'_blank');
  if(popup)popup.opener=null;else window.location.href=link.href;
 });
 window.addEventListener('mpi:cms-updated',syncLink);
 const oldOpen=window.openCart;window.openCart=function(){oldOpen();syncLink()};
 root.addEventListener('input',event=>{
  if(!event.target.matches('.mp-quote-fields input,.cart-qty,#projectName,#mpi85QuotePaper,#quoteConsent,[name="pq-channel"]'))return;
  byId('quoteSendStatus').textContent='';
  if(!inboxButton.disabled&&!loading)inboxStatus.textContent='';
  syncLink();
 });
 document.addEventListener('change',event=>{if(section.contains(event.target))syncLink()});
})();
