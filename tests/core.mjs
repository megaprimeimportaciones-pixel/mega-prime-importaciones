import {readFileSync,readdirSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import './inquiry.mjs';
import './material-calculations.cjs';
import './quote-inbox.mjs';
import './mobile-ui.mjs';
import './mobile-alerts.mjs';
import './chat-whatsapp.mjs';
import './section-order.mjs';
const base=new URL('../frontend/',import.meta.url),store=new Map();
const sandbox={window:null,document:{documentElement:{dataset:{}},getElementById:()=>null},sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},console,URL,Blob,Response,crypto,location:{href:'https://example.test/',origin:'https://example.test'},fetch:async()=>new Response(JSON.stringify({access_token:'test',refresh_token:'refresh',user:{id:'u1'}}))};sandbox.window=sandbox;
vm.createContext(sandbox);
for(const file of readdirSync(base).filter(f=>f.endsWith('.js')))new vm.Script(readFileSync(new URL(file,base),'utf8'),{filename:file});
for(const f of ['config.js','calc-rules.js','cms_shared.js','integrations-defaults.js','client.js'])vm.runInContext(readFileSync(new URL(f,base),'utf8'),sandbox,{filename:f});
sandbox.MP_CONFIG.url='https://example.test';sandbox.MP_CONFIG.anonKey='public-test';
assert.equal(sandbox.escapeText("<script>alert(1)</script> & " + String.fromCharCode(39,34)), "&lt;script&gt;alert(1)&lt;/script&gt; &amp; &#39;&quot;");
assert.equal(sandbox.escapeText(null), '');
assert.equal(sandbox.escapeText('Mega Prime'), 'Mega Prime');
const routedConfig={whatsapp:{number:'593963796222',primaryId:'main',numbers:[
 {id:'main',number:'+593963796222',enabled:true},
 {id:'quotes',number:'+593987654321',enabled:true},
 {id:'inactive',number:'+593987654322',enabled:false}
],routes:{quoteId:'quotes',salesId:'inactive'}}};
assert.equal(sandbox.MP_getDepartmentPhone(routedConfig,'quote'),'593987654321');
assert.equal(sandbox.MP_getDepartmentPhone(routedConfig,'sales'),'593963796222');
assert.equal(sandbox.MP_getDepartmentPhone(routedConfig,'general'),'593963796222');
assert.equal(sandbox.MP_getDepartmentPhone({whatsapp:{number:'593963796222'}},'quote'),'593963796222');
assert(sandbox.MPI_cleanConfig(sandbox.MPI_CMS_DEFAULTS).location);
assert.equal(sandbox.MPI_cleanConfig(sandbox.MPI_CMS_DEFAULTS).chatbot.name,'Prime');
assert.equal(sandbox.MPI_CMS_DEFAULTS.branding.name,'Mega Prime Importaciones');
const calcRules=sandbox.MPI_CalcRules;
assert.equal(calcRules.evaluate('ceil(area/0.6)',{area:10}),17,'El motor de reglas debe evaluar cantidades comerciales con redondeo seguro.');
assert.throws(()=>calcRules.evaluate('window.alert(1)'),/Carácter no permitido/,'El motor no debe ejecutar código arbitrario.');
assert.throws(()=>calcRules.evaluate('fetch(1)'),/Función no autorizada/,'El motor solo admite funciones matemáticas declaradas.');
assert.throws(()=>calcRules.evaluate('area/0',{area:10}),/divide por cero/,'El motor debe rechazar divisiones inválidas.');
const validMaterialRule={system:'wpc_interior',code:'clips',name:'Clips de instalación',expression:'ceil(area/0.6)',enabled:true,approved:true,sampleArea:10,sampleOriginal:0,sampleExpected:17};
assert.equal(calcRules.validate([validMaterialRule]),true,'Las reglas aprobadas deben validar el resultado esperado.');
assert.throws(()=>calcRules.validate([{...validMaterialRule,approved:false}]),/Aprueba la fórmula/,'No se debe activar una fórmula sin aprobación técnica.');
const materialCalculatorHtml=readFileSync(new URL('calculadora-mpi/Calculadora_Mega_Prime_Unificada.html',base),'utf8');
const embeddedMarker='<script>/* Mega Prime Import V93';const embeddedStart=materialCalculatorHtml.indexOf(embeddedMarker);const embeddedEnd=materialCalculatorHtml.indexOf('</script>',embeddedStart);const embeddedRules=embeddedStart>=0&&embeddedEnd>embeddedStart?materialCalculatorHtml.slice(embeddedStart+8,embeddedEnd).trim().replace('/* Mega Prime Import V93:','/* Mega Prime Importaciones V93:'):null;
assert.ok(embeddedRules,'La calculadora independiente debe incluir su motor de reglas.');
assert.equal(embeddedRules.trim(),readFileSync(new URL('calc-rules.js',base),'utf8').trim(),'La calculadora de la tienda y la independiente deben usar el mismo motor de reglas.');

sandbox.document={getElementById:()=>null};
for(const f of ['contact-settings.js','social-settings.js'])vm.runInContext(readFileSync(new URL(f,base),'utf8'),sandbox);
const phones=JSON.parse(JSON.stringify(sandbox.MPI_CMS_DEFAULTS));
// Las extensiones deben conservar sus campos aunque se limpien antes de cargar sus defaults.
const savedDefaults=sandbox.MPI_CMS_DEFAULTS;delete sandbox.MPI_CMS_DEFAULTS.location;const incoming={...JSON.parse(JSON.stringify(savedDefaults)),location:{visible:true,title:'Ubicación personalizada'}};assert.equal(sandbox.MPI_cleanConfig(incoming).location.title,'Ubicación personalizada');sandbox.MPI_CMS_DEFAULTS.location={visible:true,title:'Ubicación personalizada'};
sandbox.MP_CONTACTS.apply(phones,[{id:'a',label:'Ventas',number:'0963796222',enabled:true},{id:'b',label:'Oficina',number:'+593987654321',enabled:true},{id:'c',label:'Soporte',number:'+593987654322',enabled:true},{id:'d',label:'Bodega',number:'+593987654323',enabled:true}],'b');
assert.equal(phones.whatsapp.numbers.length,4);assert.equal(phones.whatsapp.number,'593987654321');
phones.whatsapp.routes={salesId:'a',quoteId:'b',generalId:'c'};
assert.equal(sandbox.MP_CONTACTS.route(phones,'sales').id,'a');
assert.equal(sandbox.MP_CONTACTS.route(phones,'quote').id,'b');
assert.equal(sandbox.MP_CONTACTS.route(phones,'general').id,'c');
assert.equal(sandbox.MP_CONTACTS.route(phones,'advisory').id,'b');
assert.throws(()=>sandbox.MP_CONTACTS.apply(phones,[{id:'a',number:'+593987654321',enabled:true},{id:'b',number:'+593987654321',enabled:true}],'a'),/repitas/);
assert.throws(()=>sandbox.MP_SOCIAL.url('javascript:alert(1)'),/HTTPS/);
assert.equal(sandbox.MP_SOCIAL.embed('https://www.tiktok.com/@cuenta/video/6718335390845095173').src,'https://www.tiktok.com/player/v1/6718335390845095173?description=1&autoplay=0');
assert.equal(sandbox.MP_SOCIAL.embed('https://tiktok.com.evil.test/@x/video/123456789'),null);
assert.equal(sandbox.MP_SOCIAL.url(''), '');
await sandbox.MP.login('test@example.test','synthetic-password');assert.equal(sandbox.MP.session.user.id,'u1');assert(store.has('mp_session_v1'));
let publicContentCalls=0;
sandbox.fetch=async(path,options)=>{publicContentCalls++;return new Response(JSON.stringify({revision:publicContentCalls,config:{visibility:{}}}))};
const publicContentFirst=await sandbox.MP.publicContent();
const publicContentCached=await sandbox.MP.publicContent();
assert.equal(publicContentCalls,1,'La caché pública debe reutilizar la respuesta dentro del TTL.');
assert.equal(publicContentCached.revision,publicContentFirst.revision,'La respuesta en caché debe conservar la revisión.');
await sandbox.MP.publicContent({force:true});
assert.equal(publicContentCalls,2,'Una actualización forzada debe consultar el contenido publicado.');
await sandbox.MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{},auth:false});
await sandbox.MP.publicContent();
assert.equal(publicContentCalls,4,'Publicar contenido debe invalidar la caché compartida.');
const publicClientSource=readFileSync(new URL('../frontend/client.js',import.meta.url),'utf8');
const storefrontSource=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8');
assert(!storefrontSource.includes('wa.me/593000000000'),'La portada no debe conservar un número de WhatsApp de relleno.');
assert(!/wa\.me\/\d{7,}/.test(storefrontSource),'La portada no debe enviar a otro teléfono mientras llega la publicación.');
assert(storefrontSource.includes("MP_getDepartmentPhone(c,'general')")&&storefrontSource.includes("MP_getDepartmentPhone(c,'quote')"),'El botón general y el carrito respetan sus destinos.');
assert(!sandbox.MPI_CMS_DEFAULTS.whatsapp.number,'Los contactos se obtienen de la publicación.');
phones.whatsapp.routes.quoteId='';
assert.equal(sandbox.MP_CONTACTS.route(phones,'quote').id,'b');
sandbox.MP_CONTACTS.apply(phones,phones.whatsapp.numbers,'a');
assert.equal(sandbox.MP_CONTACTS.route(phones,'quote').id,'a');
assert.equal(sandbox.MP_getDepartmentPhone(phones,'quote'),phones.whatsapp.number);
assert.equal(sandbox.MP_CONTACTS.route(phones,'general').id,'c');
assert.match(publicClientSource,/const PUBLIC_CONTENT_TTL=120000;/,'La caché de publicación debe expirar en dos minutos.');
assert.ok(storefrontSource.includes('setInterval(()=>{if(!document.hidden)refreshPublished()},120000);'),'La tienda debe consultar cambios publicados cada dos minutos mientras está visible.');
await assert.rejects(()=>sandbox.MP.upload({type:'text/html',size:50}),/Admite/);
await assert.rejects(()=>sandbox.MP.upload({type:'video/mp4',name:'video-pesado.mp4',size:60*1024*1024}),/video supera el máximo de 20 MB/);
let upload=false;sandbox.fetch=async(path,options)=>{upload=options.method==='POST'&&path.includes('/storage/v1/object/media/u1/');return new Response('{}')};
await sandbox.MP.upload(Object.assign(new Blob(['test'],{type:'image/png'}),{}));assert(upload);
vm.runInContext(readFileSync(new URL('vendor/xlsx.full.min.js',base),'utf8'),sandbox);
vm.runInContext(readFileSync(new URL('contact-import.js',base),'utf8'),sandbox);
for(const bookType of ['xlsx','xls']){
 const workbook=sandbox.XLSX.utils.book_new();sandbox.XLSX.utils.book_append_sheet(workbook,sandbox.XLSX.utils.aoa_to_sheet([['Contacto'],['+593987654321'],['+593987654321']]),'Prueba');
 const data=sandbox.XLSX.write(workbook,{type:'array',bookType});const numbers=await sandbox.MP_importContacts({name:'prueba.'+bookType,size:data.byteLength,arrayBuffer:async()=>data});assert.equal(numbers.length,1);assert.equal(numbers[0],'+593987654321');
}
await assert.rejects(()=>sandbox.MP_importContacts({size:11*1024*1024}),/10 MB/);
for(const file of ['index.html','catalogo-digital.html']){
 const html=readFileSync(new URL(file,base),'utf8');assert(html.includes('public-bridge.js'));
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].filter(m=>!(/src\s*=|type\s*=/i.test(m[1])));
 for(const [i,s]of scripts.entries())new vm.Script(s[2],{filename:file+' inline '+i});
}
const panel=readFileSync(new URL('panel.html',base),'utf8');for(const f of ['integrations-defaults.js','contact-import.js','campaigns.js'])assert(panel.includes(f));
assert(panel.includes('cms_shared.js?v=20261223-footer-four-restore-1'),'El administrador debe cargar el CMS compartido actualizado.');
assert(panel.includes('content-forms.js?v=20261221-edicion-1'),'El administrador debe cargar el editor de marca actualizado.');
assert(panel.includes('video-management.js?v=20261221-edicion-1'),'El administrador debe cargar el módulo central de administración de videos.');
const cmsShared=readFileSync(new URL('cms_shared.js',base),'utf8');
const typographyFormsSource=readFileSync(new URL('content-forms.js',base),'utf8');
const publicIndex=readFileSync(new URL('index.html',base),'utf8');
const digitalCatalog=readFileSync(new URL('catalogo-digital.html',base),'utf8');
const preliquidation=readFileSync(new URL('preliquidacion-site/index.html',base),'utf8');
const materialsCalc=readFileSync(new URL('calculadora-mpi/Calculadora_Mega_Prime_Unificada.html',base),'utf8');
const configSource=readFileSync(new URL('config.js',base),'utf8');
const materialInlineScripts=[];let scriptCursor=0;
while(true){const scriptOpen=materialsCalc.indexOf('<script',scriptCursor);if(scriptOpen<0)break;const scriptTagEnd=materialsCalc.indexOf('>',scriptOpen);const scriptClose=materialsCalc.indexOf('</script>',scriptTagEnd);if(scriptTagEnd<0||scriptClose<0)break;const attrs=materialsCalc.slice(scriptOpen+7,scriptTagEnd).toLowerCase();if(!attrs.includes('src=')&&!attrs.includes('type='))materialInlineScripts.push(materialsCalc.slice(scriptTagEnd+1,scriptClose));scriptCursor=scriptClose+9;}
for(const [i,script] of materialInlineScripts.entries())new vm.Script(script,{filename:'Calculadora_Mega_Prime_Unificada.html inline '+i});
assert(cmsShared.includes('"typography"'),'El CMS debe conservar la configuración central de tipografía.');
assert(typographyFormsSource.includes("typography:'Tipografía y tamaños de texto'"),'El administrador debe exponer la sección de tipografía.');
assert(typographyFormsSource.includes('applyAdminTypography(draft.typography)'),'La tipografía debe aplicarse también al panel administrativo.');
assert(publicIndex.includes('applyTypographyV1(c)'),'La tienda y su calculadora integrada deben aplicar la tipografía central.');
assert(digitalCatalog.includes('mpiCatalogTypography'),'El catálogo digital debe aplicar la tipografía central.');
assert(digitalCatalog.includes('client.js?v=127'),'El catálogo debe cargar la misma versión actualizada del cliente Supabase que la tienda.');
assert(publicIndex.includes('config.js?v=2026.12.17-integral-2'),'La tienda debe cargar la configuración canónica actualizada.');
assert(digitalCatalog.includes('config.js?v=2026.12.17-integral-2'),'El catálogo debe cargar la configuración canónica actualizada.');
assert(panel.includes('config.js?v=2026.12.17-integral-2')&&panel.includes('client.js?v=127'),'El panel debe cargar la sesión y configuración actuales.');
assert(configSource.includes('megaprimeimportaciones-pixel.github.io'),'Los accesos antiguos de GitHub Pages deben redirigir al dominio canónico.');
assert(configSource.includes("window.location.replace('https://'+canonicalHost+suffix+window.location.search+window.location.hash)"),'La redirección antigua debe conservar ruta, consulta y fragmento.');

