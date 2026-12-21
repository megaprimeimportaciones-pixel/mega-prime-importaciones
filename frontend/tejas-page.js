/* La página y el editor comparten el mismo formato y el mismo renderizado. */
(() => {
  'use strict';
  const groups = [
    ['Título y descripción para Google', [
      ['title','Título de la página de tejas',120],
      ['description','Descripción para buscadores',320]
    ]],
    ['Encabezado y botones', [
      ['crumb','Nombre en la ruta del catálogo',95], ['eyebrow','Línea sobre el título',100],
      ['heading','Título principal',150], ['intro','Presentación',1100],
      ['catalog','Botón del catálogo',70], ['quote','Botón de WhatsApp',70],
      ['quoteMessage','Mensaje para cotizar por WhatsApp',500]
    ]],
    ['Modelos y ficha técnica', [
      ['models','Título de la sección',120], ['spanish','Teja española · texto de la página',750],
      ['pdf','Texto del enlace al PDF',90], ['roma','Teja Roma colonial',750],
      ['trapezoid','Teja trapezoidal',750], ['otherCatalog','Enlace al catálogo en las demás tarjetas',90]
    ]],
    ['Colores y disponibilidad', [
      ['colorsHeading','Título de colores',150], ['colors','Colores y disponibilidad',900]
    ]],
    ['Preguntas frecuentes', [['faqHeading','Título de las preguntas',120]]],
    ['Contacto y cotización', [
      ['related','Título de otras líneas de producto',130], ['contact','Título de contacto',130],
      ['address','Dirección y texto de contacto',800], ['contactButton','Botón final',70],
      ['contactButtonMessage','Mensaje final de WhatsApp',500]
    ]]
  ];
  const fields = groups.flatMap(group => group[1]);
  const limit = 12;
  const text = (v, n) => typeof v === 'string' ? v.trim().slice(0,n) : '';
  // Se lee una sola vez por documento, antes de aplicar el contenido publicado.
  function template(doc) {
    const result = {title:doc.title,description:doc.querySelector('meta[name="description"]').content,
      catalogPhotos:false,faq:[]};
    for (const node of doc.querySelectorAll('[data-roof]')) {
      const key = node.dataset.roof;
      result[key] = node.textContent.trim();
      if (key === 'quote' || key === 'contactButton')
        result[key+'Message'] = new URL(node.href).searchParams.get('text') || '';
    }
    for (const d of doc.querySelectorAll('.faq details'))
      result.faq.push({question:d.querySelector('summary').textContent,answer:d.querySelector('p').textContent});
    return result;
  }
  function normalize(input, fallback, strict=false) {
    const out = {};
    for (const [key,label,max] of fields) {
      const value = text(input?.[key], max);
      if (strict && (!value || input[key].trim().length>max)) throw Error('Revisa el campo «'+label+'».');
      out[key] = value || fallback[key];
    }
    const faqs = Array.isArray(input?.faq) ? input.faq : fallback.faq;
    if (strict && faqs.length>limit) throw Error('El máximo es de '+limit+' preguntas.');
    out.faq = faqs.slice(0,limit).map((row,i) => {
      const question=text(row?.question,200), answer=text(row?.answer,1400);
      if (strict && (!question || !answer || row.question.trim().length>200 || row.answer.trim().length>1400))
        throw Error('Revisa la pregunta '+(i+1)+' y su respuesta.');
      return {question,answer};
    }).filter(row=>row.question && row.answer);
    out.catalogPhotos = input?.catalogPhotos === true;
    return out;
  }
  function fileUrl(value,kind) {
    try {
      if (!value) return '';
      const url=new URL(value,location.href);
      const bucket=kind==='pdf'?'product-documents':'media';
      const hosted=url.origin==='https://cwjzokilpccpaziaoktv.supabase.co' &&
        url.pathname.startsWith('/storage/v1/object/public/'+bucket+'/');
      if (url.username || url.password) return '';
      if (kind==='pdf') return hosted && /\.pdf$/i.test(url.pathname) ? url.href : '';
      return hosted || (url.origin===location.origin && url.pathname.includes('/uploads/')) ? url.href : '';
    } catch { return ''; }
  }
  function render(doc, config, fallback) {
    const page=normalize(config?.seo?.roofingPage,fallback);
    const one=s=>doc.querySelector(s);
    doc.title=page.title;
    for (const [selector,value] of [
      ['meta[name="description"]',page.description],['meta[property="og:title"]',page.title],
      ['meta[property="og:description"]',page.description]
    ]) one(selector).content=value;
    for (const node of doc.querySelectorAll('[data-roof]')) {
      const value=page[node.dataset.roof];
      if (typeof value==='string' && node.textContent!==value) node.textContent=value;
    }
    const phone=window.MP_getDepartmentPhone?.(config,'quote') || '';
    for (const id of ['quote','contactButton']) {
      const link=one('[data-roof="'+id+'"]');
      if (/^[1-9]\d{7,14}$/.test(phone)) link.href='https://wa.me/'+phone+'?text='+encodeURIComponent(page[id+'Message']);
      else link.href='/catalogo-digital.html';
    }
    const items=[];
    for (const card of doc.querySelectorAll('[data-product]')) {
      const p=config?.products?.find?.(v=>String(v?.id)===card.dataset.product);
      card.hidden=Array.isArray(config?.products) && (!p || p.published===false || p.mergedInto ||
        config.categories?.some?.(c=>c.name===p.category && c.visible===false));
      if (card.hidden) continue;
      const heading=card.querySelector('h3'),image=card.querySelector('img');
      const name=text(p?.name,180) || heading.textContent;
      heading.textContent=name; image.alt=name;
      if (!image.dataset.original) image.dataset.original=image.getAttribute('src');
      const src=(page.catalogPhotos && fileUrl(p?.image,'image')) || image.dataset.original;
      if (image.getAttribute('src')!==src) image.src=src;
      const link=card.querySelector('[data-roof="pdf"]');
      if (p && link) {
        const url=fileUrl(p.technicalSheet?.url,'pdf');
        link.hidden=!url;
        if (url) link.href=url;
        else link.removeAttribute('href');
      }
      items.push({'@type':'ListItem',position:items.length+1,name});
    }
    one('.grid').parentElement.hidden=!items.length;
    const primary=one('[data-product="100"]');
    one('[data-roof="colorsHeading"]').parentElement.hidden=primary.hidden;
    const cover=one('.product:not([hidden]) img');
    if (cover) one('meta[property="og:image"]').content=cover.src;
    const ld=one('script[type="application/ld+json"]');
    const schema=JSON.parse(ld.textContent);
    schema.name=page.title;
    schema.description=page.description;
    schema.mainEntity.itemListElement=items;
    ld.textContent=JSON.stringify(schema).replace(/</g,'\\u003c');
    const list=one('.faq');
    list.parentElement.hidden=page.faq.length===0;
    page.faq.forEach(({question,answer},i)=>{
      let item=list.children[i];
      if(!item){
        item=doc.createElement('details');
        item.append(doc.createElement('summary'),doc.createElement('p'));
        list.append(item);
      }
      item.querySelector('summary').textContent=question;
      item.querySelector('p').textContent=answer;
    });
    while(list.children.length>page.faq.length) list.lastElementChild.remove();
  }
  window.MP_Tejas={groups,limit,template,normalize,render};
  if(!document.getElementById('mp-roof-page') || !window.MP?.publicContent) return;
  const fallback=template(document);
  let revision=-1, sequence=0;
  async function refresh(force=false) {
    const turn=++sequence;
    try {
      const data=await window.MP.publicContent({force});
      if(turn!==sequence || !data?.config || (revision>=0 && Number(data.revision)<=revision)) return;
      render(document,data.config,fallback);
      revision=Number(data.revision);
    } catch {
      // Sin conexión, queda visible la última versión cargada o el HTML inicial.
    }
  }
  refresh();
  window.addEventListener('storage',event=>{
    if (['mp_catalog_published','mp_visibility_published'].includes(event.key)) refresh(true);
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh()});
  window.addEventListener('pageshow',event=>{if(event.persisted) refresh(true)});
  setInterval(()=>{if(!document.hidden) refresh()},120000);
})();
