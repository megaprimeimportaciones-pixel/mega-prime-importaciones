// Campos adicionales del CMS. Los datos comerciales se completan antes de publicar.
Object.assign(window.MPI_CMS_DEFAULTS.whatsapp,{number:'593963796222',visible:true,welcome:'Hola, quisiera información de Mega Prime Importaciones.',primaryId:'ventas-principal',numbers:[{id:'ventas-principal',label:'Ventas principal',number:'+593963796222',enabled:true}]});
Object.assign(window.MPI_CMS_DEFAULTS.footer,{email:'megaprimeimportaciones@gmail.com',phone:'+593 96 379 6222'});
Object.assign(window.MPI_CMS_DEFAULTS.design,{effectsEnabled:true,motionDuration:850});
Object.assign(window.MPI_CMS_DEFAULTS.social,{visible:true,title:'Síguenos en nuestras redes',description:'Conoce nuestras novedades, ideas y materiales para tu próximo proyecto.',note:'',items:['YouTube','Facebook','TikTok','X','Instagram','Threads','LinkedIn','Pinterest','Telegram'].map(name=>({name,url:'',visible:false}))});
Object.assign(window.MPI_CMS_DEFAULTS,{
 contactSection:{visible:true,title:'Hablemos de tu proyecto'},
 videoLibrary:{visible:true,eyebrow:'CONOCE NUESTRO TRABAJO',title:'Videos de cargas, estructuras y materiales',description:'Novedades, llegadas de materiales y proyectos en video. Esta biblioteca es independiente de los estados.'},
 updates:{visible:true,title:'Novedades y estados',showStories:true,storyLabel:'Nuestros estados',storySubtitle:'Fotos, videos y novedades'},
 company:{visible:true,eyebrow:'CONOCE Mega Prime Importaciones',title:'Materiales para dar forma a tu proyecto',body:'Explora nuestras líneas de cubiertas y acabados. Nuestro equipo puede ayudarte a revisar medidas y preparar una cotización.',mission:'Acercar soluciones de cubiertas y acabados a cada proyecto, con información clara para elegir.',vision:'Construir relaciones de confianza mediante asesoría y soluciones para cada espacio.',image:'uploads/media/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa01.png',button:'Explorar productos',url:'#catalogo'},
 indicators:{visible:true,title:'Tu proyecto, con información clara',items:[{label:'Líneas del catálogo',value:8,suffix:'',max:10},{label:'Etapas para cotizar',value:3,suffix:'',max:3},{label:'Formatos de cotización',value:2,suffix:'',max:2}],note:'Indicadores ilustrativos del catálogo. Sustituir por datos comprobados antes de publicar.'},
 supplier:{visible:true,title:'Materiales y respaldo técnico',body:'Consulta las fichas del fabricante, los accesorios compatibles y las condiciones de garantía antes de elegir tu material.',image:'uploads/media/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa06.png',button:'Consultar al equipo'},
 technicalBenefits:{visible:true,title:'Elige con información técnica',items:[{icon:'☀',title:'Confort y protección',body:'Revisa el comportamiento térmico y las recomendaciones del fabricante.'},{icon:'▱',title:'Medidas y rendimiento',body:'Consulta anchos útiles, largos disponibles y traslapes verificados.'},{icon:'⚒',title:'Accesorios compatibles',body:'Prepara la lista de fijaciones, remates y complementos para instalar.'}],dimensions:[{label:'Ancho total de ejemplo',value:1.05,unit:'m'},{label:'Ancho útil de ejemplo',value:0.96,unit:'m'}],note:'Medidas de ejemplo. No utilizar para construcción sin validación técnica.'},
 location:{visible:true,title:'Encuéntranos fácilmente',address:'Ubicación pendiente de confirmar',hours:'Horario por confirmar',latitude:null,longitude:null,photo:'',button:'Cómo llegar',zoom:15},
 chatbot:{visible:true,name:'Prime',greeting:'¡Hola! Soy Prime. Puedo ayudarte con preguntas frecuentes sobre el catálogo.',color:'#e8b94e',image:'',animation:'bounce',fallback:'Puedo derivar tu consulta al equipo. Completa el formulario y autoriza el contacto.',faq:[{question:'¿Cómo puedo cotizar?',answer:'Añade productos a tu cotización y consulta con el equipo para confirmar medidas, precio y disponibilidad.'},{question:'¿Dónde están ubicados?',answer:'La ubicación oficial se mostrará en la sección Encuéntranos cuando el administrador la confirme.'}]}
});
Object.assign(window.MPI_CMS_DEFAULTS.chatbot,{bubbleTitle:'',bubbleText:'¿En qué puedo ayudarte?',bubbleHint:'Haz clic para conversar conmigo.',whatsappLabel:'WhatsApp ↗'});

Object.assign(window.MPI_CMS_DEFAULTS.company,{missionTitle:'Misión',visionTitle:'Visión',purposeTitle:'Misión y visión',showPurposeNav:true});
for(const section of [window.MPI_CMS_DEFAULTS.company,window.MPI_CMS_DEFAULTS.supplier])Object.assign(section,{technicalText:'',technicalUrl:''});
Object.assign(window.MPI_CMS_DEFAULTS.updates,{showStorySubtitle:false,storySubtitle:''});

window.MPI_CMS_DEFAULTS.visibility={search:true,cart:true,digitalCatalog:true,chatbot:true,sections:{}};

window.MPI_CMS_DEFAULTS.catalogFamilies ||= [];
window.MPI_CMS_DEFAULTS.catalogColors ||= {};

// Textos de la tarjeta lateral y video de guía: editables desde Contenido → Videoteca.
Object.assign(window.MPI_CMS_DEFAULTS.videoLibrary,{
 mainVideosLimit:4,
 moreIcon:'▶',moreTitle:'Nuestros videos',moreDescription:'Explora nuestros videos por categoría y subcategoría.',moreButton:'Más videos →',
 guideEnabled:true,guideTitle:'Video de guía: llegada de materiales',guideDescription:'Ejemplo para conocer cómo se muestran los videos dentro de Más videos. Puedes reemplazarlo u ocultarlo desde el editor.',guideUrl:'uploads/videos/guia-videoteca.mp4',guideCategory:'Guía de visualización',guideSubcategory:'Video de ejemplo'
});