assert(readFileSync(new URL('client-calculator.js',base),'utf8').includes('Calculadora_Mega_Prime_Unificada.html?web&v=20261221-variantes-1'),'La calculadora pública debe cargar la versión actual del motor de materiales.');
assert(readFileSync(new URL('admin-calculator.js',base),'utf8').includes('Calculadora_Mega_Prime_Unificada.html?web&admin&v=20261221-variantes-1'),'La administración debe cargar la misma versión del motor de materiales.');
assert(materialsCalc.includes('../config.js?v=2026.12.17-integral-2')||materialsCalc.includes('src="/config.js?v=2026.12.17-integral-2"'),'La calculadora debe cargar la versión actual de configuración de Supabase, con ruta relativa en tienda o absoluta en el subdominio.');
assert(digitalCatalog.includes("const published=await window.MP.publicContent();"),'El catálogo independiente debe leer el contacto comercial publicado en Supabase antes de preparar una cotización.');
assert(digitalCatalog.includes("window.MP_getDepartmentPhone(published?.config,'quote')"),'La cotización independiente debe respetar el número oficial asignado a cotizaciones en el CMS.');
assert(digitalCatalog.includes("popup.location.href='https://wa.me/'+number+'?text='+encodeURIComponent(message)"),'La ficha del catálogo debe abrir WhatsApp con el producto seleccionado.');
assert(!digitalCatalog.includes("else alert('Para cotizar, utiliza el carrito de la tienda principal y configura el WhatsApp oficial.')"),'El catálogo independiente no debe dejar la cotización bloqueada en un aviso.');
assert(digitalCatalog.includes("document.addEventListener('click',async function(event)"),'La cotización del catálogo independiente debe poder consultar el contacto publicado sin bloquear el navegador.');

assert(preliquidation.includes("db.rpc('public_content')")&&preliquidation.includes('applyGlobalTypography()'),'La calculadora Premium debe consumir la tipografía central.');
assert(materialsCalc.includes('mpiGlobalTypographyMaterials'),'La calculadora de materiales debe consumir la tipografía central.');

assert(panel.includes('admin-panel-polish.css?v=9'),'El administrador debe cargar los estilos premium actualizados.');
assert(panel.includes('chat-workspace.js?v=20261221-edicion-1'),'El panel debe cargar la revisión de avisos de WhatsApp.');
assert(panel.includes('tejas-editor.js?v=20261221-edicion-1'));
assert(panel.includes('Respaldo de emergencia') && !panel.includes('id="backup"'));
const publicationPanel=readFileSync(new URL('panel.js',base),'utf8');
assert(publicationPanel.includes('Tienda publicada y actualizada'));
assert(!publicationPanel.includes('Versión publicada: '));
assert(publicationPanel.includes('select=id,created_at&order=id.desc&limit=1'));
assert(panel.includes('panel.js?v=20261221-edicion-1'),'El administrador debe cargar el acceso predeterminado actualizado.');
assert(panel.includes('<option value="owner" selected>Ingreso de administrador</option>'));
const contentForms=readFileSync(new URL('content-forms.js',base),'utf8');
assert(contentForms.includes('Eslogan debajo del nombre comercial (los puntos separadores se muestran en blanco)'));
assert(contentForms.includes('Imagen alternativa del nombre (no se usa en el encabezado principal)'));
assert(panel.includes('catalog-manager.js?v=20261221-edicion-1'));
const catalogManager=readFileSync(new URL('catalog-manager.js',base),'utf8');
assert(catalogManager.includes('Auditoría de fotografías y fichas'));
assert(catalogManager.includes('Modelos con texto DEMO / ficticio'));
assert(catalogManager.includes('Presentaciones por confirmar'));
assert(catalogManager.includes('No modifica, oculta ni elimina productos.'));
assert(catalogManager.includes('Revisar ficha'));
assert(!catalogManager.includes('toolbar.append(mode,filter,groupFilter,search,add,addCategory,addFamily,examples,'));

