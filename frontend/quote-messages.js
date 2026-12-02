(()=>{
 const root=document.getElementById('cartModal');if(!root)return;
 const section=document.createElement('section');section.className='mp-quote-contact';
 section.innerHTML='<h3>Datos obligatorios para preparar tu proforma</h3><p class="mp-quote-help">Completa tus datos para que Mega Prime Importaciones pueda revisar la solicitud y devolverte la proforma. El correo electrónico es opcional.</p><div class="mp-quote-fields"><label>Nombre completo o razón social <span>*</span><input id="quoteSender" maxlength="190" autocomplete="name" required></label><label>Cédula o RUC <span>*</span><input id="quoteIdentification" maxlength="13" inputmode="numeric" autocomplete="off" placeholder="10 o 13 dígitos" required></label><label>WhatsApp de contacto <span>*</span><input id="quoteContact" maxlength="16" inputmode="tel" autocomplete="tel" placeholder="09XXXXXXXX o +5939XXXXXXXX" required></label><label>Correo electrónico <small>(opcional)</small><input id="quoteEmail" maxlength="190" type="email" autocomplete="email" placeholder="nombre@correo.com"></label></div><label class="mp-quote-consent"><input type="checkbox" id="quoteConsent" required>Autorizo a Mega Prime Importaciones a utilizar estos datos para gestionar esta solicitud y contactarme sobre la proforma.</label><p id="quoteSendStatus" role="status" aria-live="polite"></p>';
 const dialog=root.querySelector('.dialog')||root.firstElementChild;const contentGrid=root.querySelector('.mpi80-content-grid');if(contentGrid){contentGrid.append(section);section.classList.add('mpi80-contact-column')}else{(root.querySelector('.mpi80-summary')||dialog).append(section)}
 const oldButton=root.querySelector('[onclick="sendQuoteWhatsApp()"]');
 const link=document.createElement('a');link.id='quoteWhatsAppLink';link.className='cart-whatsapp-btn mpi78-action-main';link.target='_blank';link.rel='noopener noreferrer';
 const icon=oldButton?.querySelector('svg');if(icon)link.append(icon);
 const label=document.createElement('span');label.textContent='Enviar cotización por WhatsApp';link.append(label);
 if(oldButton){oldButton.before(link);oldButton.remove()}
 const style=document.createElement('style');style.textContent=`
 #cartModal .mpi78-cart-dialog{display:flex;flex-direction:column;width:min(92vw,980px)!important;max-width:980px!important;max-height:92dvh;overflow:hidden}
 #cartModal .mpi80-content-grid{display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);gap:14px;align-items:start;flex:1;min-height:0;overflow:auto;padding:0 2px 2px}
 #cartModal .mpi80-summary,#cartModal .mpi80-contact-column{min-width:0}
 #cartModal .mp-quote-contact{margin:0;padding:12px}
 #cartModal .mp-quote-contact h3{font-size:15px}
 #cartModal .mp-quote-help{font-size:11px;margin-bottom:8px}
 #cartModal .mp-quote-fields{gap:8px 10px}
 #cartModal .mp-quote-fields input{min-height:36px;padding:7px 9px}
 #cartModal .mp-quote-consent{margin:8px 0 3px}
 #cartModal .mpi78-cart-list{max-height:clamp(100px,24vh,190px);overflow:auto}
 #cartModal .mpi78-modal-actions{position:sticky;bottom:0;z-index:12;background:#10212a;padding:8px 0 0;margin-top:8px}
 #cartModal .mpi78-quote-note{font-size:10px;margin:5px 0;flex:none}
 #cartModal .mpi78-modal-actions{flex:none}
 #cartModal .mpi69-cart-header,#cartModal .mpi78-quote-fields,#cartModal .mpi78-cart-divider{flex:none}
 @media(max-width:760px){#cartModal .mpi78-cart-dialog{width:min(94vw,680px)!important;max-width:680px!important;max-height:92dvh}#cartModal .mpi80-content-grid{grid-template-columns:minmax(0,1fr);overflow-y:auto;max-height:calc(90dvh - 190px)}#cartModal .mp-quote-contact{padding:11px}#cartModal .mp-quote-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:480px){#cartModal .mp-quote-fields{grid-template-columns:minmax(0,1fr)}}
 `;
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
 #cartModal #quoteSendStatus{margin:7px 0 0;padding:8px 10px;border-radius:7px;background:#332b1b;color:#ffe2a1;font-size:12px;line-height:1.45}
 #cartModal #quoteSendStatus:empty{display:none}
 @media(max-width:620px){#cartModal .mp-quote-fields{grid-template-columns:minmax(0,1fr)}}
 `;document.head.append(style);
 const byId=id=>document.getElementById(id);
 const phone=()=>{const config=window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS,w=config.whatsapp||{},route=window.MP_CONTACTS?.route(config,'quote');return String(route?.number||w.number||'').replace(/\D/g,'')};
 const digits=value=>String(value||'').replace(/\D/g,'');
 function customer(show=true){
  const data={name:byId('quoteSender').value.trim(),identification:digits(byId('quoteIdentification').value),contact:digits(byId('quoteContact').value),email:byId('quoteEmail').value.trim()};
  let error='',focus=null;
  if(!data.name){error='Escribe tu nombre completo o razón social.';focus=byId('quoteSender')}
  else if(!/^(\d{10}|\d{13})$/.test(data.identification)){error='Ingresa una cédula de 10 dígitos o un RUC de 13 dígitos.';focus=byId('quoteIdentification')}
  else if(!/^(09\d{8}|5939\d{8})$/.test(data.contact)){error='Ingresa un WhatsApp móvil válido de Ecuador: 09XXXXXXXX o +5939XXXXXXXX.';focus=byId('quoteContact')}
  else if(data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)){error='Revisa el formato del correo electrónico o déjalo vacío.';focus=byId('quoteEmail')}
  else if(!byId('quoteConsent').checked){error='Debes autorizar el uso de tus datos para gestionar la proforma.';focus=byId('quoteConsent')}
  if(error&&show){byId('quoteSendStatus').textContent=error;section.scrollIntoView({behavior:'smooth',block:'center'});focus?.focus({preventScroll:true})}
  if(error)return null;
  data.contact=data.contact.startsWith('593')?'+'+data.contact:data.contact;
  return data;
 }
 function quoteMessage(){
  const data=customer(false);if(!data)return '';
  return buildWhatsAppQuoteText()+'\n\n*DATOS PARA DEVOLVER LA PROFORMA*\nNombre / razón social: '+data.name+'\nCédula / RUC: '+data.identification+'\nWhatsApp: '+data.contact+(data.email?'\nCorreo: '+data.email:'');
 }
 function prepareLink(){
  const number=phone(),data=customer(false);
  if(!cart.length||!data||!(/^[1-9]\d{7,14}$/).test(number)){link.removeAttribute('href');return false}
  link.href='https://wa.me/'+number+'?text='+encodeURIComponent(quoteMessage());return true;
 }
 function syncLink(){link.hidden=!(/^[1-9]\d{7,14}$/).test(phone());prepareLink()}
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
 document.addEventListener('input',event=>{if(section.contains(event.target))syncLink()});
 document.addEventListener('change',event=>{if(section.contains(event.target))syncLink()});
})();