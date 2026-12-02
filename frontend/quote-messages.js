(()=>{
 const root=document.getElementById('cartModal');if(!root)return;
 const section=document.createElement('section');section.className='mp-quote-contact';
 section.innerHTML='<h3>Datos obligatorios para preparar tu proforma</h3><p class="mp-quote-help">Completa tus datos para que Mega Prime Importaciones pueda revisar la solicitud y devolverte la proforma. El correo electrónico es opcional.</p><div class="mp-quote-fields"><label>Nombre completo o razón social <span>*</span><input id="quoteSender" maxlength="190" autocomplete="name" required></label><label>Cédula o RUC <span>*</span><input id="quoteIdentification" maxlength="13" inputmode="numeric" autocomplete="off" placeholder="10 o 13 dígitos" required></label><label>WhatsApp de contacto <span>*</span><input id="quoteContact" maxlength="16" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXX o +5939XXXXXXXX" required></label><label>Correo electrónico <small>(opcional)</small><input id="quoteEmail" maxlength="190" type="email" autocomplete="email" placeholder="nombre@correo.com"></label></div><label class="mp-quote-consent"><input type="checkbox" id="quoteConsent" required>Autorizo a Mega Prime Importaciones a utilizar estos datos para gestionar esta solicitud y contactarme sobre la proforma.</label><div id="quoteCaptcha"></div><p id="quoteSendStatus" role="status" aria-live="polite"></p>';
 const dialog=root.querySelector('.dialog')||root.firstElementChild;(root.querySelector('.mpi80-summary')||dialog).append(section);
 const save=root.querySelector('[onclick="sendQuoteWhatsApp()"]'),sendLabel=save?.querySelector('span');
 const link=document.createElement('a');link.id='quoteWhatsAppLink';link.className='cart-whatsapp-btn mpi78-action-main';link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;
 const icon=save?.querySelector('svg');if(icon)link.append(icon);
 const label=document.createElement('span');label.textContent='Enviar cotización por WhatsApp';link.append(label);
 if(save){save.classList.remove('cart-whatsapp-btn','mpi78-action-main');save.classList.add('btn');save.setAttribute('aria-label','Guardar solicitud de cotización');save.before(link)}
 if(sendLabel)sendLabel.textContent='Guardar solicitud';
 const style=document.createElement('style');style.textContent=`
 #cartModal .mp-quote-contact{margin:12px 0 0;padding:14px;border:1px solid #536773;border-radius:10px;background:#101d25;color:#f4f7f8}
 #cartModal .mp-quote-contact h3{margin:0 0 5px;font-size:16px;color:#f0cb72}
 #cartModal .mp-quote-help{margin:0 0 10px;color:#c4d0d5;font-size:12px;line-height:1.45}
 #cartModal .mp-quote-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 12px}
 #cartModal .mp-quote-fields label{display:block;min-width:0;margin:0;color:#edf2f4;font-size:12px;font-weight:650}
 #cartModal .mp-quote-fields label span{color:#f0cb72}
 #cartModal .mp-quote-fields label small{color:#b8c8cf;font-weight:400}
 #cartModal .mp-quote-fields input{display:block;width:100%;min-width:0;min-height:38px;margin-top:4px;padding:8px 10px;border:1px solid #607580;border-radius:7px;background:#08151d;color:#fff;font:inherit;font-size:13px;box-sizing:border-box}
 #cartModal .mp-quote-consent{display:flex;align-items:flex-start;gap:8px;margin:11px 0 5px;color:#dce6e9;font-size:11px;line-height:1.45}
 #cartModal .mp-quote-consent input{flex:0 0 auto;width:16px;height:16px;margin:1px 0 0;accent-color:#e8b94e}
 #cartModal #quoteSendStatus{margin:7px 0 0;color:#f0cb72;font-size:12px;line-height:1.45}
 #cartModal #quoteSendStatus:empty{display:none}
 @media(max-width:620px){#cartModal .mp-quote-fields{grid-template-columns:minmax(0,1fr)}}
 `;document.head.append(style);
 let widget,busy=false,lastPayload='',saved=false;
 const phone=()=>String((window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS).whatsapp?.number||'').replace(/\D/g,'');
 const byId=id=>document.getElementById(id);
 const normalizeDigits=value=>String(value||'').replace(/\D/g,'');
 function validateCustomer(show=true){
  const name=byId('quoteSender').value.trim();
  const identification=normalizeDigits(byId('quoteIdentification').value);
  const contact=normalizeDigits(byId('quoteContact').value);
  const email=byId('quoteEmail').value.trim();
  const consent=byId('quoteConsent').checked;
  let error='',focus=null;
  if(!name){error='Escribe tu nombre completo o razón social.';focus=byId('quoteSender')}
  else if(!/^(\d{10}|\d{13})$/.test(identification)){error='Ingresa una cédula de 10 dígitos o un RUC de 13 dígitos.';focus=byId('quoteIdentification')}
  else if(!/^(09\d{8}|5939\d{8})$/.test(contact)){error='Ingresa un WhatsApp móvil válido de Ecuador: 09XXXXXXXX o +5939XXXXXXXX.';focus=byId('quoteContact')}
  else if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){error='Revisa el formato del correo electrónico o déjalo vacío.';focus=byId('quoteEmail')}
  else if(!consent){error='Debes autorizar el uso de tus datos para gestionar la proforma.';focus=byId('quoteConsent')}
  if(error&&show){byId('quoteSendStatus').textContent=error;section.scrollIntoView({behavior:'smooth',block:'center'});focus?.focus({preventScroll:true})}
  return error?null:{name,identification,contact:contact.startsWith('593')?'+'+contact:contact,email,consent};
 }
 function customerMessage(){
  const customer=validateCustomer(false);if(!customer)return '';
  return ['','*DATOS PARA DEVOLVER LA PROFORMA*','Nombre / razón social: '+customer.name,'Cédula / RUC: '+customer.identification,'WhatsApp: '+customer.contact,...(customer.email?['Correo: '+customer.email]:[])].join('\n');
 }
 function prepareLink(){
  const number=phone(),customer=validateCustomer(false);
  if(!cart.length||!customer||!(/^[1-9]\d{7,14}$/).test(number)){link.removeAttribute('href');return false}
  link.href='https://wa.me/'+number+'?text='+encodeURIComponent(buildWhatsAppQuoteText()+customerMessage());return true;
 }
 function syncLink(){link.hidden=!(/^[1-9]\d{7,14}$/).test(phone());prepareLink()}
 link.addEventListener('click',async event=>{
  event.preventDefault();
  if(!cart.length){byId('quoteSendStatus').textContent='Agrega al menos un producto a la cotización.';return}
  if(!validateCustomer(true))return;
  const popup=window.open('about:blank','_blank');
  const ok=await window.MP_quoteSend();
  if(!ok){try{popup?.close()}catch{}return}
  if(!prepareLink()){try{popup?.close()}catch{}byId('quoteSendStatus').textContent='No se pudo preparar el enlace de WhatsApp. Revisa el número comercial.';return}
  if(popup){popup.opener=null;popup.location.href=link.href}else window.location.href=link.href;
 });
 link.tabIndex=0;window.addEventListener('mpi:cms-updated',syncLink);
 function captcha(){if(!MP_CONFIG.turnstileSiteKey||widget!==undefined)return;const load=()=>{widget=window.turnstile.render(byId('quoteCaptcha'),{sitekey:MP_CONFIG.turnstileSiteKey})};if(window.turnstile)load();else if(!document.querySelector('script[src*="turnstile/v0/api"]')){const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=load;document.head.append(s)}else{const timer=setInterval(()=>{if(window.turnstile){clearInterval(timer);load()}},500);setTimeout(()=>clearInterval(timer),15000)}}
 const oldOpen=window.openCart;window.openCart=function(){oldOpen();syncLink();captcha()};
 window.MP_quoteSend=async()=>{
  if(busy)return false;const status=byId('quoteSendStatus');
  try{
   if(!cart.length)throw Error('Añade al menos un producto a la cotización.');
   const customer=validateCustomer(true);if(!customer)return false;
   const message=buildWhatsAppQuoteText()+customerMessage();syncLink();
   const quote={project:byId('projectName').value,client:byId('clientName').value,paper:window.MPI85_QUOTE_PAPER?.get()||'A4',customer,items:cart.map(item=>({name:String(item.name||'Producto'),quantity:Number(item.qty),unit:String(item.unit||'unidad'),details:cartSpecLines(item).join(' · ')}))};
   const payload={name:customer.name,contact:customer.contact,question:('Solicitud de cotización\n'+message).slice(0,2000),consent:true,kind:'cotizacion',quote,transcript:[]};const signature=JSON.stringify(payload);
   if(!saved||signature!==lastPayload){
    if(!MP_CONFIG.turnstileSiteKey)throw Error('El registro de solicitudes está temporalmente deshabilitado. Inténtalo más tarde.');
    captcha();const token=window.turnstile?.getResponse(widget);if(!token)throw Error('Completa la verificación de seguridad antes de enviar la cotización.');
    busy=true;status.textContent='Registrando tu solicitud para que el equipo prepare la proforma…';
    await MP.request('/functions/v1/inquiry',{method:'POST',body:{...payload,token},auth:false});saved=true;lastPayload=signature;window.turnstile.reset(widget)
   }
   status.textContent='Solicitud registrada. Abriendo WhatsApp de Mega Prime Importaciones…';return true;
  }catch(e){status.textContent=e.message;return false}finally{busy=false}
 };
 document.addEventListener('input',event=>{if(section.contains(event.target)&&event.target.id!=='quoteConsent')syncLink()});
 document.addEventListener('change',event=>{if(section.contains(event.target))syncLink()});
})();