assert(panel.includes('config.js?v=2026.12.17-integral-2'),'El administrador debe cargar la configuración Turnstile actualizada.');
assert(readFileSync(new URL('catalogo-digital.html',base),'utf8').includes('config.js?v=2026.12.17-integral-2'));
assert(preliquidation.includes('id="calculatorAdminSettings"'),'El subdominio debe publicar la calculadora Premium actual.');
assert(preliquidation.includes('id="printReport"'),'El subdominio debe incluir impresión y descarga PDF.');
assert(!readdirSync(base).includes('preliquidacion-calculadora-v5.html'),'La calculadora antigua no debe permanecer en el repositorio.');
assert(!readdirSync(base).includes('preliquidacion.js'),'El inicializador antiguo no debe permanecer en el repositorio.');
assert(!readdirSync(base).includes('preliquidacion-config.js'),'La configuración antigua no debe permanecer en el repositorio.');
const publicHTML=readFileSync(new URL('index.html',base),'utf8');assert(publicHTML.includes('animated-chatbot.js'));assert(publicHTML.includes('animated-chatbot.css'));
assert(publicHTML.includes('stories.js'));assert(!publicHTML.includes('ENTORNO DE PRUEBAS · DATOS FICTICIOS · NO REALIZAR COMPRAS'));assert.equal(sandbox.MPI_CMS_DEFAULTS.header.topVisible,false);
assert(!publicHTML.includes('id="mpiHeaderWordmark"'),'El wordmark gráfico antiguo no debe duplicar el nombre comercial.');
assert(publicHTML.includes('function renderHeaderBrand(config)'),'El encabezado debe renderizarse desde la configuración CMS.');
assert(readFileSync(new URL('brand-identity.js',base),'utf8').includes("v.name.split(/(\\bPRIME\\b)/)"),'PRIME debe resaltarse desde el nombre editable en el renderizador común.');
assert(readFileSync(new URL('brand-identity.js',base),'utf8').includes("tagline.split(/\\s*[·•]\\s*/)"),'El eslogan compartido debe dividirse en palabras y separadores.');
assert(publicHTML.includes('window.MPI_RENDER_HEADER_BRAND=renderHeaderBrand;renderHeaderBrand(c);'),'La tienda debe aplicar la marca desde la configuración publicada.');
const experienceHTML=publicHTML.slice(publicHTML.indexOf('id="experiencia"'),publicHTML.indexOf('id="resenas"'));
assert.equal(experienceHTML.split('openCart(').length-1,0,'La sección de experiencia no debe repetir el acceso a cotización.');
assert.equal((publicHTML.match(/id="cartModal"/g)||[]).length,1,'La tienda debe conservar una sola ventana central de cotización.');
assert(experienceHTML.includes('02 · Calcula tus materiales')&&experienceHTML.includes('03 · Prepara tu cotización'),'La experiencia debe mostrar los tres pasos sin botones duplicados.');
const distributorHTML=publicHTML.slice(publicHTML.indexOf('id="distribuidores"'),publicHTML.indexOf('id="resenas"'));
assert(!distributorHTML.includes('openCart('),'Distribuidores no debe duplicar el botón Cotizar del encabezado.');
const footerContact=publicHTML.slice(publicHTML.indexOf('Asesoría y cotizaciones'),publicHTML.indexOf('CALIDAD Y SOPORTE'));
assert(!footerContact.includes('openCart('),'El pie de página no debe repetir la ventana de cotización.');
const featureRenderer=publicHTML.slice(publicHTML.indexOf('function applyFeatures(c)'),publicHTML.indexOf('function applyBenefits(c)'));
assert(featureRenderer.includes('(s.cards||[]).forEach(item=>'),'El CMS debe renderizar los tres pasos de experiencia.');
assert(!featureRenderer.includes(".filter(item=>!['calculator','calculadora'].includes(item.action))"),'La tarjeta de calculadora no debe excluirse del bloque de experiencia.');
const videoLibrary=readFileSync(new URL('video-library.js',base),'utf8');
assert(videoLibrary.includes("MP.publicTable('videos'"),'La videoteca pública debe consultar videos con acceso anónimo y no depender de una sesión administrativa.');
const integrationDefaults=readFileSync(new URL('integrations-defaults.js',base),'utf8');
assert(videoLibrary.includes('Math.min(4,Math.round(Number(settings().mainVideosLimit)||4))'),'La videoteca debe permitir hasta cuatro videos principales.');
assert(videoLibrary.includes('const library=[...publishedLibrary,...guideItems]'),'El video de guía debe mostrarse en Más videos aunque ya existan videos permanentes publicados.');
assert(videoLibrary.includes('grid-template-columns:repeat(4,minmax(0,1fr))'),'Los cuatro videos principales deben mostrarse en una fila de escritorio.');
assert(videoLibrary.includes('grid-template-columns:repeat(2,minmax(0,1fr))'),'La videoteca debe adaptarse a dos columnas en tabletas.');
assert(videoLibrary.includes("mp-video-deferred"),'Los videos principales deben mostrar un control liviano antes de descargarse.');
assert(videoLibrary.includes("player.preload='none'"),'Los videos de la videoteca no deben precargarse antes de la interacción.');
assert(videoLibrary.includes("launch.addEventListener('click'"),'El video debe solicitarse únicamente después de pulsar reproducir.');
assert(videoLibrary.includes('setInterval(refresh,900000)'),'La videoteca debe reducir sus consultas periódicas y no consultar cada 45 segundos.');
assert(videoLibrary.includes('if(document.hidden||!host||refreshing)return'),'La videoteca debe pausar consultas cuando la pestaña no está visible.');
const stories=readFileSync(new URL('stories.js',base),'utf8');
assert(stories.includes("if (src && post.kind !== 'video')"),'Las tarjetas de estados no deben descargar vistas previas de videos.');
assert(stories.includes("media.preload = 'none'"),'El reproductor de estados no debe precargar el archivo antes de abrirse.');
assert(!stories.includes("media.preload = 'metadata'"),'Las miniaturas de estados no deben solicitar metadatos de los MP4.');
const mediaGallery=readFileSync(new URL('media-gallery.js',base),'utf8');
assert(mediaGallery.includes('galería administrativa usa portadas estáticas'),'La galería del administrador debe evitar precargar MP4.');
assert(!mediaGallery.includes("make(poster||!video?'img':'video')"),'La galería administrativa no debe crear reproductores para miniaturas.');
// Una página pública o un proceso en segundo plano no debe explorar logs
// de Supabase. El volumen consultado se contabiliza aparte del almacenamiento.
for (const folder of ['frontend','backend']){
 const source=new URL('../'+folder+'/',import.meta.url);
 for (const name of readdirSync(source,{recursive:true})){
  if(!/\.(?:html|js|ts|mjs)$/.test(name)||name.startsWith('vendor/'))continue;
  const code=readFileSync(new URL(name,source),'utf8');
  assert.doesNotMatch(code,/analytics\/endpoints\/logs|api\.supabase\.com\/v1\/projects\/[^\s"']+\/analytics|\bquery_logs\b|api\.logflare\.app/i, 'Revisar acceso a registros de diagnóstico en '+name);
 }
}
const uploadClient=readFileSync(new URL('client.js',base),'utf8');
assert(uploadClient.includes("0.84,0.77")&&uploadClient.includes('blob.size<best.size'),'No subir una imagen más pesada que la original.');
assert(uploadClient.includes("createImageBitmap(file)"),'La carga de imágenes debe optimizar los archivos grandes antes de enviarlos.');
assert(uploadClient.includes("canvas.toBlob(resolve,'image/webp',quality)"),'Las imágenes grandes deben convertirse a WebP antes de almacenarse.');
assert(uploadClient.includes('async function inspectVideoUpload(file)'),'La subida central debe inspeccionar los videos antes de almacenarlos.');
assert(uploadClient.includes("video/mp4':['.mp4']")&&uploadClient.includes("video/webm':['.webm']"),'La extensión debe coincidir con el MIME del video.');
assert(uploadClient.includes('file.size>20*1024*1024'),'Los videos deben respetar el límite absoluto de 20 MB.');
assert(uploadClient.includes('video.videoWidth')&&uploadClient.includes('video.videoHeight'),'La subida debe revisar la resolución del video.');
assert(readFileSync(new URL('video-library.js',base),'utf8').includes('MP.inspectVideoUpload(file)'),'La videoteca debe mostrar el diagnóstico de calidad antes de subir.');



assert(integrationDefaults.includes('mainVideosLimit:4'),'El valor inicial de la videoteca debe permitir cuatro videos principales.');
assert(contentForms.includes("mainVideosLimit:'Cantidad de videos principales en portada (1 a 4)'"),'La cantidad de videos debe poder administrarse desde el CMS.');

const adminCSS=readFileSync(new URL('admin-panel-polish.css',base),'utf8');
const adminHTML=readFileSync(new URL('panel.html',base),'utf8');
assert(adminCSS.includes('#workspace:not([hidden]){'),'El panel debe tener una distribución de trabajo independiente.');
assert(adminCSS.includes('grid-template-columns:minmax(225px,265px) minmax(0,1fr)'),'El panel debe organizar navegación lateral y área de trabajo.');
assert(adminCSS.includes('grid-template-columns:minmax(0,1fr)!important'),'La vista previa del sitio debe aprovechar todo el ancho disponible.');
assert(adminCSS.includes('@media(max-width:720px)'),'El panel debe reorganizarse en pantallas móviles.');
assert(/admin-panel-polish\.css\?v=\d+/.test(adminHTML),'El panel debe cargar una versión cacheada explícita de los estilos administrativos.');
const loginControls=readFileSync(new URL('login-controls.js',base),'utf8');
assert(!loginControls.includes('◉ Mostrar'),'El login no debe duplicar el icono nativo de mostrar contraseña con un segundo botón.');
assert(loginControls.includes('mp-password-control'),'El campo de contraseña debe conservar su contenedor adaptable.');
const publicHome=readFileSync(new URL('public-home-layout.js',base),'utf8');
assert(publicHome.includes("window.matchMedia('(max-width: 760px)').matches"),'En móvil, la navegación debe compactar los enlaces principales y evitar que Catálogo Digital se superponga con Más opciones.');
assert(publicHome.includes("/^(INICIO|CUBIERTAS|CALCULADORA)$/i.test(name)"),'En móvil, los accesos secundarios deben permanecer disponibles dentro de Más opciones.');
assert(publicHome.includes('if(menu){for(const a of [...menu.querySelectorAll(\'a\')])if(isPrimary(a.textContent))nav.insertBefore(a,button||null)}'),'La navegación debe restaurar los enlaces principales al volver a escritorio.');
assert(publicHome.includes('mpi-nav-more-button'),'La navegación debe agrupar los enlaces secundarios en Más opciones.');
assert(publicHome.includes('MÁS OPCIONES'),'El menú desplegable debe tener una etiqueta clara.');
assert(publicHome.includes('CATÁLOGO DIGITAL'),'El catálogo digital debe permanecer en el menú principal.');
assert(publicHome.includes('MutationObserver(organize)'),'El menú debe reconstruirse cuando el CMS actualice los enlaces.');
assert(publicHome.includes("menu?.querySelector('a')"),'El menú desplegable debe conservar los enlaces secundarios después de reorganizar la barra.');
const visibilityControls=readFileSync(new URL('visibility-controls.js',base),'utf8');
assert(panel.includes('visibility-controls.js?v=20261221-edicion-1'),'El panel debe cargar la cuadrícula nueva de visibilidad.');
assert(visibilityControls.includes('.nav .wrap a,#mpiNavMoreMenu a'),'Los enlaces secundarios deben respetar la visibilidad configurada desde el administrador.');
assert(visibilityControls.includes('mp-visibility-grid'),'La visibilidad debe agruparse en una cuadrícula compacta.');
assert(visibilityControls.includes('grid.append(l)'),'Cada opción debe insertarse como tarjeta dentro de la cuadrícula.');
assert(visibilityControls.includes('mp-visibility-label'),'El texto de cada control debe ocupar su propia columna.');
const materials=readFileSync(new URL('calculadora-mpi/Calculadora_Mega_Prime_Unificada.html',base),'utf8');
assert(materials.includes('data-tipo="cielo_pvc"'),'Debe conservarse el selector de sistemas de materiales de la tienda.');
assert(materials.includes('mpi_materiales_config'),'La calculadora de materiales debe conservar su configuración propia en Supabase.');
assert(materials.includes('id="mpiPublish"'),'La calculadora de materiales debe conservar su panel de configuración.');


assert(!publicHome.includes("make('div',undefined,'mp-public-calc-card')"),'No debe generarse el banner superior de calculadora duplicado.');
assert(publicHome.includes("document.getElementById('calculadora')?.remove()"),'El banner anterior de calculadora debe retirarse del DOM.');
assert(publicHTML.includes("else if(action==='calculator')openCalculator()"),'El paso 02 debe conservar el acceso funcional a la calculadora.');
assert(publicHome.includes('window.MPI_RENDER_HEADER_BRAND(config())'),'El módulo de portada debe reutilizar el mismo renderizador.');
assert(!publicHome.includes("tagline.textContent='CALIDAD · CONFIANZA · DURABILIDAD'"),'El módulo de portada no debe sobrescribir el eslogan con un valor fijo.');
assert(publicHome.includes('#experiencia #contacto,#mp-integrations #contacto{display:none!important}'),'El contacto con QR no debe duplicar el botón global de WhatsApp.');
assert(publicHome.includes('#experiencia .feature-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important'),'La experiencia debe mostrar tres columnas en escritorio.');
assert(publicHome.includes("locationMapStyle.id='mpi-location-map-space-v1'"),'El mapa de ubicación debe tener un ajuste visual independiente.');
assert(publicHome.includes('height:82px!important;min-height:82px!important;max-height:82px!important'),'El mapa debe conservar su altura compacta.');
assert(publicHome.includes('grid-template-columns:minmax(0,1.18fr) minmax(0,.82fr)!important'),'La columna del mapa debe ampliarse sin aumentar la altura del pie.');
assert(publicHome.includes('footer.corp-footer .mpi-location-left{grid-column:1!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:5px!important;min-width:0!important}'),'El mapa y la dirección deben quedar debajo del título UBICACIÓN.');
assert(publicHome.includes('footer.corp-footer .mpi-location-right{grid-column:2!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:8px!important;min-width:0!important}'),'Llegada y horarios deben permanecer en la segunda columna.');

assert(publicHome.includes('@media(max-width:820px){#experiencia .feature-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}'),'La experiencia debe adaptarse a tabletas.');

assert(!publicHome.includes('MP_QR.canvasFor'),'La portada no debe generar un QR repetido para el mismo WhatsApp.');
assert(!publicHome.includes('openCart('),'La tarjeta de calculadora no debe volver a abrir una segunda cotización.');
const publicIntegrations=readFileSync(new URL('public-integrations.js',base),'utf8');
assert(!publicIntegrations.includes('const contactList=window.MP_CONTACTS'),'La integración pública no debe crear otra tarjeta de teléfonos/QR.');
assert(!publicIntegrations.includes("data-mpWhatsappPurpose='advisory'"),'No debe duplicarse el acceso comercial general a WhatsApp.');

const sharedCMS=readFileSync(new URL('cms_shared.js',base),'utf8');
assert(sharedCMS.includes('"tagline":"CALIDAD · CONFIANZA · DURABILIDAD"'),'El valor predeterminado del CMS debe conservar el eslogan corporativo.');

for(const product of sandbox.MPI_CMS_DEFAULTS.products){
 if(product.image.startsWith('uploads/media/')) assert(readFileSync(new URL(product.image,base)).length>1000);
 else assert(/^https:\/\/cwjzokilpccpaziaoktv\.supabase\.co\/storage\/v1\/object\/public\/media\//.test(product.image),'La imagen remota debe pertenecer al bucket público de medios de Mega Prime.');
}
assert(!sandbox.MPI_CMS_DEFAULTS.products.some(product=>Number(product.id)===310),'El producto de vehículo no debe estar en el catálogo predeterminado.');
assert(sandbox.MPI_CMS_DEFAULTS.demoMode===false,'El catálogo predeterminado debe usar presentación comercial.');
assert(!/demo|fictici|demostraci[oó]n|prueba/i.test(JSON.stringify(sandbox.MPI_CMS_DEFAULTS.quotePrint)),'La cotización no debe incluir textos de demostración.');
const botCSS=readFileSync(new URL('animated-chatbot.css',base),'utf8');assert(botCSS.includes('prefers-reduced-motion'));assert(botCSS.includes('@keyframes mp-robot-wave'));
for(const name of ['manage-users','inquiry','recovery','media-retention-cleanup']){const ts=readFileSync(new URL('../backend/supabase/functions/'+name+'/index.ts',base),'utf8');new vm.Script(stripTypeScriptTypes(ts).replace(/^import .*;\s*$/gm,''),{filename:name+'.ts'});}
const manageUsersSource=readFileSync(new URL('../backend/supabase/functions/manage-users/index.ts',import.meta.url),'utf8');
const recoverySource=readFileSync(new URL('../backend/supabase/functions/recovery/index.ts',import.meta.url),'utf8');
const mediaRetentionSource=readFileSync(new URL('../backend/supabase/functions/media-retention-cleanup/index.ts',import.meta.url),'utf8');
assert(manageUsersSource.includes("'https://megaprimeimportaciones.com'" )&&manageUsersSource.includes("'https://www.megaprimeimportaciones.com'"),'La administración de usuarios debe restringir CORS a dominios oficiales.');
assert(recoverySource.includes("'https://megaprimeimportaciones.com'")&&recoverySource.includes("'https://www.megaprimeimportaciones.com'"),'La recuperación debe restringir CORS a dominios oficiales.');
assert(mediaRetentionSource.includes("verify_storage_retention_secret")&&mediaRetentionSource.includes("find_referenced_storage_objects")&&mediaRetentionSource.includes('30 * 24 * 60 * 60 * 1000'),'La limpieza de medios debe validar secreto, referencias y antigüedad de 30 días.');
const publicClient=readFileSync(new URL('client.js',base),'utf8');
assert(publicClient.includes('publicTable(name,query='),'The public REST client must expose a publicTable helper.');
assert(publicClient.includes('{auth:false}'),'Public data requests must not reuse stale authenticated sessions.');
const tariffAdmin=readFileSync(new URL('admin-trade-agreements.js',base),'utf8');
assert(tariffAdmin.includes('const tariffCodeRaw=value=>'),'La importación TLC debe normalizar códigos arancelarios sin convertir notación científica en dígitos falsos.');
assert(tariffAdmin.includes("Number(x.total_rows)===8260&&Number(x.valid_rows)===8260&&Number(x.invalid_rows)===0&&Boolean(x.source_storage_path)"),'El administrador debe identificar una versión íntegra con archivo fuente adjunto aunque exista una versión posterior defectuosa.');
assert(tariffAdmin.includes("if(latest&&latest.status==='draft'&&(!readyDraft||latest.id===readyDraft.id))"),'El administrador no debe presentar como borrador vigente una carga posterior defectuosa si ya existe una versión íntegra lista para aprobación.');
assert(tariffAdmin.includes("/rest/v1/rpc/publish_trade_agreement_version"),'El propietario debe poder confirmar y publicar desde el administrador la versión íntegra existente sin volver a cargar el Excel.');
assert(tariffAdmin.includes('Confirma que revisaste el archivo oficial TARIFF-ECUADOR-SPANISH.xlsx'),'La publicación debe requerir confirmación expresa del propietario sobre la fuente oficial.');
assert(tariffAdmin.includes('#tradeAgreementsTab .ta-card h2{color:#24384a!important;opacity:1!important}')||tariffAdmin.includes('#tradeAgreementsTab .ta-card h2{color:#24384a!important;opacity:1!important}'),'El administrador TLC debe mantener contraste legible en títulos, etiquetas y textos.');
assert(tariffAdmin.includes('background:#fff!important;color:#172b3b!important'),'Los campos del formulario TLC deben tener fondo y texto de alto contraste.');
assert(tariffAdmin.includes('outline:3px solid #e7b84f!important'),'Los campos TLC deben mostrar foco visible al navegar o editar.');
assert(tariffAdmin.includes('codigo_sa_2021'),'El importador reconoce el encabezado Código SA 2021.');
assert(tariffAdmin.includes('officialEcuadorWorkbook=headerKeys.includes(\'codigo_sa_2021\')'),'El importador debe reconocer el archivo oficial TARIFF-ECUADOR-SPANISH por sus encabezados originales.');
assert(tariffAdmin.includes("rows=rows.filter(row=>/^\\d{10}$/.test(officialTariffCodeRaw(get(row,'codigo_sa_2021'))))"),'El importador debe omitir filas de agrupación y normalizar códigos oficiales numéricos de nueve dígitos a diez con cero inicial.');
assert(tariffAdmin.includes("digits.length===9?digits.padStart(10,'0'):digits.length===10?digits:''"),'Los códigos SA2021 que Excel guarda como número deben recuperar el cero inicial sin inventar dígitos en capítulos de agrupación.');
assert(tariffAdmin.includes("const code=officialEcuadorWorkbook?officialTariffCodeRaw(get(row,'codigo_sa_2021'))"),'Las subpartidas importadas deben usar el mismo normalizador oficial que el filtro de filas.');
assert(tariffAdmin.includes("headerKeys.some(h=>h==='categoria'||h.startsWith('categoria_'))"),'El importador debe reconocer el encabezado oficial Categoría de desgravación.');
assert(tariffAdmin.includes('yearColumns.length!==20'),'El importador debe reconocer los encabezados oficiales Año 1 (%) a Año 20 (%).');
assert(tariffAdmin.includes('Reprocesar archivo oficial ya cargado'),'El administrador debe poder reprocesar el archivo oficial privado sin pedir otra copia al propietario.');
assert(tariffAdmin.includes('rows.length!==8260'),'El importador debe comprobar las 8.260 subpartidas finales del archivo oficial antes de guardar.');
assert(tariffAdmin.includes('officialEcuadorWorkbook}'),'El importador debe informar cuando reconoce el Excel oficial original.');
assert(tariffAdmin.includes('Archivo oficial TARIFF-ECUADOR-SPANISH reconocido directamente'),'El resultado debe identificar que el archivo original fue reconocido sin conversión a otra plantilla.');
assert(tariffAdmin.includes('yearColumns.length!==20'),'El importador debe comprobar que el cronograma original tenga sus 20 años.');
assert(tariffAdmin.includes("raw:true,cellDates:false,range:headerIndex"),'El importador debe leer las tasas desde los valores numéricos reales de Excel y no desde valores redondeados por formato de celda.');
assert(tariffAdmin.includes('exactNumericHeaders=new Set([...yearColumns,...headers.filter(h=>exactNumericAliases.includes(normalize(h)))])'),'El importador debe conservar la precisión decimal real de las veinte tasas anuales y del arancel base.');
assert(tariffAdmin.includes('displayRows.map((row,index)=>{const raw=rawRows[index]||{}'),'El importador debe conservar los códigos y textos tal como se muestran, pero usar la precisión original de las tasas.');
assert(tariffAdmin.includes('parsed.valid.length!==8260'),'El administrador debe validar 8.260 registros válidos antes de adjuntar la fuente a un borrador.');
assert(!tariffAdmin.includes("if(!description)issues.push('Falta descripción.')"),'Las subpartidas oficiales con descripción vacía no deben rechazarse si conservan código, arancel y cronograma.');
assert(tariffAdmin.includes('Reprocesar archivo oficial ya cargado'),'El propietario debe poder reprocesar el archivo original ya guardado en Supabase sin volver a cargarlo desde su computadora.');
assert(tariffAdmin.includes("$('taUploadForm').requestSubmit()"),'El reproceso del archivo guardado debe pasar por la misma validación y comparación que una carga normal.');
assert(tariffAdmin.includes('background:#fff!important;border:1px solid #cbd6e0'),'Las tarjetas de estado TLC deben mantener fondo y contraste legibles incluso dentro del panel oscuro.');
assert(tariffAdmin.includes('sha.toLowerCase()!==String(latest.source_sha256).toLowerCase()'),'El administrador solo adjunta un archivo fuente cuya huella coincida con el borrador existente.');
assert(tariffAdmin.includes("/storage/v1/object/trade-agreements/'+path"),'El archivo fuente TLC se conserva en el bucket privado de acuerdos comerciales.');
assert(tariffAdmin.includes('No se creó otra versión ni se publicó el TLC.'),'Adjuntar el archivo fuente no debe crear una versión duplicada ni publicar automáticamente el TLC.');
assert(tariffAdmin.includes('ano|year|etapa|stage|tasa|annual'),'El importador reconoce encabezados Año 1 a Año 20 con signos y saltos de línea.');
assert(tariffAdmin.includes('annualRaw=annualRaw.map(value=>'),'El importador conserva tasas mixtas y normaliza valores numéricos pequeños.');
assert(tariffAdmin.includes("if(raw.startsWith('-'))return ''"),'La importación TLC debe rechazar códigos negativos, no convertirlos en partidas positivas.');
assert(tariffAdmin.includes("ws.A2.t='s';ws.A2.v='0101210000';ws.A2.z='@'"),'La plantilla TLC debe guardar la subpartida de ejemplo como texto y conservar ceros iniciales.');
const storiesClient=readFileSync(new URL('stories.js',base),'utf8');
assert(storiesClient.includes('MP.publicTable('),'Public stories must fetch posts with the anonymous client context.');
assert(!readdirSync(base).includes('preliquidacion.js'),'El inicializador de la calculadora anterior debe estar retirado.');
const archivedPreliquidationFunction=readFileSync(new URL('../archive/legacy-preliquidacion/preliquidacion-access-index.ts',base),'utf8');
assert(archivedPreliquidationFunction.includes('legacy_calculator_retired'),'El respaldo del endpoint heredado debe documentar su retirada.');
assert(archivedPreliquidationFunction.includes('status: 410'),'El respaldo del endpoint heredado debe conservar la respuesta HTTP 410.');
assert(!existsSync(new URL('../backend/supabase/functions/preliquidacion-access/index.ts',base)),'El código de la función heredada no debe permanecer en el árbol activo.');
const storefrontHTML=readFileSync(new URL('index.html',base),'utf8');
assert(!storefrontHTML.includes('data:image/'),'Las imágenes repetidas de la portada deben servirse como archivos estáticos reutilizables.');
for(const asset of ['assets/mpi-emblem.webp','assets/mpi-wordmark.webp','assets/roof-accessories-reference.png'])assert(readFileSync(new URL(asset,base)).length>1000,'Debe existir el recurso optimizado '+asset);
const publicHomeHtml=readFileSync(new URL('index.html',base),'utf8');
assert(!publicHomeHtml.includes('fotografías y precios son ilustrativos'),'La portada no debe mostrar avisos de contenido demostrativo.');
const catalogHTML=readFileSync(new URL('catalogo-digital.html',base),'utf8');
assert(!catalogHTML.includes('fotografías son referenciales'),'El catálogo no debe mostrar avisos de contenido demostrativo.');
assert(catalogHTML.includes('https://megaprimeimportaciones.com/catalogo-digital.html'),'El catálogo debe declarar su URL canónica.');
assert(catalogHTML.includes('name="description"'),'El catálogo debe incluir descripción SEO.');
assert(catalogHTML.includes('name="robots" content="index,follow"'),'El catálogo debe ser indexable.');

const seoLandingFiles=[
 'tejas-y-cubiertas-ecuador.html',
 'policarbonato-ecuador.html',
 'cielo-raso-pvc-ecuador.html',
 'paneles-wpc-ecuador.html',
 'pisos-spc-y-acabados.html',
 'herramientas-y-maquinarias-ecuador.html'
];
for(const file of seoLandingFiles){
 const html=readFileSync(new URL(file,base),'utf8');
 assert(html.includes('<title>')&&html.includes('</title>'),'Cada landing SEO debe tener un título propio: '+file);
 assert(html.includes('<meta name="description" content="')&&html.includes('Mega Prime'),'Cada landing SEO debe tener una descripción: '+file);
 assert(html.includes('<link rel="canonical" href="https://megaprimeimportaciones.com/'),'Cada landing SEO debe declarar su URL canónica: '+file);
 assert(html.includes('name="robots" content="index,follow,max-image-preview:large"'),'Las landing comerciales deben permitir indexación: '+file);
 assert(html.includes('application/ld+json'),'Cada landing debe incluir datos estructurados: '+file);
 assert(html.includes('/catalogo-digital.html'),'Cada landing debe enlazar al catálogo: '+file);
 assert(!/wa\.me\/\d{7,}/.test(html),'No dejar un número fijo de cotizaciones en '+file);
 assert.equal(html.match(/data-mp-quote /g)?.length,2,'Se necesitan los dos enlaces de cotización en '+file);
 assert(html.includes(file.startsWith('tejas-')?'tejas-page.js?':'landing-contacts.js?'),'Falta conectar las cotizaciones al administrador en '+file);
}
assert(publicHomeHtml.includes('Tejas PVC, cubiertas y acabados en Ecuador'),'La portada debe orientar el título hacia las líneas comerciales principales.');
assert(publicHomeHtml.includes('function makeMoreOptionsItem')&&publicHomeHtml.includes('/tejas-y-cubiertas-ecuador.html')&&publicHomeHtml.includes('/policarbonato-ecuador.html')&&publicHomeHtml.includes('/cielo-raso-pvc-ecuador.html')&&publicHomeHtml.includes('/paneles-wpc-ecuador.html')&&publicHomeHtml.includes('/pisos-spc-y-acabados.html')&&publicHomeHtml.includes('/herramientas-y-maquinarias-ecuador.html'),'El elemento MÁS OPCIONES existente debe contener los enlaces a todas las páginas de categorías.');
 assert(publicHomeHtml.includes('function normalizeNavLabel')&&publicHomeHtml.includes('function isMoreOptionsItem')&&publicHomeHtml.includes('if(isMoreOptionsItem(n))'),'Los rótulos MAS/MÁS OPCIONES deben normalizarse para eliminar duplicados del menú administrado.');
 assert(publicHomeHtml.includes("label.startsWith('mas opciones')")&&publicHomeHtml.includes('function removeDuplicateMore')===false&&publicHomeHtml.includes('const removeDuplicateMore=()=>')&&publicHomeHtml.includes('new MutationObserver(removeDuplicateMore)'),'La tienda debe retirar también los enlaces MÁS/MÁS OPCIONES que el CMS inserte después del primer renderizado.');
  assert(publicHomeHtml.includes('let moreInserted=false')&&publicHomeHtml.includes('if(isMoreOptionsItem(n)){if(!moreInserted){nav.append(makeMoreOptionsItem());moreInserted=true}return}')&&!publicHomeHtml.includes('function buildMoreOptions'),'La navegación debe transformar el elemento MÁS OPCIONES administrado y evitar crear un segundo menú.');
 assert(!publicHomeHtml.includes('class="mpi-seo-directory"'),'La portada no debe repetir un bloque SEO visual al pie.');
assert(publicHomeHtml.includes('application/ld+json')&&publicHomeHtml.includes('"Organization"'),'La portada debe declarar la organización con datos estructurados.');
assert(!catalogHTML.includes('class="mpi-seo-directory"'),'El catálogo no debe mostrar el bloque SEO visual pesado al pie.');
 assert(publicHomeHtml.includes('Catálogo digital')&&publicHomeHtml.includes("n.action!=='cart'")&&publicHomeHtml.includes("item.action==='digital-catalog'"),'El Catálogo Digital debe conservar su enlace original en la navegación principal.');
 assert(!publicHomeHtml.slice(publicHomeHtml.indexOf('function makeMoreOptionsItem()'),publicHomeHtml.indexOf('function normalizeNavLabel')).includes('Catálogo digital'),'El menú MÁS debe contener solo las categorías SEO, no el Catálogo Digital.');
 assert(publicHomeHtml.includes('document.body.append(panel)')&&publicHomeHtml.includes('function positionMorePanel(panel,button)'),'El desplegable MÁS debe salir del contenedor desplazable para mostrarse completo sobre el contenido.');
 assert(publicHomeHtml.includes("e.target.closest('.mpi-more-panel')")&&publicHomeHtml.includes('::-webkit-scrollbar{display:none!important}'),'El desplegable debe permanecer abierto al interactuar y ocultar la barra horizontal de desplazamiento.');
const familyBrowserJs=readFileSync(new URL('product-family-browser.js',base),'utf8');
// El directorio compartido busca campos visibles y conserva las presentaciones del mismo espesor.
{
 const catalog={window:{},document:{getElementById:()=>null}};
 vm.runInNewContext(familyBrowserJs,catalog);
 const fixture={categories:[{name:'Oculta',visible:false}],products:[
  {id:1,category:'Cubiertas',subcategory:'teja',name:'Teja española',colors:['Café'],presets:[{label:'ASA',image:'foto.webp',thickness:'2.5',length:'7.23, 6.00, 2.41'}]},
  {id:2,category:'Cubiertas',subcategory:'poli',name:'Policarbonato',presets:[{model:'A',thickness:'8',length:'6'},{model:'B',thickness:'4',length:'11'}]},
  {id:3,category:'Maquinarias',subcategory:'corte',name:'Cortadoras'},
  {id:4,category:'Oculta',subcategory:'prueba',name:'Oculto'},
  {id:5,category:'Otros',subcategory:'otro',name:'Inédito',published:false}
 ]};
 const find=(q,category=null)=>catalog.window.MP_PUBLIC_FAMILIES(fixture,category,q);
 assert.equal(find('').length,3);
 for(const q of ['tejas españolas','TEJA espanola','cafe','tejas de 2,5mm','teja 2.50 mm','2.41 m','asa']){
  assert.equal(find(q)[0]?.key,'teja',q);
 }
 assert.equal(find('cubiertas').length,2);
 assert.equal(find('maquinaria')[0]?.key,'corte');
 assert.equal(find('cortadoras','Cubiertas').length,0);
 for(const q of ['webp','inédito','oculto','teja 2 mm','policarbonato 6mm','policarbonato 4mm 6m']){
  assert.equal(find(q).length,0,q);
 }
 assert.equal(find('policarbonato 8 mm 6m').length,1);
 fixture.products.push({id:6,category:'Cubiertas',subcategory:'poli',name:'Policarbonato café',presets:[{model:'A',thickness:'8',length:'12'}]});
 for(let i=0;i<2;i++){
  const row=catalog.window.MP_FAMILY_MODELS(fixture,2)[0];
  assert.equal(row.product.presets.length,3);
  assert.ok(row.product.colors.includes('Café'));
 }
 console.log('PASS búsqueda pública por nombres, medidas, categorías y colores, y variantes sin duplicados.');
}
assert.ok(familyBrowserJs.includes('Ver producto, modelos y fotos')&&!familyBrowserJs.includes('Ver ficha y fotografías'),'La tarjeta de cada presentación no debe sugerir que vuelve a cargar o duplica la ficha PDF.');
assert.ok(familyBrowserJs.includes('Cada producto puede incluir varios modelos, medidas y colores'),'La navegación de la familia debe explicar dónde se consulta la ficha técnica compartida.');
assert.ok(familyBrowserJs.includes('const siblings=(c.products||[]).filter')&&familyBrowserJs.includes('return [{product:primary,model:merged.presets?.[0]||{},index:0'),'La vista pública debe consolidar los registros de la misma familia en una sola ficha con modelos y colores.');
assert.ok(publicHomeHtml.includes('const candidates=[...modelColorPhotos,...productColorPhotos,...modelPhotos,...productPhotos,p.img]')&&publicHomeHtml.includes('usa las miniaturas para cambiar de fotografía'),'La galería debe combinar fotos del modelo, color y producto y explicar el uso de miniaturas.');
const catalogManagerJs=readFileSync(new URL('catalog-manager.js',base),'utf8');
const clientJs=readFileSync(new URL('client.js',base),'utf8');
assert.ok(publicHomeHtml.includes("const catalogSpecOrder=['format','thickness','width','usefulWidth','length']")&&publicHomeHtml.includes('Medidas y presentaciones disponibles para cotizar'),'El comprador debe poder elegir todas las medidas que el administrador haya registrado, incluido ancho útil y longitud.');
assert.ok(catalogManagerJs.includes('Longitud disponible para cotizar (m)')&&catalogManagerJs.includes('si hay varias longitudes compatibles, aparecerán como selector'),'El administrador debe distinguir claramente las longitudes que el cliente podrá seleccionar al cotizar.');
assert.ok(clientJs.includes("canvas.toBlob(resolve,'image/webp',quality)")&&clientJs.includes('maxSide=1920'),'Las imágenes deben redimensionarse y convertirse automáticamente a WebP antes de subirlas.');
assert.ok(clientJs.includes("'x-upsert':'true'")&&clientJs.includes('removeTechnicalDocument(objectPath)'),'Las fichas PDF deben reemplazarse en la misma ruta y admitir limpieza segura.');
assert.ok(clientJs.includes('removeMediaObject(objectPath)')&&catalogManagerJs.includes('function collectMediaPaths(config)')&&catalogManagerJs.includes('MP.removeMediaObject(path)'),'Los archivos multimedia reemplazados sin referencias deben limpiarse tras publicar correctamente.');
assert.ok(clientJs.includes('async function inspectVideoUpload')&&clientJs.includes('El video supera el máximo de 20 MB'),'Los videos deben validarse por formato y tamaño, sin fingir una transcodificación que no está implementada.');
assert.ok(catalogManagerJs.includes('Ficha técnica compartida del grupo')&&catalogManagerJs.includes('families(draft).find(f=>f.category===selected.category&&f.key===selected.subcategory)'),'El administrador debe permitir una ficha técnica compartida por grupo de productos.');
assert.ok(catalogManagerJs.includes('function consolidationPanel(host)')&&catalogManagerJs.includes('function mergeProductRecord(target,source)')&&catalogManagerJs.includes('source.mergedInto=target.id'),'El administrador debe permitir unificar registros del mismo producto sin borrar el registro original.');
assert.ok(catalogManagerJs.includes('v.technicalSheet=await MP.uploadTechnicalDocument(chosen')&&catalogManagerJs.includes("'products/'+selected.id+'-model-'+v.documentKey"),'Cada modelo debe admitir su propio PDF cuando sus dimensiones o especificaciones sean distintas.');
assert.ok(catalogManagerJs.includes('function collectTechnicalDocPaths(config)')&&catalogManagerJs.includes('MP.removeTechnicalDocument(path)'),'Los PDF que ya no tengan referencias deben retirarse solo después de publicar correctamente.');
assert.ok(catalogManagerJs.includes("collection(row,'Fotografías '+color+' de este modelo'"),'Las galerías por color deben poder administrarse desde el producto y desde cada modelo.');

assert.ok(catalogManagerJs.includes('Administrar ficha del grupo')&&catalogManagerJs.includes('selected.technicalSheet=saved'),'La ficha compartida debe administrarse desde el grupo y persistirse en su registro.');
assert.ok(catalogManagerJs.includes('Ficha exclusiva de este producto')&&catalogManagerJs.includes("products/'+selected.id+'.pdf"),'Debe conservarse la opción de ficha exclusiva cuando un producto tenga especificaciones diferentes.');
assert.ok(publicHomeHtml.includes('technicalSheet:p.technicalSheet||family?.technicalSheet||null'),'La tienda debe heredar la ficha del grupo para todos los productos, colores y variantes.');
assert.ok(publicHomeHtml.includes('technicalSheet:p.technicalSheet&&typeof p.technicalSheet===\'object\'?p.technicalSheet:null'),'El normalizador del catálogo no debe descartar la ficha técnica heredada al preparar los productos para la tienda.');
assert.ok(publicHomeHtml.includes('presets:(p.presets||[]).map')&&publicHomeHtml.includes('const rows=Array.isArray(p.presets)&&p.presets.length?p.presets:detailPresets[p.sub]'),'La tienda debe usar los modelos, espesores y dimensiones publicados desde el administrador.');
assert.ok(publicHomeHtml.includes('preset?.technicalSheet||p.technicalSheet||null')&&publicHomeHtml.includes('Ver e imprimir ficha técnica PDF'),'La ficha PDF debe abrirse según el modelo seleccionado y permitir impresión desde el visor del navegador.');
assert.ok(publicHomeHtml.includes('variant.imageSets&&Array.isArray(variant.imageSets[color])')&&publicHomeHtml.includes('colorDescriptions:p.colorDescriptions'),'Las fotos y descripciones específicas de cada color y modelo deben llegar al configurador público.');

assert.ok(publicHomeHtml.includes('mpi-storefront-contrast-fix-v1')&&publicHomeHtml.includes('color:#f0f4f5!important'),'Los textos informativos del configurador deben mantener contraste legible en toda la tienda.');
const adminClientJs=readFileSync(new URL('client.js',base),'utf8');
const managerSource=readFileSync(new URL('catalog-manager.js',base),'utf8');
assert.ok(publicHomeHtml.includes("const catalogSpecOrder=['format','thickness','width','usefulWidth','length']")&&publicHomeHtml.includes('Medidas y presentaciones disponibles para cotizar'),'Las cotizaciones deben permitir elegir espesor, ancho comercial, ancho útil y longitud cuando existan varias opciones publicadas.');
assert.ok(publicHomeHtml.includes("if(v.length)parts.push('Largo: '+v.length+' m')")&&publicHomeHtml.includes('length:v.length'),'Las dimensiones seleccionadas deben aparecer en el resumen y conservarse en el carrito de cotización.');
assert.ok(managerSource.includes('Longitud disponible para cotizar (m)')&&managerSource.includes('si hay varias longitudes compatibles, aparecerán como selector'),'El administrador debe explicar cómo publicar longitudes que el cliente podrá seleccionar.');
assert.ok(adminClientJs.includes("canvas.toBlob(resolve,'image/webp',quality)")&&adminClientJs.includes('maxSide=1920'),'Las imágenes deben convertirse a WebP y redimensionarse antes de subirlas.');
assert.ok(adminClientJs.includes("'x-upsert':'true'")&&adminClientJs.includes('removeTechnicalDocument(objectPath)'),'Las fichas PDF deben reemplazarse en su ruta estable y permitir retirar el archivo sin referencia.');
assert.ok(managerSource.includes('function collectMediaPaths(config)')&&managerSource.includes('MP.removeMediaObject(path)')&&managerSource.indexOf("publish_content")<managerSource.indexOf("MP.removeMediaObject(path)"),'Las fotos y medios antiguos solo deben limpiarse después de una publicación confirmada.');
assert.ok(adminClientJs.includes('async function inspectVideoUpload')&&adminClientJs.includes('El video supera el máximo de 20 MB'),'Los videos deben validarse antes de subirlos; no se debe declarar una transcodificación inexistente.');
const contentFormsJs=readFileSync(new URL('content-forms.js',base),'utf8');
assert.ok(contentFormsJs.includes('column-count:3')&&contentFormsJs.includes('column-fill:balance'),'Todos los formularios administrativos deben usar distribución compacta tipo masonry en escritorio.');
assert.ok(contentFormsJs.includes('column-count:2')&&contentFormsJs.includes('column-count:1')&&contentFormsJs.includes('@media(max-width:1000px)')&&contentFormsJs.includes('@media(max-width:600px)'),'La distribución compacta administrativa debe adaptarse a tablet y móvil.');
assert.ok(contentFormsJs.includes('mp-content-branding-grid{display:block;column-count:3')&&contentFormsJs.includes('mpi-brand-preview{column-span:all'),'La sección de marca debe mantener la vista previa a todo el ancho y distribuir sus campos sin huecos.');
assert.ok(contentFormsJs.includes('.mp-content-field{padding:11px!important')&&contentFormsJs.includes('min-height:38px!important'),'Los campos, imágenes y controles administrativos deben tener espaciado compacto uniforme.');
assert.ok(contentFormsJs.includes("['color','colors','colores'].includes(normalizeContentKey(k))"),'El grupo de colores de marca debe identificarse correctamente.');
assert.ok(contentFormsJs.includes('grid-template-columns:repeat(3,minmax(0,1fr))')&&contentFormsJs.includes('mp-content-color-group>summary{grid-column:1/-1'),'Los controles de color deben mostrarse en una cuadrícula premium de varias columnas y no en una única columna estrecha.');
assert.ok(contentFormsJs.includes('fields.forEach(field=>form.append(field))')&&!contentFormsJs.includes('columns.children[index%3].append(field)'),'Los campos de marca no deben repartirse artificialmente en tres columnas verticales.');
const brandIdentityCss=readFileSync(new URL('brand-identity.css',base),'utf8');
assert.ok(brandIdentityCss.includes('flex-flow:row nowrap!important')&&brandIdentityCss.includes('overflow-x:auto!important')&&brandIdentityCss.includes('touch-action:pan-x!important'),'La navegación móvil debe permanecer en una sola fila y admitir desplazamiento táctil horizontal.');
assert.ok(brandIdentityCss.includes('.nav .mpi-nav-arrow{display:none!important}')&&!brandIdentityCss.includes('grid-template-columns:repeat(auto-fit,minmax(min(100%,112px),1fr))'),'La navegación móvil no debe apilar enlaces ni depender de flechas.');
assert.ok(publicHomeHtml.includes('mpi-premium-mobile-final')&&publicHomeHtml.includes('mp-assistant-move-tools')&&publicHomeHtml.includes('hero-carousel'),'La portada móvil debe compactarse y ocultar controles flotantes de edición.');
assert.ok(publicHomeHtml.includes('mobile.css?v=20261218-premium-mobile-1')&&publicHomeHtml.includes('brand-identity.css?v=20261218-premium-mobile-2'),'Los estilos móviles deben cargar con versión actualizada para evitar caché anterior.');
const seoSitemap=readFileSync(new URL('sitemap.xml',base),'utf8');
assert.equal((seoSitemap.match(/<url>/g)||[]).length,8,'El sitemap debe incluir las ocho páginas comerciales públicas.');
for(const file of seoLandingFiles)assert(seoSitemap.includes('https://megaprimeimportaciones.com/'+file),'El sitemap debe incluir '+file);
assert(!seoSitemap.includes('preliquidacion.html')&&!seoSitemap.includes('/estimador/'),'El sitemap no debe incluir calculadoras privadas o rutas antiguas.');
const calculatorDomain='https://preliquidacion.megaprimeimportaciones.com/';
for(const file of ['estimador/index.html','preliquidacion.html','calculadora-preliquidacion.html','preliquidation-site/index.html']){
 const page=readFileSync(new URL(file,base),'utf8');
 assert(page.includes('name="robots" content="noindex,nofollow"'),file+' debe conservar su exclusión de buscadores.');
 assert(page.includes('0;url='+calculatorDomain+'"'),file+' debe redirigir también sin JavaScript.');
 assert.doesNotMatch(page,/preliquidacion\.js|calculator\.mjs|type="module"|id="login"/,file+' solo debe redirigir.');
 const script=page.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert(script,file+' requiere una redirección.');
 for(const [search,hash] of [['',''],['?desde=panel&next=https%3A%2F%2Fexample.test','#historial']]){
  const targets=[];
  vm.runInNewContext(script,{location:{search,hash,replace:url=>targets.push(url)}});
  assert.deepEqual(targets,[calculatorDomain+search+hash],file+' debe conservar la consulta y el fragmento sin cambiar el destino.');
 }
 assert(!seoSitemap.includes('https://megaprimeimportaciones.com/'+file));
}
assert(!readdirSync(new URL('estimador/',base)).some(file=>/\.m?js$/.test(file)),'El estimador no debe mantener un segundo motor de cálculo.');



const materialCalcHtml=readFileSync(new URL('calculadora-mpi/Calculadora_Mega_Prime_Unificada.html',base),'utf8');
assert(materialCalcHtml.includes("'Accesorios y reservas'"),'El administrador debe exponer accesorios y reservas.');
assert(materialCalcHtml.includes("'Accesorios por familia'"),'El administrador debe exponer accesorios por familia.');
assert(materialCalcHtml.includes('familyAccessories'),'La configuración compartida debe persistir accesorios por familia.');
assert(materialCalcHtml.includes('window.MPI_CAT_ACCESSORIES=CAT_ACCESSORIES'),'El administrador debe recibir el catálogo compartido sin depender del ámbito léxico del motor.');
assert(materialCalcHtml.includes('window.MPI_CAT_ACCESSORIES=structuredClone(c.accessories||window.MPI_CAT_ACCESSORIES||[]).filter(a=>a.active!==false);'),'El administrador debe actualizar el catálogo global sin asignar variables léxicas de otro script.');
assert(!materialCalcHtml.includes('CAT_ACCESSORIES=structuredClone(c.accessories||CAT_ACCESSORIES)'),'El administrador no debe referenciar CAT_ACCESSORIES como variable local fuera del motor.');
assert(materialCalcHtml.includes('window.MPI_CAT_ACCESSORIES=structuredClone(c.accessories||window.MPI_CAT_ACCESSORIES||[]).filter(a=>a.active!==false);'),'La carga de configuración debe sincronizar el catálogo global sin referencias fuera de ámbito.');
assert(materialCalcHtml.includes("section==='Accesorios por familia'"),'Debe existir el editor de accesorios por familia.');
assert(materialCalcHtml.includes('draft.familyAccessories'),'Los accesorios por familia deben guardarse en el borrador de publicación.');
assert(materialCalcHtml.includes('const untouched=blank(a.name)&&blank(a.description)&&blank(a.formula)&&blank(a.commercialLength)&&blank(a.useful)&&blank(a.thickness);'),'Las fichas provisionales completamente vacías deben omitirse al publicar y no bloquear otros cambios.');
assert(materialCalcHtml.includes('const validNameCodes=new Set([...catalogCodes(c),...Object.keys(c.outputNames),...Object.keys(c.productNames).filter(code=>'),'Los nombres MPI heredados o provisionales deben poder validarse aunque el accesorio provisional haya sido omitido.');
assert(materialCalcHtml.includes("name.length<=180,'Nombre comercial inválido para '+code"),'La validación de nombres debe aceptar los 180 caracteres permitidos por el campo del administrador.');
assert(materialCalcHtml.includes("name.length<=180,'Nombre de resultado inválido para '+code"),'La validación de textos de resultados debe coincidir con el límite del campo editable.');
assert(materialCalcHtml.includes("reserva=mp('wpcReserva')"),'La reserva WPC interior debe provenir de la configuración.');
assert(materialCalcHtml.includes("reserva=mp('wpcReserva')") && materialCalcHtml.includes("mp('extReserva')"),'Las reservas de WPC interior y exterior deben ser configurables.');
assert(materialCalcHtml.includes("mp('yesoReserva')") && materialCalcHtml.includes("mp('fibraReserva')"),'Gypsum y fibrocemento deben usar reservas configurables.');
assert(materialCalcHtml.includes("mp('vistaReserva')"),'La estructura vista debe usar reserva configurable.');
assert(materialCalcHtml.includes("pvcOmegaSep:['Cielo PVC · separación entre omegas de estructura (m)',0.60]"),'La separación de omegas de cielo PVC debe ser independiente y administrable.');
assert(materialCalcHtml.includes("pvcClipSep:['Cielo PVC · separación entre clips de fijación (m)',0.60]"),'La separación de clips de cielo PVC debe tener su propio parámetro editable.');
assert(materialCalcHtml.includes("Math.ceil(largoPlancha/separacionClips-1e-10)-2"),'Los clips de cielo PVC deben calcularse con su separación propia, excluyendo ambos extremos.');
assert(materialCalcHtml.includes("separacionOmega=mp('pvcOmegaSep'),separacionClips=mp('pvcClipSep')"),'Cielo PVC debe leer por separado omegas y clips.');
assert(materialCalcHtml.includes("CLIPS DE INSTALACIÓN CIELO PVC",'CLIPS DE INSTALACIÓN CIELO PVC'),'El clip debe tener producto y código comercial.');
assert(materialCalcHtml.includes("clipsInstalacion=cielo*clipsPorPanel"),'Los clips deben multiplicarse por cada panel PVC calculado.');
assert(!materialCalcHtml.includes("wpcIntSep:")&&!materialCalcHtml.includes("wpcExtSep:"),'WPC no debe configurar separación de clips; estos igualan la cantidad de tacos Fisher.');
assert(materialCalcHtml.includes("clips=tacos"),'Los clips WPC deben ser exactamente uno por cada taco Fisher.');
assert(materialCalcHtml.includes("wpcIntFixings:['WPC interior · puntos de fijación por tira/panel (unidades)',3]"),'WPC interior debe tener un único campo entero de puntos de fijación por panel.');
assert(materialCalcHtml.includes("wpcExtFixings:['WPC exterior · puntos de fijación por tira/panel (unidades)',3]"),'WPC exterior debe tener un único campo entero de puntos de fijación por panel.');
assert(materialCalcHtml.includes("tornillosPorTira=mp('wpcIntFixings'),tacosPorTira=mp('wpcIntFixings')")&&materialCalcHtml.includes("tornillosPorTira=mp('wpcExtFixings'),tacosPorTira=mp('wpcExtFixings')"),'Los cálculos WPC deben igualar tornillos, tacos y clips mediante un único parámetro por familia.');
assert(!materialCalcHtml.includes("wpcIntOmegaSep:['")&&!materialCalcHtml.includes("wpcExtOmegaSep:['")&&!materialCalcHtml.includes("input(omegaGrid,MPI_FIELDS.wpcIntOmegaSep")&&!materialCalcHtml.includes("input(omegaGrid,MPI_FIELDS.wpcExtOmegaSep"),'WPC interior y exterior no deben ofrecer parámetros de omegas en configuración ni administrador.');
assert(!materialCalcHtml.includes("separacionClips=mp('wpcIntSep')")&&!materialCalcHtml.includes("separacionClips=mp('wpcExtSep')")&&materialCalcHtml.includes('clips=tacos'),'WPC interior y exterior deben calcular un clip por cada taco Fisher, sin separación independiente.');
assert(materialCalcHtml.includes('La cantidad de clips coincide con la cantidad de tacos Fisher')&&!materialCalcHtml.includes('líneas de omega/soporte'),'La fórmula WPC debe excluir omegas y calcular clips 1:1 con tacos Fisher.');
assert(materialCalcHtml.includes("section==='Nombres de resultados'"),'Debe existir administración de nombres comerciales de resultados.');
assert(materialCalcHtml.includes("const target=draft.productNames;target[code]??=defaultName"),'Los nombres editables de resultados y del catálogo deben compartir una sola fuente de verdad.');
assert(materialCalcHtml.includes("mpiConfig.productNames?.[item.code]||mpiConfig.outputNames?.[item.code]"),'Los nombres comerciales editados deben reflejarse en todas las familias al calcular.');
assert(materialCalcHtml.includes('Verifica familia, nombre y código MPI.'),'La validación debe identificar el accesorio por familia que impide publicar.');
assert(materialCalcHtml.includes("outputGrid.className='mpi-output-grid'"),'Los nombres de resultados deben mostrarse en una cuadrícula dedicada.');
assert(materialCalcHtml.includes('grid-template-columns:repeat(3,minmax(0,1fr))'),'La administración de nombres debe usar tres columnas en escritorio.');
assert(materialCalcHtml.includes('@media(max-width:600px)'),'La cuadrícula debe adaptarse a móviles.');
assert(materialCalcHtml.includes('class="mpi-pvc-only"'),'El texto y los campos de Perfil H deben estar agrupados como contenido exclusivo de PVC.');
assert(materialCalcHtml.includes("classList.toggle('pvc-selected',tipoActivo==='cielo_pvc')"),'La selección de familia debe controlar la visibilidad de las opciones de Perfil H.');
assert(materialCalcHtml.includes('.workspace.pvc-selected .mpi-pvc-only{display:block}'),'Las opciones de Perfil H solo deben mostrarse para Cielo Raso PVC.');
assert(materialCalcHtml.includes("mpiConfig.outputNames?.[item.code]"),'Los nombres editados deben reflejarse en resultados sin cambiar fórmulas.');
assert(materialCalcHtml.includes("group(fields,a.code+' · '+a.name)"),'Los accesorios deben identificarse por su nombre comercial en el administrador.');

console.log('PASS: sintaxis JS e inline, configuración ampliada, sesión REST, validación de archivos, subida REST, importación real XLS/XLSX con deduplicación y dependencias del panel.');

await import('./panel-draft-files.mjs');
await import('./panel-draft-cleanup.mjs');
await import('./store-premium.mjs');

assert(materialCalcHtml.includes('c.params[newKey]=Number.isSafeInteger(current)&&current>=0?current:legacy;'),'La migración debe corregir valores decimales heredados sin perder cantidades enteras válidas.');
assert(materialCalcHtml.includes("intFix.step='1';intFix.min='0'")&&materialCalcHtml.includes("extFix.step='1';extFix.min='0'"),'Los campos de fijación WPC deben impedir decimales y negativos desde el administrador.');
assert(materialCalcHtml.includes('filter(code=>/^MPI\\d{5,9}$/.test(code))'),'Los códigos MPI provisionales deben reconocerse correctamente en la validación.');



const footerHtml=readFileSync(new URL('index.html',base),'utf8');
const footerLayout=readFileSync(new URL('public-home-layout.js',base),'utf8');
const footerCms=readFileSync(new URL('cms_shared.js',base),'utf8');
const footerStart=footerHtml.indexOf('<div class="corp-columns">');
const footerEnd=footerHtml.indexOf('<div class="corp-footnote"',footerStart);
assert(footerHtml.includes("['footerColumns',1,4]"),'El CMS público debe limitar el pie a cuatro paneles.');
assert(footerHtml.includes('"footerColumns":4'),'La configuración predeterminada debe ser cuatro paneles.');
assert(footerHtml.includes("const keys=['brand','imports','location','support']"),'El renderizador debe conservar los cuatro paneles.');
assert(footerCms.includes("const footerKeys=['brand','imports','location','support']"),'El CMS compartido debe conservar cuatro paneles.');
assert(footerHtml.includes('"columnOrder":["brand","imports","location","support"]'),'El orden debe ser marca, productos, ubicación y soporte.');
assert(footerHtml.includes('public-home-layout.js?v=20261223-footer-mobile-two-columns-4'),'La tienda debe descargar el renderizador actualizado.');
assert(footerLayout.includes('const [brand,imports,location,support]=[...cols.children]'),'El renderizador debe mantener los cuatro paneles.');
assert(footerLayout.includes('MPI-MAP-WIDE-CENTER-v1'),'El mapa debe usar la composición ancha y centrada.');
assert(footerLayout.includes('grid-template-columns:132px minmax(0,1fr)!important'),'El mapa debe ampliarse hacia el texto.');
assert(footerLayout.includes('height:82px!important;min-height:82px!important;max-height:82px!important'),'El mapa debe conservar una altura proporcionada.');
assert(footerLayout.includes('grid-row:1 / span 2!important'),'El texto debe empezar arriba y ocupar la altura disponible.');
assert(footerLayout.includes('align-items:center!important;justify-content:center!important'),'El mapa debe centrarse verticalmente en su bloque.');
assert(footerLayout.includes('grid-template-columns:116px minmax(0,1fr)!important'),'En pantallas medianas el mapa debe adaptarse al ancho.');
assert(footerHtml.includes('class="social-map" id="ubicacion"'),'La sección original de ubicación debe conservarse.');
assert(!footerHtml.includes('footer-layout.css'),'No se debe cargar la hoja experimental de cinco paneles.');
assert(footerLayout.includes('MPI-SOCIAL-GLYPH-SIZE-v2'),'Los iconos sociales deben usar tamaños proporcionados por red.');
assert(footerLayout.includes('a[aria-label*="Instagram" i] svg'),'Instagram debe tener un tamaño específico para no verse desproporcionado.');
assert(footerLayout.includes('width: 18px !important;')&&footerLayout.includes('width: 24px !important;'),'Los símbolos deben escalarse dentro del mismo botón sin modificarlo.');
assert(!footerLayout.includes('a svg * {'),'No se deben dimensionar los elementos internos de los SVG.');

assert(footerLayout.includes('MPI-FOOTER-MOBILE-STACK-v1'),'El pie debe aplicar una composición móvil independiente.');
assert(footerLayout.includes('grid-template-rows:auto auto auto!important'),'En móvil, título, mapa y datos deben ocupar filas separadas.');
assert(footerLayout.includes('grid-row:3!important'),'La dirección, cómo llegar y horarios deben quedar debajo del mapa.');
assert(footerLayout.includes('grid-column:1/-1!important'),'La columna de ubicación debe ocupar el ancho disponible en móvil.');
assert(footerLayout.includes('height:116px!important;')&&footerLayout.includes('height:108px!important;'),'El mapa móvil debe conservar altura visible sin invadir otros bloques.');
assert(footerLayout.includes('position:static!important'),'Los bloques legales y de ubicación deben permanecer en el flujo normal del documento.');
assert(footerHtml.includes('public-home-layout.js?v=20261223-footer-mobile-two-columns-4'),'La tienda debe descargar la corrección de solapamiento móvil.');

assert(footerLayout.includes('MPI-FOOTER-WIDTH-CASCADE-FIX-v3'),'El pie debe corregir las reglas premium de mayor especificidad.');
assert(footerLayout.includes('flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important'),'La ubicación móvil debe apilar mapa y dirección a ancho completo.');
assert(footerLayout.includes('width:100%!important;max-width:100%!important;height:145px!important'),'El mapa móvil debe ocupar el ancho del bloque sin estrechar la dirección.');
assert(footerLayout.includes('grid-template-columns:minmax(0,1fr)!important;grid-auto-flow:row!important'),'Los cuatro bloques deben apilarse sin columnas laterales en móvil.');
assert(footerLayout.includes('padding-bottom:calc(118px + env(safe-area-inset-bottom,0px))!important'),'La navegación fija debe dejar espacio para el final del pie.');
assert(footerLayout.includes('font-size:14px!important;line-height:1.4!important'),'La dirección debe conservar una lectura cómoda en celular.');
assert(footerLayout.includes('footer.corp-footer .corp-footnote{display:flex!important;flex-direction:column!important;'),'La información legal y el enlace de calculadora deben apilarse sin cortarse.');
assert(footerHtml.includes('public-home-layout.js?v=20261223-footer-mobile-two-columns-4'),'La tienda debe descargar la corrección móvil final.');
assert(footerLayout.includes('html.mp-store #pieCorporativo.corp-footer .corp-columns{display:grid!important;width:100%!important'),'El contenedor móvil debe ocupar todo el ancho real.');
assert(footerLayout.includes('grid-template-columns:minmax(0,1fr)!important;grid-auto-columns:minmax(0,1fr)!important;grid-auto-flow:row!important'),'Los cuatro paneles deben apilarse a ancho completo en móvil.');
assert(footerLayout.includes('width:100vw!important;max-width:100vw!important'),'El pie no debe quedar limitado a media pantalla.');
assert(footerLayout.includes('grid-template-columns:minmax(0,1.08fr) minmax(0,1fr) minmax(0,1.18fr) minmax(0,1.08fr)!important'),'En escritorio deben mantenerse cuatro columnas.');

assert(footerLayout.includes('MPI-FOOTER-MOBILE-TWO-COLUMNS-v4'),'El pie móvil debe usar dos columnas equilibradas.');
assert(footerLayout.includes('grid-template-columns:repeat(2,minmax(0,1fr))!important;'),'En móvil deben existir dos columnas reales.');
assert(footerLayout.includes('grid-column:1/-1!important;grid-row:1!important;'),'La marca y las redes deben ocupar la primera fila completa.');
assert(footerLayout.includes('grid-column:1!important;grid-row:2!important'),'Líneas de productos debe ocupar la primera columna.');
assert(footerLayout.includes('grid-column:2!important;grid-row:2!important'),'Calidad y soporte debe ocupar la segunda columna.');
assert(footerLayout.includes('grid-column:1/-1!important;grid-row:3!important'),'Ubicación debe ocupar una fila completa debajo de las dos columnas.');
assert(footerLayout.includes('width:100vw!important;max-width:100vw!important;min-width:0!important;'),'El pie móvil debe usar todo el ancho del viewport.');
assert(footerLayout.includes('grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto auto!important;'),'El mapa y los datos de ubicación deben estar en filas independientes.');
assert(footerHtml.includes('public-home-layout.js?v=20261223-footer-mobile-two-columns-4'),'La tienda debe descargar el nuevo diseño móvil.');
console.log('PASS: pie corporativo restaurado a cuatro paneles; redes independientes; CMS público y administrador sincronizados.');

