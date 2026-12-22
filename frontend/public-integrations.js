(()=>{
 window.MP_matchFaq=(faq,query)=>{const normalize=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();const q=normalize(query);if(!q)return null;const exact=faq.find(f=>normalize(f.question)===q);if(exact)return exact;const stop=new Set(['como','para','con','que','las','los','una','unos','del','por','hay','son','quiero']);const words=q.split(' ').filter(w=>w.length>2&&!stop.has(w));let best=null,score=0;for(const f of faq){const text=normalize(f.question),n=words.filter(w=>text.includes(w)).length;if(n>score){score=n;best=f}}return best};
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
 const safeURL=s=>{if(typeof s!=='string'||!s.trim())return '';try{if(location.protocol==='file:'&&/^(?:\.\/)?uploads\/(?:media|products)\/[a-z0-9._-]+$/i.test(s))return new URL(s,location.href).href;const u=new URL(s,location.href);return ['https:','http:'].includes(u.protocol)&&(!s.startsWith('http:')||u.origin===location.origin)?u.href:''}catch{return ''}};
 function image(src){const i=el('img',undefined,'mp-photo');i.src=safeURL(src);i.alt='';i.loading='lazy';return i}
 function section(host,title,id){const s=el('section',undefined,'mp-section');s.id=id;s.append(el('h2',title));host.append(s);return s}
 let materialDialog;
 function materialPhoto(content,technical=false){
  const photo=image(content.image);
  const trigger=el('button',undefined,'mp-material-image');
  trigger.type='button';
  trigger.setAttribute('aria-label',(technical?'Ver fichas técnicas de ':'Ver información de ')+content.title);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.append(photo,el('span',technical?'Ver fichas técnicas':'Ver detalles','mp-material-image-label'));
  trigger.onclick=()=>{
   if(technical){window.MPTechnicalLibrary.open(content);return}
   if(!materialDialog){
    materialDialog=el('dialog',undefined,'mp-material-dialog');
    document.body.append(materialDialog);
   }
   materialDialog.setAttribute('aria-label',content.title);
   const close=el('button','Cerrar','mp-material-close');
   close.type='button';close.onclick=()=>materialDialog.close();
   const full=image(content.image);full.alt=content.title;full.loading='eager';
   materialDialog.replaceChildren(close,el('h2',content.title),full,el('p',content.technicalText||content.body));
   const href=safeURL(content.technicalUrl);
   if(href){
    const link=el('a',content.technicalLabel||'Abrir ficha técnica ↗','btn');
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    materialDialog.append(link);
   }
   materialDialog.showModal();
  };
  return trigger;
 }
 function render(c){c={...window.MPI_CMS_DEFAULTS,...c};
 window.MPI_BRAND?.render(c);
 document.querySelector('#experiencia #contacto')?.remove();
 // La tienda mueve estos bloques a main después de montarlos.
 for(const id of ['materiales-y-respaldo','mpi-overview','novedades'])document.getElementById(id)?.remove();
 let host=document.getElementById('mp-integrations');if(!host){host=el('div');host.id='mp-integrations';const footer=document.querySelector('footer');footer?footer.before(host):document.body.append(host)}host.replaceChildren();
 if(c.company?.visible){const a=c.company,s=section(host,a.title,'empresa'),grid=el('div',undefined,'mp-split'),left=el('div');left.append(el('span',a.eyebrow,'mp-eyebrow'),el('p',a.body));const link=el('a',a.button,'btn');link.href=safeURL(a.url)||'#catalogo';left.append(link);grid.append(left,materialPhoto(a));s.append(grid)}
 if(c.indicators?.visible||c.technicalBenefits?.visible){const a=c.indicators||{},b=c.technicalBenefits||{},title=c.indicators?.visible?a.title:b.title,s=section(host,title,'mpi-overview'),grid=el('div',undefined,'mp-cards mpi-six-card-grid');if(c.indicators?.visible){for(const v of a.items||[]){const card=el('article',undefined,'mp-card mpi-overview-card mpi-stat-card'),value=el('strong',v.value+(v.suffix||'')),label=el('p',v.label);card.append(value,label);grid.append(card)}}if(c.technicalBenefits?.visible){for(const v of b.items||[]){const card=el('article',undefined,'mp-card mpi-overview-card mpi-benefit-card');card.append(el('strong',v.icon),el('h3',v.title),el('p',v.body));grid.append(card)}}s.append(grid);const guidance=[a.note,b.note].filter(Boolean).join(' · ');if(guidance)s.append(el('p',guidance,'mpi-overview-note'))}
 if(c.supplier?.visible){
  const a=c.supplier;
  const s=section(host,a.title,'proveedor'),grid=el('div',undefined,'mp-split');
  const text=el('div');
  text.append(el('p',a.body));
  grid.append(materialPhoto(a,true),text);
  s.append(grid);
 }
 // Un solo bloque: respaldo técnico a la izquierda y proyecto/empresa a la derecha.
 const company=host.querySelector('#empresa'),supplier=host.querySelector('#proveedor');if(company||supplier){const combined=el('div',undefined,'mp-materials-unified');combined.id='materiales-y-respaldo';(company||supplier).before(combined);if(supplier)combined.append(supplier);if(company)combined.append(company)}
 

 // Los teléfonos y el correo se administran en el CMS y se muestran en el pie; el contacto directo usa el botón flotante global.
 if(c.updates?.visible!==false){
  const updates=section(host,c.updates?.title||'Novedades y estados','novedades');
  updates.hidden=true;
  window.MP_refreshStories?.();
 }
 whatsapp(c);chat(c.chatbot);
 }
 function whatsapp(c){const w=c.whatsapp||{},rows=Array.isArray(w.numbers)?w.numbers:[],main=String(w.number||'').replace(/\D/g,'');for(const a of document.querySelectorAll('a[href*="wa.me"],a[href*="api.whatsapp.com"],[data-mp-whatsapp]')){if(a.dataset.mpContactId||a.id==='quoteWhatsAppLink'||a.closest?.('.mp-family-actions'))continue;const purpose=a.dataset.mpWhatsappPurpose||'general',route=window.MP_CONTACTS?.route(c,purpose),raw=route?.number||main,n=String(raw).replace(/\D/g,'');if(/^[1-9]\d{7,14}$/.test(n)){a.href='https://wa.me/'+n+'?text='+encodeURIComponent(window.MP_CONTACTS?.greeting?.(c)||w.welcome||'Hola, Mega Prime Importaciones. Quisiera información.');a.target='_blank';a.rel='noopener noreferrer';a.hidden=false}else{a.removeAttribute('href');a.hidden=true}}}
 let turnstileReady,releaseCaptcha,keepActiveChat;
 function loadTurnstile(){
  if(window.turnstile?.render)return Promise.resolve(window.turnstile);
  if(!turnstileReady)turnstileReady=new Promise((resolve,reject)=>{
   const script=el('script');
   script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
   const timer=setTimeout(()=>script.onerror?.(),15000);
   script.onerror=()=>{
    clearTimeout(timer);
    script.onload=script.onerror=null;
    script.remove();
    turnstileReady=null;
    reject(Error('No se pudo iniciar la verificación.'));
   };
   script.onload=()=>{
    clearTimeout(timer);
    if(window.turnstile?.render)resolve(window.turnstile);
    else script.onerror();
   };
   document.head.append(script);
  });
  return turnstileReady;
 }
 // El chat y el carrito comparten el script, cada formulario crea su propia verificación.
 window.MP_loadTurnstile=loadTurnstile;
 // Conservar solo intercambios recientes dentro de los límites del servidor y de jsonb.
 function recentTranscript(){
  const entries=[], encoder=new TextEncoder();
  let chars=2, bytes=2;
  for(const row of (window.MP_CHAT_LOG||[]).slice(-40).reverse()){
   if(!['user','assistant'].includes(row?.role)||typeof row.text!=='string')continue;
   const text=row.text.trim().slice(0,2000).replace(/[\uD800-\uDBFF]$/,'');
   if(!text)continue;
   const item={role:row.role,text}, json=JSON.stringify(item);
   chars+=json.length+(entries.length?1:0);
   bytes+=encoder.encode(json).length+(entries.length?1:0);
   if(chars>32000||bytes>38000)break;
   entries.unshift(item);
  }
  if(entries[0]?.role==='assistant')entries.shift();
  return entries;
 }
 function chat(a){
  // El catálogo se refresca también al volver a la pestaña. Un borrador se
  // conserva en el propio formulario, sin copiar datos del visitante al disco.
  if(a?.visible && keepActiveChat?.())return;
  keepActiveChat=undefined;
  releaseCaptcha?.();
  releaseCaptcha=undefined;
  document.getElementById('mp-chat-toggle')?.remove();
  document.getElementById('mp-chat')?.remove();
  if(!a?.visible){window.MP_CHAT_LOG=[];return}

  const b=el('button',a.name+' · ¿Te ayudamos?','mp-chat-toggle '+(['bounce','pulse'].includes(a.animation)?a.animation:''));
  b.id='mp-chat-toggle';
  if(/^#[0-9a-f]{6}$/i.test(a.color))b.style.setProperty('--mp-chat-color',a.color);
  if(a.image){const i=image(a.image);b.prepend(i)}

  const box=el('aside',undefined,'mp-chat');
  box.id='mp-chat';
  box.hidden=true;
  box.setAttribute('aria-label','Asistente de preguntas frecuentes');

  const header=el('div',undefined,'mp-chat-header');
  header.append(el('h3',a.name),el('small','Asistente de preguntas frecuentes'));
  const close=el('button','×','mp-chat-close');
  close.type='button';
  close.setAttribute('aria-label','Cerrar asistente Prime');
  close.setAttribute('title','Cerrar');
  header.append(close);

  const layout=el('div',undefined,'mp-chat-layout');
  const faqPanel=el('section',undefined,'mp-chat-faq');
  faqPanel.append(el('p',a.greeting));

  const questions=el('div',undefined,'mp-chat-quick-questions');
  const response=el('p');
  response.id='mp-chat-answer';
  for(const f of a.faq||[]){
    const q=el('button',f.question);
    q.type='button';
    q.onclick=()=>response.textContent=f.answer;
    questions.append(q);
  }

  const ask=el('input');
  ask.placeholder='Escribe una pregunta';
  ask.setAttribute('aria-label','Tu pregunta');
  const search=el('button','Consultar');
  search.type='button';
  ask.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.click()}};
  search.onclick=()=>{
    const found=MP_matchFaq(a.faq||[],ask.value);
    response.textContent=found?.answer??a.fallback;
  };
  const searchRow=el('div',undefined,'mp-chat-search');
  searchRow.append(ask,search);
  faqPanel.append(questions,response,searchRow);

  const form=el('form',undefined,'mp-chat-contact-form');
  form.append(el('h4','Enviar una consulta al equipo'));
  const fields=[];
  for(const [name,placeholder]of [['name','Tu nombre'],['contact','Correo o teléfono'],['question','Consulta para el equipo']]){
    const input=el(name==='question'?'textarea':'input');
    input.name=name;
    input.placeholder=placeholder;
    input.required=true;
    input.maxLength=name==='question'?2000:190;
    input.setAttribute('aria-label',placeholder);
    fields.push(input);
    form.append(input);
  }

  const label=el('label'),consent=el('input');
  consent.type='checkbox';
  consent.name='consent';
  consent.required=true;
  label.append(consent,document.createTextNode(' Autorizo el envío de mi consulta y del historial reciente de este chat para que el equipo me contacte.'));
  form.append(label);

  const captcha=el('div',undefined,'mp-chat-captcha');
  form.append(captcha);
  const submit=el('button','Enviar al equipo');
  submit.type='submit';
  form.append(submit);
  const status=el('p');
  status.className='mp-chat-form-status';
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  form.append(status);

  keepActiveChat=()=>box.isConnected && b.isConnected && (
    !box.hidden || submit.disabled || consent.checked || ask.value || fields.some(field=>field.value)
  );
  let widget,starting,disposed=false;
  let captchaMessage='';
  function verificationNotice(message){
    if(disposed)return;
    if(message||status.textContent===captchaMessage)status.textContent=message;
    captchaMessage=message;
  }
  releaseCaptcha=()=>{
    disposed=true;
    if(widget!==undefined)window.turnstile?.remove?.(widget);
  };
  function initCaptcha(){
    if(disposed||widget!==undefined)return;
    if(starting)return starting;
    if(!window.MP_CONFIG.turnstileSiteKey){
      verificationNotice('La verificación no está disponible. Puedes comunicarte por WhatsApp.');
      return;
    }
    verificationNotice('Cargando la verificación de seguridad…');
    starting=loadTurnstile().then(api=>{
      if(disposed)return;
      verificationNotice('');
      widget=api.render(captcha,{
        sitekey:MP_CONFIG.turnstileSiteKey,
        callback:()=>verificationNotice(''),
        'expired-callback':()=>verificationNotice('La verificación venció. Vuelve a completarla antes de enviar.'),
        'timeout-callback':()=>verificationNotice('Se agotó el tiempo de verificación. Vuelve a intentarlo.'),
        'error-callback':()=>{
          verificationNotice('La verificación no pudo completarse. Revisa tu conexión o usa WhatsApp.');
          return true;
        }
      });
    }).catch(()=>{
      verificationNotice('No se pudo iniciar la verificación. Revisa tu conexión y vuelve a intentarlo o usa WhatsApp.');
    }).finally(()=>{starting=null});
    return starting;
  }

  form.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    submit.disabled=true;
    const controls=[ask,search,consent,...fields,...questions.children];
    let token;
    try{
      await initCaptcha();
      if(disposed||widget===undefined)return;
      const data=new FormData(form);
      const name=data.get('name').trim(),contact=data.get('contact').trim(),question=data.get('question').trim();
      if(!name||!question||!consent.checked){
        status.textContent='Escribe tu nombre y tu consulta, y autoriza el envío al equipo.';
        return;
      }
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)&&!/^\+?\d{7,15}$/.test(contact.replace(/[\s().-]/g,''))){
        status.textContent='Ingresa un correo válido o un número de teléfono con 7 a 15 dígitos.';
        fields[1].focus?.();
        return;
      }
      token=window.turnstile?.getResponse(widget);
      if(!token){
        if(!captchaMessage)verificationNotice('Completa la verificación antes de enviar tu consulta. También puedes usar WhatsApp.');
        return;
      }
      const body={name,contact,question,
       consent:consent.checked,token,transcript:recentTranscript()};
      status.textContent='Enviando consulta…';
      controls.forEach(control=>control.disabled=true);
      const result=await MP.request('/functions/v1/inquiry',{
        method:'POST',
        body,
        auth:false
      });
      if(result?.ok!==true)throw Error('Falta la confirmación del registro.');
      if(disposed)return;
      form.reset();
      window.MP_CHAT_LOG=[];
      ask.value='';
      response.textContent='';
      status.textContent='Consulta registrada. El equipo revisará tu mensaje.';
    }catch(error){
      if(disposed)return;
      const messages=new Map([
        ['Verificación antispam inválida.','Completa la nueva verificación y vuelve a enviar. Tu mensaje sigue aquí.'],
        ['Verificación vencida.','La verificación venció. Complétala otra vez y vuelve a enviar tu mensaje.'],
        ['Verificación no disponible.','La verificación no está disponible en este momento. Tu mensaje sigue aquí. Puedes usar WhatsApp.'],
        ['Revisa la consulta, el contacto y la verificación.','Revisa que los campos estén completos y autoriza el contacto.']
      ]);
      status.textContent=messages.get(error?.message)||'No se pudo confirmar la consulta. Tu texto sigue aquí. Puedes volver a intentarlo o comunicarte por WhatsApp.';
    }finally{
      controls.forEach(control=>control.disabled=false);
      submit.disabled=false;
      if(token&&!disposed)window.turnstile?.reset?.(widget);
    }
  };

  layout.append(faqPanel,form);
  box.append(header,layout);
  const setChatOpen=open=>{
    box.hidden=!open;
    if(open){box.removeAttribute('hidden');box.style.removeProperty('display');initCaptcha()}
    else{box.setAttribute('hidden','');box.style.setProperty('display','none','important')}
    b.setAttribute('aria-expanded',String(!!open));
    document.getElementById('mp-assistant-dock')?.classList.toggle('mp-conversation-open',!!open);
  };
  b.onclick=()=>setChatOpen(box.hidden);
  close.addEventListener('click',event=>{
    event.preventDefault();
    event.stopPropagation();
    setChatOpen(false);
    b.focus({preventScroll:true});
  });
  box.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();setChatOpen(false);b.focus({preventScroll:true})}});
  b.setAttribute('aria-expanded','false');
  document.body.append(b,box);
}
 window.addEventListener('mpi:cms-updated',()=>{if(window.MPI_CMS_ACTIVE)render(MPI_CMS_ACTIVE)});
 window.addEventListener('DOMContentLoaded',()=>{if(location.protocol==='file:')window.MPI_APPLY_CMS?.(MPI_CMS_DEFAULTS);render(window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS);window.MP_refreshStories?.();setInterval(()=>{if(!document.hidden)window.MP_refreshStories?.()},300000);window.addEventListener('focus',()=>window.MP_refreshStories?.())});
})();
