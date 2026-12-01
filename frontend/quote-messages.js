(()=>{
 const root=document.getElementById('cartModal');if(!root)return;
 const section=document.createElement('section');section.className='mp-quote-contact';section.innerHTML='<h3>Guardar la solicitud con el equipo</h3><label>Tu nombre<input id="quoteSender" maxlength="190" autocomplete="name"></label><label>Tu teléfono o correo<input id="quoteContact" maxlength="190" autocomplete="tel"></label><label><input type="checkbox" id="quoteConsent">Autorizo al equipo a contactarme por esta cotización.</label><div id="quoteCaptcha"></div><p id="quoteSendStatus" role="status" aria-live="polite"></p>';
 const dialog=root.querySelector('.dialog')||root.firstElementChild;(root.querySelector('.mpi80-summary')||dialog).append(section);
 const save=root.querySelector('[onclick="sendQuoteWhatsApp()"]'),sendLabel=save?.querySelector('span');
 const link=document.createElement('a');link.id='quoteWhatsAppLink';link.className='cart-whatsapp-btn mpi78-action-main';link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;
 const icon=save?.querySelector('svg');if(icon)link.append(icon);
 const label=document.createElement('span');label.textContent='Enviar cotización por WhatsApp';link.append(label);
 if(save){save.classList.remove('cart-whatsapp-btn','mpi78-action-main');save.classList.add('btn');save.setAttribute('aria-label','Guardar solicitud de cotización');save.before(link)}
 if(sendLabel)sendLabel.textContent='Guardar solicitud';
 let widget,busy=false,lastPayload='',saved=false;
 const phone=()=>String((window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS).whatsapp?.number||'').replace(/\D/g,'');
 function prepareLink(){
  const number=phone();
  if(!cart.length||!(/^[1-9]\d{7,14}$/).test(number)){link.removeAttribute('href');return false}
  link.href='https://wa.me/'+number+'?text='+encodeURIComponent(buildWhatsAppQuoteText());return true;
 }
 function syncLink(){
  link.hidden=!(/^[1-9]\d{7,14}$/).test(phone());
  prepareLink();
 }
 link.addEventListener('click',event=>{if(!prepareLink()){event.preventDefault();toast('Agrega al menos un producto para enviarlo por WhatsApp.')}});
 // Mantener el enlace accesible por teclado incluso con la cotización vacía.
 link.tabIndex=0;
 window.addEventListener('mpi:cms-updated',syncLink);
 function captcha(){if(!MP_CONFIG.turnstileSiteKey||widget!==undefined)return;const load=()=>{widget=window.turnstile.render(document.getElementById('quoteCaptcha'),{sitekey:MP_CONFIG.turnstileSiteKey})};if(window.turnstile)load();else if(!document.querySelector('script[src*="turnstile/v0/api"]')){const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=load;document.head.append(s)}else{const timer=setInterval(()=>{if(window.turnstile){clearInterval(timer);load()}},500);setTimeout(()=>clearInterval(timer),15000)}}
 const oldOpen=window.openCart;window.openCart=function(){oldOpen();syncLink();captcha()};
 window.MP_quoteSend=async()=>{
  if(busy)return;const status=document.getElementById('quoteSendStatus');try{
   if(!cart.length)throw Error('Añade al menos un producto a la cotización.');
   const name=document.getElementById('quoteSender').value.trim(),contact=document.getElementById('quoteContact').value.trim();if(!name||!contact||!document.getElementById('quoteConsent').checked){section.scrollIntoView({behavior:'smooth',block:'center'});throw Error('Completa tu nombre, contacto y autorización.');}
   const message=buildWhatsAppQuoteText();syncLink();
   const quote={project:document.getElementById('projectName').value,client:document.getElementById('clientName').value,paper:window.MPI85_QUOTE_PAPER?.get()||'A4',items:cart.map(item=>({name:String(item.name||'Producto'),quantity:Number(item.qty),unit:String(item.unit||'unidad'),details:cartSpecLines(item).join(' · ')}))};
   const payload={name,contact,question:('Solicitud de cotización\n'+message).slice(0,2000),consent:true,kind:'cotizacion',quote,transcript:[]};const signature=JSON.stringify(payload);
   if(!saved||signature!==lastPayload){if(!MP_CONFIG.turnstileSiteKey)throw Error('El registro en la plataforma está temporalmente deshabilitado. Puedes enviar la cotización por WhatsApp.');captcha();const token=window.turnstile?.getResponse(widget);if(!token)throw Error('Completa la verificación para guardar la solicitud.');busy=true;status.textContent='Guardando solicitud en la plataforma…';await MP.request('/functions/v1/inquiry',{method:'POST',body:{...payload,token},auth:false});saved=true;lastPayload=signature;window.turnstile.reset(widget)}
   status.textContent='Cotización registrada. Puedes abrir WhatsApp para enviarla.';
  }catch(e){status.textContent=e.message}finally{busy=false}
 };
})();
