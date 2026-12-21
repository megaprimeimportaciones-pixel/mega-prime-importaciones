// Formularios de contenido: los permisos siguen comprobándose en Supabase.
(()=>{
 if(!document.getElementById('workspace'))return;
 const groups={visibility:'Visibilidad de la página',branding:'Marca, nombre y logotipos',header:'Encabezado y menú',hero:'Portada e ideas para construir',categorySection:'Encabezado de categorías',categoryCarousel:'Carrusel de categorías',quoteUI:'Carrito y cotización',benefits:'Beneficios',catalog:'Presentación del catálogo',categories:'Categorías',products:'Productos, imágenes y colores',calculator:'Calculadoras',experience:'Experiencia',distributors:'Distribuidores',reviews:'Opiniones',social:'Redes sociales',whatsapp:'WhatsApp y teléfonos',footer:'Pie de página',layout:'Distribución y tamaños',typography:'Tipografía y tamaños de texto',design:'Colores y efectos',catalogPrint:'Catálogo para descargar',seo:'Título de navegador y buscadores',technicalProfiles:'Medidas y perfiles técnicos',customBlocks:'Apartados personalizados',sections:'Orden de los apartados',quotePrint:'Documento de cotización',calcRules:'Reglas de cálculo',calculatorText:'Textos de las calculadoras',contactSection:'Contacto',videoLibrary:'Videoteca: textos, Nuestros videos y guía',updates:'Estados y novedades',company:'Empresa, misión y visión',indicators:'Indicadores gráficos',supplier:'Proveedor',technicalBenefits:'Beneficios y gráficos técnicos',location:'Mapa y ubicación',chatbot:'Chatbot y preguntas frecuentes'};
 const labels={bodyPx:'Texto general (px)',smallPx:'Texto secundario y notas (px)',buttonPx:'Texto de botones (px)',heroTitlePx:'Título principal de portada (px)',sectionTitlePx:'Títulos de secciones (px)',cardTitlePx:'Títulos de tarjetas y productos (px)',mobileHeroTitlePx:'Título de portada en móviles (px)',mobileSectionTitlePx:'Títulos de secciones en móviles (px)',mobileCardTitlePx:'Títulos de tarjetas en móviles (px)',catalogBodyPx:'Texto general del catálogo digital (px)',catalogSmallPx:'Texto secundario del catálogo digital (px)',catalogButtonPx:'Botones del catálogo digital (px)',catalogHeroTitlePx:'Título principal del catálogo digital (px)',catalogSectionTitlePx:'Títulos de secciones del catálogo digital (px)',catalogCardTitlePx:'Títulos de productos del catálogo digital (px)',catalogMobileHeroTitlePx:'Título de portada del catálogo en móviles (px)',catalogMobileSectionTitlePx:'Títulos de secciones del catálogo en móviles (px)',catalogMobileCardTitlePx:'Títulos de productos del catálogo en móviles (px)',preliquidationBodyPx:'Texto general de calculadora Premium (px)',preliquidationSmallPx:'Texto secundario de calculadora Premium (px)',preliquidationButtonPx:'Botones de calculadora Premium (px)',preliquidationTitlePx:'Título principal de calculadora Premium (px)',preliquidationSectionPx:'Títulos de secciones de calculadora Premium (px)',materialsBodyPx:'Texto general de calculadora de materiales (px)',materialsSmallPx:'Texto secundario de calculadora de materiales (px)',materialsButtonPx:'Botones de calculadora de materiales (px)',materialsTitlePx:'Título principal de calculadora de materiales (px)',materialsSectionPx:'Etiquetas y títulos de secciones de calculadora de materiales (px)',moreIcon:'Icono de Nuestros videos',moreTitle:'Título de la tarjeta Nuestros videos',moreDescription:'Descripción de la tarjeta (puedes dejarla vacía)',moreButton:'Texto del botón Más videos',guideEnabled:'Mostrar video tutorial dentro de Más videos',guideTitle:'Título del video tutorial',guideDescription:'Descripción del video tutorial',guideUrl:'Enlace o archivo del video tutorial',guideCategory:'Categoría del video tutorial',guideSubcategory:'Subcategoría del video tutorial',mainVideosLimit:'Cantidad de videos principales en portada (1 a 4)',missionTitle:'Título y enlace de Misión',visionTitle:'Título y enlace de Visión',purposeTitle:'Título de Misión y visión',showPurposeNav:'Mostrar Misión y Visión en el menú',showStorySubtitle:'Mostrar descripción junto al círculo de estados',name:'Nombre',tagline:'Eslogan debajo del nombre comercial (los puntos separadores se muestran en blanco)',headerNameColor:'Color del nombre comercial en el encabezado',headerTaglineColor:'Color del eslogan en el encabezado',footerNameColor:'Color del nombre comercial en el pie',footerTaglineColor:'Color del eslogan en el pie',logoEmblem:'Imagen del emblema o león',logoWordmark:'Imagen alternativa del nombre (no se usa en el encabezado principal)',footerLogoEmblem:'Emblema del pie de página',footerLogoWordmark:'Nombre en imagen del pie de página',browserIcon:'Icono de la pestaña',topLeft:'Texto superior izquierdo',topRight:'Texto superior derecho',search:'Texto del buscador',topVisible:'Mostrar franja superior',nav:'Opciones del menú',label:'Texto del botón o etiqueta',action:'Acción',target:'Destino',eyebrow:'Texto sobre el título',first:'Primera parte del título',accent:'Parte destacada del título',last:'Última parte del título',description:'Descripción',featuredText:'Texto junto a los productos destacados',note:'Nota',primary:'Botón principal',secondary:'Botón secundario',featuredIds:'Productos de portada',intervalSeconds:'Intervalo en segundos',title:'Título',autoplay:'Reproducción automática',seconds:'Segundos',desktopCards:'Tarjetas en computadora',maxWidth:'Ancho máximo',density:'Espaciado',showProjectFields:'Mostrar datos del proyecto',showInfoNotes:'Mostrar notas informativas',savedTitle:'Título de cotización guardada',text:'Texto',autoCarousel:'Carrusel automático',autoSeconds:'Intervalo del carrusel',cardsPerView:'Tarjetas visibles',featuredFirst:'Destacados primero',onlyFeatured:'Solo destacados',showCategoryFilters:'Mostrar filtros',showDescriptions:'Mostrar descripciones',image:'Imagen',visible:'Mostrar en la página',category:'Categoría',subcategory:'Subcategoría',colors:'Colores',gallery:'Galería de fotos',imageSets:'Fotos por variante',price:'Precio',published:'Publicado',featured:'Destacado',presets:'Variantes y medidas',format:'Formato',thickness:'Espesor',width:'Ancho',usefulWidth:'Ancho útil',length:'Largo',yield:'Rendimiento',unit:'Unidad',model:'Modelo',source:'Fuente',button:'Texto del botón',defaultWaste:'Desperdicio por defecto',cards:'Tarjetas',icon:'Icono',intro:'Introducción',items:'Elementos',url:'Enlace',map:'Mapa',embedUrl:'Enlace del mapa incrustado',openUrl:'Enlace para abrir el mapa',number:'Número',welcome:'Mensaje de bienvenida',numbers:'Números del equipo',enabled:'Habilitado',columnOrder:'Orden de columnas',columnVisible:'Columnas visibles',brand:'Marca',imports:'Importaciones',location:'Ubicación',support:'Soporte',company:'Empresa',tag:'Etiqueta',disclaimer:'Aviso',importsTitle:'Título de importaciones',locationTitle:'Título de ubicación',locationName:'Nombre del local',address:'Dirección',coverageTitle:'Título de cobertura',coverage:'Cobertura',consultTitle:'Título de consulta',consult:'Consulta',consultButton:'Botón de consulta',supportTitle:'Título de soporte',supportItems:'Opciones de soporte',warning:'Aviso',legalLeft:'Aviso legal izquierdo',legalRight:'Aviso legal derecho',legalNote:'Nota legal',email:'Correo',phone:'Teléfono',hours:'Horario',headerLogoHeight:'Alto del logotipo',headerNavGap:'Separación del menú',footerColumns:'Columnas del pie',footerGap:'Separación de columnas',headerPadding:'Espacio del encabezado',heroMinHeight:'Alto mínimo de portada',productImageHeight:'Alto de fotos de productos',mapHeight:'Alto del mapa',footerTopPadding:'Espacio del pie',gold:'Color de acento',background:'Color de fondo',marginCm:'Margen en centímetros',rounded:'Bordes redondeados',effectsEnabled:'Activar efectos',motionDuration:'Duración de efectos en milisegundos',coverImage:'Imagen de portada',showCoverIndex:'Mostrar índice',showDescription:'Mostrar descripción',showSequence:'Mostrar numeración',coverDisclaimer:'Aviso de portada',photoHeightMm:'Alto de foto en milímetros',descriptionLength:'Largo de descripción',benefitsLimit:'Límite de beneficios',specsLimit:'Límite de especificaciones',fontScale:'Escala de letra',coverKicker:'Encabezado de portada',coverTitle:'Título de portada',coverAccent:'Texto destacado de portada',coverEnd:'Final del título',coverSubtitle:'Subtítulo de portada',coverFooter:'Pie de portada',pageFooter:'Pie de cada página',showThumbs:'Mostrar miniaturas',showBenefits:'Mostrar beneficios',showTechnicalSpecs:'Mostrar especificaciones',showColors:'Mostrar colores',indexable:'Permitir buscadores',totalWidth:'Ancho total',lap:'Traslape',lengths:'Largos disponibles',verified:'Datos verificados',subtitle:'Subtítulo',sectionTitle:'Título de sección',footerNote:'Nota al pie',legalFooter:'Aviso legal al pie',coverBackground:'Fondo de portada',body:'Texto principal',headers:'Encabezados',tableHeaderBackground:'Fondo de encabezado de tabla',product:'Producto',details:'Detalles',values:'Valores',total:'Total',notes:'Notas',roofTitle:'Título de calculadora de cubiertas',roofHelp:'Ayuda para cubiertas',roofResultNote:'Nota del resultado',roofProjectPlaceholder:'Ejemplo de proyecto',generalHelp:'Ayuda general',siconHelp:'Ayuda de cálculo',showStories:'Mostrar círculo de estados',storyLabel:'Nombre del círculo de estados',storySubtitle:'Descripción de estados',mission:'Misión',vision:'Visión',value:'Valor',suffix:'Texto después del valor',max:'Máximo del gráfico',dimensions:'Dimensiones',latitude:'Latitud',longitude:'Longitud',photo:'Fotografía',zoom:'Acercamiento del mapa',greeting:'Saludo',color:'Color',animation:'Animación',fallback:'Respuesta alternativa',faq:'Preguntas y respuestas',question:'Pregunta',answer:'Respuesta',bubbleTitle:'Título del globo',bubbleText:'Texto del globo',bubbleHint:'Ayuda del globo',whatsappLabel:'Texto del botón WhatsApp'};
 const internal=new Set(['roofingPage','schema','revision','savedAt','demoMode','id','primaryId','key']);
 Object.assign(labels,{technicalText:'Descripción técnica al abrir la foto',technicalUrl:'Enlace HTTPS de la ficha técnica o PDF'});
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const holder=el('section');holder.id='contentForms';holder.append(el('h2','¿Qué quieres modificar?'));const select=el('select');select.setAttribute('aria-label','Apartado de la página');const form=el('div');holder.append(select,form);document.querySelector('#contentTab .editor').before(holder);
 function updateBrandPreview(){
  const preview=form.querySelector('.mpi-brand-preview');if(!preview)return;
  const branding=draft.branding||{},img=preview.querySelector('img'),name=preview.querySelector('.mpi-brand-preview-name'),tagline=preview.querySelector('.mpi-brand-preview-tagline');
  const source=String(branding.logoEmblem||'mpi_emblema_leon_cubierta.webp');
  try{const url=new URL(source,location.href);img.src=['https:','http:'].includes(url.protocol)?url.href:'mpi_emblema_leon_cubierta.webp';}catch{img.src='mpi_emblema_leon_cubierta.webp';}
  img.hidden=!img.src;
  name.textContent=branding.name||'Mega Prime Importaciones';
  tagline.textContent=branding.tagline||'CALIDAD · CONFIANZA · DURABILIDAD';
  const color=branding.headerNameColor;
  name.style.color=/^#[0-9a-f]{6}$/i.test(String(color||''))?color:'#f0c45d';
 }
 form.addEventListener('input',updateBrandPreview);
 form.addEventListener('change',updateBrandPreview);document.querySelector('#contentTab .editor').style.display='block';
 
 const brandingGridStyle=el('style');brandingGridStyle.id='mp-content-branding-grid-style-v3';brandingGridStyle.textContent=`
 #contentForms .mp-content-branding-grid{display:block;column-count:3;column-gap:12px;column-fill:balance;width:100%;box-sizing:border-box}
 #contentForms .mp-content-branding-columns{display:contents}
 #contentForms .mp-content-branding-column{display:flex;flex-direction:column;align-items:stretch;gap:12px;min-width:0}
 #contentForms .mp-content-branding-column>.mp-content-field{width:100%;min-width:0;min-height:0;align-self:stretch;break-inside:avoid}

 /* Distribución compacta universal: aprovecha las columnas sin dejar huecos por tarjetas altas. */
 #contentForms>div:not(.mp-content-branding-grid){display:block!important;column-count:3;column-gap:12px;column-fill:balance;width:100%;min-width:0}
 #contentForms>div:not(.mp-content-branding-grid)>*{display:inline-block;width:100%;max-width:100%;margin:0 0 10px;vertical-align:top;break-inside:avoid;box-sizing:border-box}
 #contentForms .mp-content-field,#contentForms details{min-width:0;max-width:100%;margin:0 0 10px;break-inside:avoid}
 #contentForms .mp-content-field{padding:11px!important;border-radius:10px!important}
 #contentForms .mp-content-field>label{gap:5px!important;line-height:1.3!important}
 #contentForms .mp-content-field input:not([type=file]),#contentForms .mp-content-field textarea,#contentForms .mp-content-field select{min-height:38px!important;padding:8px 10px!important}
 #contentForms .mp-content-field textarea{min-height:76px!important}
 #contentForms .mp-content-field>p{margin:3px 0!important;line-height:1.35!important}
 #contentForms .mp-content-field .mp-content-image-preview{height:100px!important;margin:3px 0!important}
 #contentForms .mp-content-field input[type=file]{min-height:34px!important;padding:5px!important}
 #contentForms .mp-content-field button{min-height:34px!important;padding:7px 10px!important;margin:3px 4px 3px 0!important}
 #contentForms .mp-content-color-group{width:100%;box-sizing:border-box}
 #contentForms .mp-content-color-group>summary{padding-bottom:7px!important}
 #contentForms .mp-content-color-group>.mp-content-field{padding:9px!important;margin:0!important}
 #contentForms .mp-content-branding-grid>.mp-content-field{display:inline-flex;width:100%;margin:0 0 10px;break-inside:avoid;padding:11px!important}
 #contentForms .mpi-brand-preview{margin:0 0 12px!important}
 @media(max-width:1000px){#contentForms>div:not(.mp-content-branding-grid){column-count:2}}
 @media(max-width:600px){#contentForms>div:not(.mp-content-branding-grid){column-count:1}#contentForms .mp-content-field .mp-content-image-preview{height:130px!important}}
 #contentForms .mp-content-branding-grid{width:100%;box-sizing:border-box}
 #contentForms .mp-content-branding-grid>.mp-content-field{display:flex;flex-direction:column;align-items:stretch;align-self:start;height:auto;min-height:0;gap:8px;min-width:0;max-width:100%;padding:14px;border:1px solid #354c58;border-radius:12px;background:linear-gradient(160deg,#10212a,#0b171d);box-shadow:0 8px 20px rgba(0,0,0,.12);overflow:hidden}
 #contentForms .mp-content-branding-grid>.mp-content-field>label{display:grid;gap:7px;margin:0;min-width:0;color:#f3f6f7;font-weight:650;line-height:1.4}
 #contentForms .mp-content-branding-grid>.mp-content-field input:not([type=file]),#contentForms .mp-content-branding-grid>.mp-content-field textarea{display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box}
 #contentForms .mp-content-branding-grid>.mp-content-field input[type=file]{display:block;width:100%;max-width:100%;min-width:0;margin:8px 0 0;padding:8px;box-sizing:border-box;font-size:12px}
 #contentForms .mp-content-branding-grid .mp-content-image-preview{display:block;width:100%;height:112px;max-width:100%;object-fit:contain;background:#10232c;border:1px solid #304753;border-radius:9px;margin:4px 0;padding:5px;box-sizing:border-box}
 #contentForms .mp-content-branding-grid .mp-image-tools{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin:5px 0}
 #contentForms .mp-content-branding-grid .mp-image-tools button,#contentForms .mp-content-branding-grid>.mp-content-field>button{max-width:100%;min-height:38px;white-space:normal;overflow-wrap:anywhere}
 #contentForms .mp-content-branding-grid>.mp-content-field>p{max-width:100%;margin:4px 0;color:#c6d3d9;font-size:12px;line-height:1.4;overflow-wrap:anywhere}
 #contentForms .mp-content-branding-grid>button:last-child{grid-column:1/-1;justify-self:start;min-height:44px;padding-inline:22px}
 @media(max-width:1050px){#contentForms .mp-content-branding-columns{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:560px){#contentForms .mp-content-branding-columns{grid-template-columns:minmax(0,1fr)}#contentForms .mp-content-branding-grid .mp-content-image-preview{height:150px}}

  #contentForms .mp-content-color-group{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:13px;margin:0 0 10px;border:1px solid #435c68;border-radius:13px;background:linear-gradient(145deg,#142b36,#0c1b23);min-width:0;break-inside:avoid;}
 #contentForms .mp-content-color-group>summary{grid-column:1/-1;display:flex;align-items:center;gap:9px;padding:2px 2px 10px;color:#f3d17c;font-size:15px;font-weight:850;border-bottom:1px solid #304955;cursor:pointer;list-style:none}
 #contentForms .mp-content-color-group>summary::-webkit-details-marker{display:none}
 #contentForms .mp-content-color-group>summary:before{content:'▸';font-size:16px;transition:transform .18s}
 #contentForms .mp-content-color-group[open]>summary:before{transform:rotate(90deg)}
 #contentForms .mp-content-color-group>.mp-content-field{min-width:0;margin:0;padding:12px;border:1px solid #354f5c;border-radius:10px;background:#10232d}
 #contentForms .mp-content-color-group>.mp-content-field>label{display:grid;gap:8px;margin:0;font-size:12px;font-weight:800}
 #contentForms .mp-content-color-group input[type=color]{width:100%;height:44px;padding:5px;border:1px solid #506a76;border-radius:8px;background:#091923;cursor:pointer}
 @media(max-width:1000px){#contentForms .mp-content-branding-grid{column-count:2}#contentForms .mp-content-color-group{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:600px){#contentForms .mp-content-branding-grid{column-count:1}#contentForms .mp-content-color-group{grid-template-columns:repeat(2,minmax(0,1fr))}#contentForms .mp-content-color-group>.mp-content-field{padding:9px}}
 #contentForms .mpi-brand-preview{column-span:all;display:grid;grid-template-columns:110px minmax(0,1fr);align-items:center;gap:18px;margin:0 0 2px;padding:16px 18px;border:1px solid #9d7b3c;border-radius:13px;background:linear-gradient(110deg,#0b1d2d,#183650 60%,#0b1d2d);box-shadow:0 10px 26px rgba(0,0,0,.2)}
 #contentForms .mpi-brand-preview img{width:104px;height:88px;object-fit:contain;background:#0a1a28;border:1px solid #3d5870;border-radius:9px;padding:5px}
 #contentForms .mpi-brand-preview-copy{display:grid;gap:5px;min-width:0}
 #contentForms .mpi-brand-preview-kicker{margin:0;color:#a9bfd0;font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}
 #contentForms .mpi-brand-preview-name{margin:0;color:#f0c45d;font-size:clamp(19px,2vw,27px);font-weight:900;line-height:1.1;overflow-wrap:anywhere}
 #contentForms .mpi-brand-preview-tagline{margin:0;color:#fff;font-size:11px;font-weight:800;letter-spacing:.08em;overflow-wrap:anywhere}
 @media(max-width:1050px){#contentForms .mp-content-branding-columns{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:560px){#contentForms .mp-content-branding-columns{grid-template-columns:minmax(0,1fr)}#contentForms .mpi-brand-preview{grid-template-columns:74px minmax(0,1fr);gap:10px;padding:12px}#contentForms .mpi-brand-preview img{width:72px;height:68px}#contentForms .mpi-brand-preview-tagline{font-size:9px;letter-spacing:.03em}}
 `;
 document.head.append(brandingGridStyle);
 const shortcuts=el('div');shortcuts.className='mp-content-shortcuts';shortcuts.dataset.permission='edit_content';holder.children[0].textContent='Editar textos, fotos y apartados de la página';holder.children[0].after(shortcuts);const guidance=el('p','Elige abajo qué parte de la página quieres editar. Los cambios quedan en borrador hasta pulsar Guardar y publicar.');shortcuts.append(guidance);
 const quickGroups=[['roofingPage','Tejas españolas y SEO'],['branding','Nombre Mega Prime Importaciones y logotipos'],['header','Menú: Inicio, Cubiertas, Acabados y demás enlaces'],['hero','Portada: Ideas para construir, cubiertas y acabados'],['__heroPhotos','Fotos que cambian en la portada'],['categorySection','Texto: Explora las categorías'],['categories','Fotos y descripciones de categorías'],['catalog','Texto: Materiales para tu proyecto'],['products','Productos: nombres, fotos, descripciones y colores'],['company','Empresa, misión y visión'],['footer','Textos e imágenes del pie de página'],['design','Colores y efectos'],['videoLibrary','Videos: encabezados, tarjeta Nuestros videos y guía'],['distributors','Distribuidores y soluciones para constructores'],['reviews','Opiniones, valoraciones y promedio general'],['indicators','Indicadores y gráficos'],['benefits','Asesoría y beneficios'],['technicalBenefits','Beneficios técnicos y asesorías'],['contactSection','Contacto, correo y teléfonos'],['location','Ubicación y mapa'],['social','Redes sociales: enlaces e imágenes'],['whatsapp','WhatsApp y números de atención'],['quoteUI','Carrito y solicitud de cotización'],['quotePrint','Textos de cotización y documento PDF'],['catalogPrint','Catálogo digital y documento descargable'],['updates','Estados: título y textos de la sección']];
 quickGroups.splice(quickGroups.findIndex(([key])=>key==='company')+1,0,['supplier','Materiales y respaldo técnico: foto y ficha']);
 for(const [key,text]of quickGroups){const b=el('button',text);b.type='button';b.onclick=()=>{if(key==='roofingPage'){document.getElementById('roofingButton').click();return}if(key==='location'&&window.MP_openLocationEditor){MP_openLocationEditor();return}if(key==='whatsapp'&&window.MP_openContacts){MP_openContacts();return}if(key==='social'&&window.MP_openSocialEditor){MP_openSocialEditor();return}if(['products','categories'].includes(key)&&window.MP_openCatalog){MP_openCatalog(key);return}chooseSection(key);for(const details of form.querySelectorAll(':scope > details')){details.open=true;details.ontoggle?.()}form.scrollIntoView?.({behavior:'smooth',block:'start'})};shortcuts.append(b)}
 let updating=false;
 const canOrder=()=>window.MP_can?.('manage_visibility')&&window.MP_can?.('edit_content');
 const orderButton=el('button','Orden de los apartados');
 orderButton.id='mp-open-section-order';
 orderButton.type='button';
 orderButton.hidden=true;
 orderButton.dataset.permission='manage_visibility';
 const contentButton=document.querySelector('[data-tab="contentTab"]');
 if(contentButton)contentButton.after(orderButton);else shortcuts.append(orderButton);
 orderButton.onclick=()=>{
  if(!canOrder())return;
  contentButton?.click();
  chooseSection('sections');
  form.scrollIntoView({block:'start'});
 };
 let openOrder=new URLSearchParams(location.search).get('seccion')==='orden';
 window.addEventListener('mp:permissions',()=>{
  if(!openOrder||!canOrder())return;
  openOrder=false;
  requestAnimationFrame(()=>{if(!window.MP_adminNavigated&&canOrder())orderButton.click()});
 });
 const orderStyle=el('style',`
 #workspace #mp-open-section-order[hidden]{display:none!important}
 #mp-section-order{grid-column:1/-1;min-width:0;scroll-margin-top:90px}
 #mp-section-order ol{list-style:none;margin:12px 0;padding:0}
 #mp-section-order li{display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #355161}
 #mp-section-order li>span{flex:1;min-width:0;overflow-wrap:anywhere;font-weight:700}
 #mp-section-order li>small{color:#f2c567;font-weight:700}
 #mp-section-order button{min-height:44px;margin:0;padding:9px 13px}
 #mp-section-order button:disabled{opacity:.4;cursor:default}
 #mp-section-order [role=status]{margin:12px 0;overflow-wrap:anywhere;color:#f3d694}
 #mp-section-order button:focus-visible{outline:2px solid #f3d694;outline-offset:2px}
 #mp-save-order{color:#14202c;background:#f2bc48;font-weight:800}
 @media(max-width:560px){
  #mp-section-order li{display:grid;grid-template-columns:auto 1fr 1fr}
  #mp-section-order li>span{grid-column:2/4}
  #mp-section-order li>button:first-of-type{grid-column:2}
  #mp-save-order{width:100%}
 }
 `);
 document.head.append(orderStyle);
 let savingOrder=false;
 // Comparar el contenido sin su posición para evitar publicar otras ediciones del borrador.
 const blockSignature=blocks=>configSignature((blocks||[]).map(({after,...body})=>configSignature(body)).sort());
 function drawOrder(){
  if(!canOrder())return;
  const box=el('section'),list=el('ol'),notice=el('p'),save=el('button','Guardar orden y publicar');
  box.id='mp-section-order';
  notice.setAttribute('role','status');
  save.id='mp-save-order';save.type='button';save.disabled=savingOrder;
  box.append(el('h2','Orden de los apartados'),
   el('p','Los apartados aparecerán de arriba hacia abajo. El encabezado y el pie permanecen fijos. Los apartados ocultos conservan su posición.'),
   list,save,notice);
  form.append(box);
  function refresh(){
   const rows=MPSections.rows(draft);
   list.replaceChildren();
   rows.forEach((row,i)=>{
    const li=el('li');
    li.dataset.mpOrderKey=row.key;
    const hidden=!row.visible||draft.visibility?.sections?.[row.key]===false;
    li.append(el('small',String(i+1).padStart(2,'0')),el('span',row.label+(hidden?' (oculto)':'')));
    for(const [dir,offset,label] of [['up',-1,'Subir'],['down',1,'Bajar']]){
     const button=el('button',label);
     button.type='button';button.dataset.mpMove=dir;
     button.setAttribute('aria-label',label+' '+row.label);
     button.disabled=savingOrder||i+offset<0||i+offset>=rows.length;
     button.onclick=()=>{
      if(savingOrder||!canOrder())return;
      const change=MPSections.move(draft,row.key,offset);
      if(!change)return;
      updating=true;
      try{Object.assign(draft,change);preview()}finally{updating=false}
      refresh();
      const moved=list.children[i+offset],same=moved.querySelector('[data-mp-move="'+dir+'"]');
      (same.disabled?moved.querySelector('button:enabled'):same)?.focus({preventScroll:true});
      moved.scrollIntoView({block:'nearest'});
      notice.textContent=row.label+' en la posición '+(i+offset+1)+'. Guarda el orden para publicarlo.';
     };
     li.append(button);
    }
    list.append(li);
   });
  }
  save.onclick=async()=>{
   if(savingOrder||!canOrder())return;
   if(blockSignature(current.customBlocks)!==blockSignature(draft.customBlocks)){
    notice.textContent='También editaste apartados personalizados. Usa «Guardar y publicar» para publicar el contenido y su orden juntos.';
    return;
   }
   savingOrder=true;save.disabled=true;refresh();
   notice.textContent='Guardando el orden…';
   try{
    const order=MPSections.reorder(draft,MPSections.rows(draft));
    const published=new Map(MPSections.normalize(current).map(row=>[row.key,row]));
    const payload=structuredClone(current);
    const keys=order.sections.filter(row=>published.has(row.key)).map(row=>row.key);
    for(const key of published.keys())if(!keys.includes(key))keys.push(key);
    payload.sections=keys.map(key=>published.get(key));
    if(order.customBlocks)payload.customBlocks=order.customBlocks;
    await publishConfig(payload,'Orden de los apartados de la tienda');
    updating=true;
    try{preview()}finally{updating=false}
    notice.textContent='Orden guardado y publicado. Los demás cambios siguen en el borrador.';
    say('Orden guardado y publicado.');
   }catch(error){
    notice.textContent=/conflict|otra versión|otro integrante/i.test(error.message)
     ?'La tienda cambió en otra sesión. El orden sigue en tu borrador. Revisa la última versión antes de volver a guardar.'
     :'No se guardó el orden. '+error.message;
   }finally{savingOrder=false;save.disabled=false;refresh()}
  };
  refresh();
 }

 const at=(o,path)=>path.reduce((v,k)=>v?.[k],o);
 function assign(path,v){let o=draft;for(const k of path.slice(0,-1))o=o[k];o[path.at(-1)]=v;updating=true;try{remember();rememberSection(path)}finally{updating=false}}
 function title(k){return labels[k]||groups[k]||String(k).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' ')}
 function normalizeContentKey(k){return String(k||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()}
 // Mantener el archivo en el dispositivo y vincularlo al elemento que se editó.
 const picks=new Map();
 window.MP_pendingContent?.add(()=>picks.size>0);
 const canEdit=()=>!!window.MP_can?.('edit_content');
 const fileOwner=path=>{
  const i=path.findLastIndex(k=>typeof k==='number');
  return i<0?null:at(draft,path.slice(0,i+1));
 };
 // Una publicación puede sustituir las referencias por copias de las fichas.
 const sameOwner=(a,b)=>a===b||(a?.id!=null&&a.id===b?.id)||
  (a!=null&&b!=null&&JSON.stringify(a)===JSON.stringify(b));
 function savePicks(){
  if(!picks.size){window.MPDrafts?.clear('content-files');return}
  const files=[];
  for(const [key,{owner}] of picks){
   const path=JSON.parse(key);
   if(sameOwner(fileOwner(path),owner))files.push({path,id:owner?.id??null});
  }
  window.MPDrafts?.save('content-files',{revision,files});
 }
 function removePick(key){
  if(!picks.delete(key))return;
  window.MPDrafts?.file('content-files',key,null);
  savePicks();
 }
 function fileField(path){
  const key=JSON.stringify(path);
  const owner=fileOwner(path);
  const previous=picks.get(key);
  if(previous&&sameOwner(previous.owner,owner))return previous.input;
  removePick(key);
  const input=el('input');input.type='file';
  input.onchange=()=>{
   if(!canEdit()||!sameOwner(owner,fileOwner(path)))return;
   if(!input.files?.length){removePick(key);return}
   picks.set(key,{input,owner});
   rememberSection(path);
   window.MPDrafts?.file('content-files',key,input.files[0]);
   savePicks();
  };
  return input;
 }
 function uploaded(path,file,chosen){
  const key=JSON.stringify(path);
  if(chosen!==file.files[0]||picks.get(key)?.input!==file||!sameOwner(picks.get(key).owner,fileOwner(path)))throw Error('Cambiaste el archivo durante la subida. Revisa tu selección antes de guardar.');
  removePick(key);file.value='';
 }
 window.MPDrafts?.register('content-files',{allowed:canEdit,restore(data){
  for(const {path,id} of data.files){
   if(!Array.isArray(path)||typeof at(draft,path)!=='string')continue;
   const key=JSON.stringify(path),owner=fileOwner(path);
   if(picks.has(key)||(owner?.id??null)!==id)continue;
   if(owner!==null&&id===null&&data.revision!==revision){
    say('La lista publicada cambió. Vuelve a seleccionar el archivo para la ficha correcta.');
    continue;
   }
   const input=fileField(path),pick={input,owner};
   picks.set(key,pick);
   window.MPDrafts.readFile('content-files',key).then(file=>{
    if(picks.get(key)!==pick||!canEdit()||!sameOwner(fileOwner(path),owner))return;
    if(!file)throw Error();
    const files=new DataTransfer();files.items.add(file);input.files=files.files;
   }).catch(()=>{
    if(picks.get(key)!==pick)return;
    picks.delete(key);
    say('Vuelve a seleccionar el archivo que quedó pendiente en el editor de contenido.');
   });
  }
  render();
 }});
 // Conservar el apartado y abrir los grupos del campo que se estaba editando.
 // También se registra la ruta al seleccionar un archivo sin editar el texto.
 function rememberSection(path){
  const section=select.value;
  if(!window.MPDrafts||!canEdit()||!section)return;
  if(path&&!Array.isArray(path))return;
  window.MPDrafts.save('content-view',{section,path});
 }
 window.MPDrafts?.register('content-view',{allowed:canEdit,restore({section,path}){
  if(![...select.options].some(o=>o.value===section))return;
  select.value=section;render();
  if(!Array.isArray(path)||path.length>32)return;
  for(let i=2;i<=path.length;i++){
   const key=JSON.stringify(path.slice(0,i));
   const group=[...form.querySelectorAll('details[data-mp-group]')].find(n=>n.dataset.mpGroup===key);
   if(group){group.open=true;group.ontoggle?.()}
  }
 }});
 function draw(value,path,host){
  if(Array.isArray(value)){
   const list=el('div');host.append(list);value.forEach((v,i)=>{const item=el('details'),summary=el('summary',(v&&typeof v==='object'?(v.name||v.title||v.label||v.question):v)||'Elemento '+(i+1));item.dataset.mpGroup=JSON.stringify([...path,i]);item.append(summary);let built=false;item.ontoggle=()=>{if(item.open&&!built){built=true;draw(v,[...path,i],item)}};
    for(const [text,fn] of [['Subir',()=>{if(i){[value[i-1],value[i]]=[value[i],value[i-1]]}}],['Bajar',()=>{if(i<value.length-1){[value[i+1],value[i]]=[value[i],value[i+1]]}}],['Eliminar',()=>{if(confirm('¿Eliminar este elemento del borrador?'))value.splice(i,1)}]]){const b=el('button',text);b.type='button';b.onclick=()=>{value=at(draft,path);fn();assign(path,value);render()};if(window.MP_can?.('manage_visibility')||!['categories','sections','header','customBlocks'].includes(path[0]))item.append(b)}list.append(item)});
   const add=el('button','Añadir elemento');add.type='button';add.onclick=()=>{value=at(draft,path);const template=value[0]??at(MPI_CMS_DEFAULTS,path)?.[0]??'';const next=structuredClone(template);if(next&&typeof next==='object'&&!Array.isArray(next)){if('id'in next)next.id=Number.isFinite(Number(next.id))?Math.max(0,...value.map(x=>Number(x.id)||0))+1:crypto.randomUUID();if('name'in next)next.name='Nuevo elemento';if('title'in next)next.title='Nuevo elemento';}value.push(next);assign(path,value);render();form.querySelectorAll('details').forEach((d,i,a)=>{if(i===a.length-1)d.open=true})};if(window.MP_can?.('manage_visibility')||!['categories','sections','header','customBlocks'].includes(path[0]))host.append(add);return;
  }
  if(value&&typeof value==='object'){for(const [k,v]of Object.entries(value)){if(internal.has(k)||(!window.MP_can?.('manage_visibility')&&path?.[0]==='categories'&&k==='name')||(!window.MP_can?.('manage_visibility')&&['visible','showPurposeNav','showStories','topVisible','action','target'].includes(k)))continue;if(v!==null&&typeof v==='object'){const details=el('details'),summary=el('summary',title(k));if(['color','colors','colores'].includes(normalizeContentKey(k)))details.classList.add('mp-content-color-group');details.dataset.mpGroup=JSON.stringify([...path,k]);details.append(summary);let built=false;details.ontoggle=()=>{if(details.open&&!built){built=true;draw(v,[...path,k],details)}};host.append(details)}else draw(v,[...path,k],host)}return}
  const key=path.at(-1),fieldBox=el('div'),label=el('label',title(key));fieldBox.className='mp-content-field';if(path.join('.')==='branding.name'||path.join('.')==='branding.tagline')fieldBox.classList.add('mp-content-compact-text');let input;
  if(['headerNameColor','headerTaglineColor','footerNameColor','footerTaglineColor'].includes(key)){input=el('select');for(const [v,t]of [['auto','Colores actuales de la marca'],['#FFFFFF','Blanco'],['#E8B94E','Dorado Mega Prime'],['#D7E0E5','Gris claro'],['#173B56','Azul profundo'],['#0B2233','Azul marino']]){const o=el('option',t);o.value=v;input.append(o)}input.value=value||'auto';input.onchange=()=>assign(path,input.value)}
  else if(typeof value==='boolean'){input=el('input');input.type='checkbox';input.checked=value;input.onchange=()=>assign(path,input.checked)}
  else if(key==='action'&&typeof value==='string'){input=el('select');for(const [v,t]of [['section','Ir a un apartado'],['category','Abrir categoría'],['calculator','Abrir calculadora'],['cart','Abrir carrito'],['digital-catalog','Abrir catálogo digital'],['url','Abrir enlace']]){const o=el('option',t);o.value=v;input.append(o)}input.value=value;input.onchange=()=>assign(path,input.value)}
  else{input=el(typeof value==='string'&&(/description|body|text|note|mission|vision|answer|help|greeting|fallback/i.test(key)||value.length>100)?'textarea':'input');input.value=value??'';if(typeof value==='number'){input.type='number';input.step='any'}input.oninput=()=>assign(path,typeof value==='number'?Number(input.value):value===null?(input.value.trim()===''?null:Number(input.value)):input.value);}
  label.append(input);fieldBox.append(label);host.append(fieldBox);
  if(typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)){const picker=el('input');picker.type='color';picker.value=value;picker.setAttribute('aria-label','Elegir '+title(key));picker.oninput=()=>{input.value=picker.value;assign(path,picker.value)};label.append(picker)}
  if(path[0]==='videoLibrary'&&key==='guideUrl'){
   const video=el('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.style.cssText='display:block;width:min(100%,420px);max-height:240px;margin:12px 0';
   const safeVideo=v=>{if(/^uploads\/videos\/[a-z0-9._-]+\.(mp4|webm)$/i.test(v))return v;try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};video.src=safeVideo(value);video.hidden=!video.src;fieldBox.append(video);const original=input.oninput;input.oninput=()=>{original?.();video.src=safeVideo(input.value);video.hidden=!video.src};const file=fileField(path);file.accept='video/mp4,video/webm';const upload=el('button','Subir y usar otro video tutorial'),notice=el('p');upload.type='button';upload.onclick=async()=>{upload.disabled=true;try{if(!file.files[0])throw Error('Selecciona un video MP4 o WEBM');const chosen=file.files[0],result=await MP.upload(chosen);uploaded(path,file,chosen);input.value=result;video.src=result;video.hidden=false;assign(path,result);notice.textContent='Video tutorial en el borrador. Guarda y publica para mostrarlo.'}catch(e){notice.textContent=e.message}finally{upload.disabled=false}};fieldBox.append(file,upload,notice);
  }
  if(key==='technicalUrl'&&['supplier','company'].includes(path[0])&&typeof value==='string'){
   const preview=el('p',value?'Ficha técnica enlazada: '+value:'No hay una ficha PDF cargada todavía.');
   const file=fileField(path);file.accept='application/pdf,.pdf';file.setAttribute('aria-label','Seleccionar ficha técnica PDF para '+path[0]);
   const upload=el('button',value?'Reemplazar ficha técnica PDF':'Cargar ficha técnica PDF'),notice=el('p');upload.type='button';
   upload.onclick=async()=>{upload.disabled=true;try{const chosen=file.files?.[0];if(!chosen)throw Error('Selecciona un archivo PDF.');if(chosen.type!=='application/pdf'||!chosen.name.toLowerCase().endsWith('.pdf'))throw Error('Solo se admiten documentos PDF.');const saved=await MP.uploadTechnicalDocument(chosen,'sections/'+path[0]+'.pdf');uploaded(path,file,chosen);input.value=saved.url;assign(path,saved.url);preview.textContent='Ficha PDF cargada en el borrador: '+saved.name+'. Al reemplazarla se sobrescribe la misma ruta.';notice.textContent='Guarda y publica para mostrar el enlace a los visitantes.'}catch(e){notice.textContent=e.message}finally{upload.disabled=false}};
   fieldBox.append(preview,file,upload,notice);
  }
  if((/image|photo|logo|emblem|wordmark|browserIcon/i.test(String(key))||path.some(k=>/^(gallery|images|photos|imageSets)$/i.test(String(k))))&&typeof value==='string'){
   const imageValue=v=>/^photo-[a-z0-9-]+$/i.test(v)?'https://images.unsplash.com/'+v+'?auto=format&fit=crop&w=1200&q=85':v||(/^(logoEmblem|footerLogoEmblem|browserIcon)$/.test(String(key))?'mpi_emblema_leon_cubierta.webp':'');const thumb=el('img');thumb.className='mp-content-image-preview';thumb.alt=title(key);thumb.src=imageValue(value);thumb.hidden=!imageValue(value);fieldBox.append(el('p',typeof current!=='undefined'&&at(current,path)===value&&value?'Imagen publicada (también en el borrador)':'Imagen del borrador (la que se publicará al guardar)'),thumb);
   const tools=(source,label)=>{const row=el('div');row.className='mp-image-tools';const open=el('button','Abrir '+label),download=el('button','Descargar '+label),info=el('p');open.type=download.type='button';const valid=()=>{const v=imageValue(source());if(!v)throw Error('No hay imagen seleccionada');const u=new URL(v,location.href);if(!['https:','http:','data:'].includes(u.protocol)||(u.protocol==='data:'&&!u.href.startsWith('data:image/')))throw Error('El enlace de imagen no es válido');return u.href};open.onclick=()=>{try{window.open(valid(),'_blank','noopener,noreferrer')}catch(e){info.textContent=e.message}};download.onclick=async()=>{download.disabled=true;try{info.textContent='Preparando copia de la imagen…';const response=await fetch(valid(),{credentials:'omit'});if(!response.ok)throw Error('No se pudo descargar la imagen');const blob=await response.blob();if(!blob.type.startsWith('image/'))throw Error('El enlace no devolvió una imagen');const u=URL.createObjectURL(blob),a=el('a');a.href=u;const ext=({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/svg+xml':'svg','image/gif':'gif'})[blob.type]||'img';a.download='mega-prime-'+String(path.at(-1)).replace(/[^a-z0-9_-]/gi,'-')+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);info.textContent='Copia preparada para descargar.'}catch(e){info.textContent=e.message+'. Puedes usar Abrir imagen para guardarla desde el navegador.'}finally{download.disabled=false}};row.append(open,download,info);fieldBox.append(row)};
   tools(()=>input.value,'imagen del borrador');const published=typeof current!=='undefined'?at(current,path):undefined;if(typeof published==='string'&&published&&published!==value){const currentImage=el('img');currentImage.className='mp-content-image-preview';currentImage.alt='Imagen publicada';currentImage.src=imageValue(published);fieldBox.append(el('p','Imagen actualmente publicada (sin los cambios del borrador)'),currentImage);tools(()=>published,'imagen publicada')}
   const original=input.oninput;input.oninput=()=>{original?.();thumb.src=imageValue(input.value);thumb.hidden=!imageValue(input.value)};const file=fileField(path);file.accept='image/png,image/jpeg,image/webp';file.setAttribute('aria-label','Seleccionar imagen para '+title(key));const upload=el('button','Subir y usar esta imagen'),notice=el('p');upload.type='button';upload.onclick=async()=>{upload.disabled=true;try{if(!file.files[0])throw Error('Selecciona una imagen');notice.textContent='Subiendo imagen…';const chosen=file.files[0],u=await MP.upload(chosen);uploaded(path,file,chosen);input.value=u;thumb.src=u;thumb.hidden=false;assign(path,u);notice.textContent='Imagen añadida al borrador. Guarda y publica para mostrarla.'}catch(e){notice.textContent=e.message}finally{upload.disabled=false}};fieldBox.append(file,upload,notice);
  }
 }

 function drawHeroPhotos(){
  form.append(el('h3','Imágenes que rotan junto al título de portada'),el('p','Estas fotos pertenecen a los productos destacados. Al reemplazar una foto también cambias la imagen principal de ese producto en el catálogo.'));
  draft.hero||={};const ids=draft.hero.featuredIds||=[];const products=draft.products||[];
  for(const [position,id]of ids.entries()){
   const index=products.findIndex(p=>String(p.id)===String(id)),product=products[index];const box=el('details');box.append(el('summary',(position+1)+'. '+(product?.name||'Producto no disponible')));
   if(product){box.dataset.mpGroup=JSON.stringify(['products',index]);const img=el('img');img.className='mp-content-image-preview';img.alt=product.name||'Imagen de portada';img.src=product.image||'';box.append(img);let built=false;box.ontoggle=()=>{if(box.open&&!built){built=true;draw(product.name,['products',index,'name'],box);draw(product.image||'',['products',index,'image'],box)}}}
   for(const [text,change]of [['Subir foto en la secuencia',()=>{if(position)[ids[position-1],ids[position]]=[ids[position],ids[position-1]]}],['Bajar foto en la secuencia',()=>{if(position<ids.length-1)[ids[position+1],ids[position]]=[ids[position],ids[position+1]]}],['Retirar de portada',()=>ids.splice(position,1)]]){const b=el('button',text);b.type='button';b.onclick=()=>{change();assign(['hero','featuredIds'],ids);render()};box.append(b)}form.append(box)
  }
  const picker=el('select');picker.setAttribute('aria-label','Producto para añadir al carrusel de portada');for(const p of products.filter(p=>!ids.some(id=>String(id)===String(p.id)))){const option=el('option',p.name);option.value=String(p.id);picker.append(option)}
  const add=el('button','Añadir foto de este producto a la portada');add.type='button';add.onclick=()=>{if(ids.length>=24){say('La portada admite hasta 24 imágenes.');return}const p=products.find(p=>String(p.id)===picker.value);if(!p)return;ids.push(p.id);assign(['hero','featuredIds'],ids);render()};form.append(picker,add)
 }
 function fill(def,actual){if(actual===undefined)return structuredClone(def);if(def&&actual&&typeof def==='object'&&typeof actual==='object'&&!Array.isArray(def)&&!Array.isArray(actual)){const result={...actual};for(const k of Object.keys(def))result[k]=fill(def[k],actual[k]);return result}return actual}
 window.MP_contentDefaults=source=>fill(MPI_CMS_DEFAULTS,source);
 function applyAdminTypography(t){
  const value=(key,fallback,min,max)=>Math.max(min,Math.min(max,Number(t?.[key])||fallback));
  const body=value('bodyPx',14,12,20),small=value('smallPx',12,10,16),button=value('buttonPx',14,12,18),section=value('sectionTitlePx',25,18,42),card=value('cardTitlePx',16,13,26);
  let style=document.getElementById('mpiAdminTypographyLive');
  if(!style){style=document.createElement('style');style.id='mpiAdminTypographyLive';document.head.append(style)}
  style.textContent=`
   #workspace{font-size:${body}px!important}
   #workspace p,#workspace label,#workspace input,#workspace select,#workspace textarea,#workspace .mp-content-field{font-size:${body}px!important}
   #workspace button,#workspace .btn{font-size:${button}px!important}
   #workspace h1,#workspace h2{font-size:${section}px!important}
   #workspace h3,#workspace summary{font-size:${card}px!important}
   #workspace small,#workspace .mp-content-hint{font-size:${small}px!important}
  `;
 }
 function buildForm(){orderButton.hidden=orderButton.disabled=!canOrder();draft=fill(MPI_CMS_DEFAULTS,draft);applyAdminTypography(draft.typography);const chosen=select.value;select.replaceChildren();if(!window.MP_can||MP_can('edit_content')){const photos=el('option','Fotos que cambian en la portada');photos.value='__heroPhotos';select.append(photos)}for(const k of Object.keys(draft)){if((k==='sections'&&!canOrder())||internal.has(k)||(!window.MP_can?.('manage_visibility')&&['visible','showPurposeNav','showStories','topVisible','action','target'].includes(k)))continue;if(window.MP_can&&((k==='visibility'&&!MP_can('manage_visibility'))||(k==='chatbot'&&!MP_can('manage_chatbot'))||(!MP_can('edit_content')&&k!=='visibility')))continue;const option=el('option',groups[k]||title(k));option.value=k;select.append(option)}if(chosen&&[...select.children].some(o=>o.value===chosen))select.value=chosen;else if(!chosen&&draft.branding&&(!window.MP_can||MP_can('edit_content')))select.value='branding';form.replaceChildren();form.classList.toggle('mp-content-branding-grid',select.value==='branding');if(select.value==='branding'){const branding=draft.branding||{},preview=el('div'),img=el('img'),copy=el('div');preview.className='mpi-brand-preview';img.alt='Emblema Mega Prime';copy.className='mpi-brand-preview-copy';copy.append(el('p','VISTA PREVIA DE MARCA'),el('strong',branding.name||'Mega Prime Importaciones'),el('p',branding.tagline||'CALIDAD · CONFIANZA · DURABILIDAD'));copy.children[0].className='mpi-brand-preview-kicker';copy.children[1].className='mpi-brand-preview-name';copy.children[2].className='mpi-brand-preview-tagline';preview.append(img,copy);form.append(preview);updateBrandPreview();}if(select.value==='whatsapp'&&window.MP_openContacts){
   const open=el('button','Editar números y destinos de WhatsApp');
   open.type='button';open.onclick=()=>MP_openContacts();form.append(open);
   return;
  }
  if(select.value==='sections'){drawOrder();return}
  if(select.value==='__heroPhotos')drawHeroPhotos();else if(select.value)draw(draft[select.value],[select.value],form);
  if(select.value==='branding'){
   const preview=form.querySelector(':scope > .mpi-brand-preview');
   const applyPlaceholder=null;
   const fields=[...form.querySelectorAll(':scope > .mp-content-field')];
   form.replaceChildren();
   if(preview)form.append(preview);
   fields.forEach(field=>form.append(field));
  }
  const apply=el('button','Aplicar y ver el borrador');apply.type='button';apply.onclick=()=>{updating=true;try{fields();preview();say('Borrador actualizado. Pulsa Guardar y publicar para mostrarlo en la página.')}finally{updating=false}};form.append(apply)}
 function chooseSection(key){
  select.value=key;
  render();
  // El botón de orden abre esta misma pantalla. Al salir del orden, restaurar
  // la pestaña de contenido antes de guardar el último apartado elegido.
  if(key!=='sections'&&orderButton.classList.contains?.('is-current'))contentButton?.click();
  rememberSection();
 }
 select.onchange=()=>{chooseSection(select.value);if(select.value==='whatsapp')window.MP_openContacts?.()};
 // No sustituir los controles ni los archivos seleccionados al refrescar otro apartado.
 const accessKey=()=>['edit_content','manage_visibility','manage_chatbot'].map(key=>!!window.MP_can?.(key)).join(',');
 function formKey(){
  const key=select.value;
  const related=key==='__heroPhotos'?[draft.hero?.featuredIds,draft.products]
   :key==='sections'?[draft.customBlocks,draft.visibility?.sections]:null;
  return JSON.stringify([key,Object.keys(draft).sort(),draft[key],related]);
 }
 let lastAccess,lastForm;
 function render(){
  buildForm();
  lastAccess=accessKey();
  lastForm=formKey();
 }
 window.addEventListener('mp:permissions',()=>{
  if(!window.MP_can?.('edit_content'))picks.clear();
  if(lastAccess!==accessKey())render();
 });
 window.addEventListener('mp:draft-changed',()=>{
  const next=formKey();
  for(const [key,{owner}] of picks)if(!sameOwner(fileOwner(JSON.parse(key)),owner))removePick(key);
  if(picks.size)savePicks();
  if(updating)lastForm=next;
  else if(lastAccess!==accessKey()||lastForm!==next)render();
 });
 window.addEventListener('mp:session-locked',()=>{
  picks.clear();lastAccess=lastForm=undefined;
  select.replaceChildren();
  form.replaceChildren();
 });
 // La vista previa sigue siendo seleccionable, pero ya no expone rutas ni JSON.
 render();
})();
