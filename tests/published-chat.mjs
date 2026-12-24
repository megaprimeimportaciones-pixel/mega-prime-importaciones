// Comprobación de publicación. Solo consulta recursos públicos, sin sesiones ni formularios.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const site = 'https://megaprimeimportaciones.com';
const materialsSite = 'https://calculadora.megaprimeimportaciones.com/';
const backend = 'https://cwjzokilpccpaziaoktv.supabase.co';
const read = name => readFileSync(new URL('../frontend/' + name, import.meta.url), 'utf8');
const config = read('config.js');
const apikey = config.match(/anonKey:\s*['"](sb_publishable_[\w-]+)['"]/)?.[1];
assert.equal(read('CNAME').trim(), new URL(site).hostname);
assert.ok(config.includes(backend) && apikey, 'Revisar la conexión pública de la tienda.');
const request = (url, method, headers, body) => fetch(url, {
  method, headers, body, signal: AbortSignal.timeout(15000), redirect: 'error', credentials: 'omit'
});

const checked=new Map();
async function checkDesign(file, local, html) {
  const assets=[...local.matchAll(/(?:src|href)="((?:premium-[a-z-]+|admin-panel-polish|prime-(?:advisor|control|insights|product|roof))\.(?:js|css)\?[^"]+)"/g)].map(m=>m[1]);
  assert.ok(assets.length && html.includes('class="mp-premium '), 'Falta el diseño en '+file);
  for(const src of assets) {
    assert.ok(html.includes('"'+src+'"'), 'Falta la referencia a '+src+' en '+file);
    if(!checked.has(src)) checked.set(src,(async()=>{
      const res=await request(new URL(src,site),'GET');
      assert.equal(res.status,200,src);
      assert.ok((await res.text()).trim()===read(src.split('?')[0]).trim(),'Revisar recurso '+src);
    })());
    await checked.get(src);
  }
  if(file==='index.html'){
    assert.ok(html.includes('class="corp-materials" href="'+materialsSite+'"'),'Revisar el enlace público de materiales en la tienda.');
    const engine=await request(new URL('prime-geometry.js',site),'GET');
    assert.equal(engine.status,200);
    assert.ok((await engine.text()).includes('MPPrimeGeometry'),'No se encontró el motor compartido de Prime.');
  }
  console.log('PASS diseño de', file, assets.length, 'recursos verificados.');
}

async function checkPage(file, scripts) {
  const local = read(file);
  const page = new URL(file === 'index.html' ? '/' : '/' + file, site);
  page.searchParams.set('revision', process.env.GITHUB_SHA?.slice(0,12) || 'actual');
  const result = await request(page, 'GET');
  assert.equal(result.status, 200, file);
  const html = await result.text();
  await checkDesign(file,local,html);
  if (file==='catalogo-digital.html' || file==='index.html') {
    const control=file==='index.html' ? 'id="mpiDigitalClose"' : 'class="catalog-back no-print"';
    assert.ok(html.includes(control) && html.includes('Volver a la tienda'), 'Falta el regreso a la tienda en '+file);
    console.log('PASS regreso a la tienda publicado en', file);
  }
  for (const name of scripts) {
    const src = local.split('src="').slice(1).map(item => item.split('"')[0])
      .find(path => path.startsWith(name + '?'));
    assert.ok(src && html.includes('src="' + src + '"'), 'Revisar la versión de ' + name + ' en ' + file);
  }
  if (file === 'index.html' || file === 'catalogo-digital.html') {
    const assets = ['product-family-browser.js','store-dialogs.css','detail-layout.css','detail-layout.js'];
    if (file === 'index.html') {
      assert.ok(html.includes('Solicitud de cotización web') && html.includes('function buildWhatsAppQuoteText('));
      assets.push('cart-layout.css','cart-layout.js','quote-messages.js','contact-settings.js',
        'public-integrations.js','animated-chatbot.js','chat-workspace.js','public-home-layout.js',
        'technical-library.js','technical-library.css','store-footer.css','public-integrations.css','effects.js');
    }
    await Promise.all(assets.map(async name => {
      const tag = name.endsWith('.css') ? 'href' : 'src';
      const src = local.split(tag+'="').slice(1).map(item=>item.split('"')[0]).find(path=>path.startsWith(name+'?'));
      assert.ok(src && html.includes(tag+'="'+src+'"'), 'Falta '+name+' en '+file);
      const resource = await request(new URL(src,site),'GET');
      assert.equal(resource.status,200,name);
      assert.ok((await resource.text()).trim()===read(name).trim(),'Revisar la versión publicada de '+name);
    }));
    if (file === 'index.html') console.log('PASS cotización resumida y saludo de WhatsApp en el dominio público sin enviar mensajes.');
    if (file === 'index.html') console.log('PASS recursos del pie compacto y acceso directo debajo de Prime en el dominio público.');
    console.log('PASS',file,'ventanas de tienda instaladas.');
  }
  if (file==='index.html'||file==='panel.html') {
    const name=file==='panel.html'?'admin-calculator.js':'client-calculator.js';
    const src=local.split('src="').slice(1).map(s=>s.split('"')[0]).find(s=>s.startsWith(name+'?'));
    assert.ok(src&&html.includes('src="'+src+'"'),name);
    const adapter=await request(new URL(src,site),'GET');
    assert.equal(adapter.status,200);
    assert.ok((await adapter.text()).trim()===read(name).trim(),name);
    const calc=read(name).match(/frame[.]src='([^']+)'/)[1];
    const url=new URL(calc,site);
    assert.equal(url.origin,site);
    const response=await request(url,'GET');
    assert.equal(response.status,200);
    assert.ok((await response.text()).trim()===read(url.pathname.slice(1)).trim(),'La calculadora publicada no coincide con el código verificado.');
    console.log('PASS',file,'calculadora de materiales verificada en producción.',url.searchParams.get('v'));
  }
  if(file==='panel.html'){
    const panelScript = html.match(/src="(panel[.]js[?][^"]+)"/)[1];
    const deployed = await request(new URL(panelScript,site),'GET');
    assert.equal(deployed.status,200);
    assert.equal((await deployed.text()).trim(),read('panel.js').trim());
    const draftScript=html.match(/src="(panel-drafts[.]js[?][^"]+)"/)[1];
    const drafts=await request(new URL(draftScript,site),'GET');
    assert.equal(drafts.status,200);
    assert.equal((await drafts.text()).trim(),read('panel-drafts.js').trim());
    assert(html.includes('id="mpDraftStatus"') && html.includes('id="mpSyncDrafts"'));
    for(const name of ['panel-draft-sync.js','panel-draft-files.js']){
      const src=local.split('src="').slice(1).map(item=>item.split('"')[0]).find(path=>path.startsWith(name+'?'));
      const installed=await request(new URL(src,site),'GET');
      assert.equal(installed.status,200);
      assert.equal((await installed.text()).trim(),read(name).trim());
    }
    console.log('PASS sincronización de borradores y adjuntos privados instalada en producción.');
    console.log('PASS autoguardado local del panel disponible en producción.');
    assert(html.includes('Respaldo de emergencia') && !html.includes('id="backup"'));
    const modulesSrc=html.match(/src="(module-registry[.]js[?][^"]+)"/)[1];
    const modules=await request(new URL(modulesSrc,site),'GET');
    assert.equal(modules.status,200);
    assert.equal((await modules.text()).trim(),read('module-registry.js').trim());
    console.log('PASS panel publicado con navegación estable y un único respaldo de emergencia.');
  }
  console.log('PASS', file, 'carga las versiones publicadas.');
}

async function checkSheets(config) {
  const ctx = {window:{MP_CONFIG:{url:backend}}, document:{getElementById:()=>null}, URL};
  vm.runInNewContext(read('technical-library.js'),ctx);
  // Revisar solo el encabezado de una muestra de archivos públicos del panel.
  const docs = ctx.window.MPTechnicalLibrary.documents(config).filter(({url}) =>
    url.startsWith(backend + '/storage/v1/object/public/product-documents/products/')).slice(0,3);
  await Promise.all(docs.map(async ({url})=>{
    const response = await request(url,'GET',{Origin:site,Range:'bytes=0-1023'});
    assert.ok([200,206].includes(response.status),'Revisar disponibilidad de las fichas técnicas.');
    assert.ok([site,'*'].includes(response.headers.get('access-control-allow-origin')),'Revisar acceso al PDF desde la tienda.');
    const data = await response.arrayBuffer();
    assert.ok(Buffer.from(data).subarray(0,1024).includes('%PDF-'),'Formato de ficha técnica inesperado.');
  }));
  console.log('PASS fichas técnicas del panel accesibles como PDF desde la tienda.',docs.length,'comprobadas.');
}

async function checkOrder() {
  const src = read('index.html').match(/src="(section-order[.]js[?][^"]+)"/)[1];
  const [script, active] = await Promise.all([
    request(new URL(src, site), 'GET'),
    request(backend + '/rest/v1/rpc/public_content', 'POST', {apikey, Origin: site, 'Content-Type':'application/json'}, '{}')
  ]);
  assert.equal(script.status, 200);
  assert.equal((await script.text()).trim(), read('section-order.js').trim());
  assert.equal(active.status, 200);
  const {config, revision} = await active.json();
  const ctx = {window:{}};
  vm.runInNewContext(read('section-order.js'),ctx);
  const rows = ctx.window.MPSections.rows(config).map(row=>row.key);
  assert.equal(rows.filter(key=>key==='videos').length,1);
  assert.equal(rows.filter(key=>key==='catalogo').length,1);
  assert.equal(rows.filter(key=>key==='novedades').length,1);
  const basic=rows.filter(key=>!key.startsWith('custom-'));
  if(!config.sections?.some(item=>item.key==='novedades')){
    assert.equal(basic.indexOf('novedades')+1,basic.indexOf('resenas'));
  }
  if(!config.sections?.some(item=>item.key==='videos')){
    assert.equal(basic.indexOf('videos'),basic.indexOf('catalogo')+1);
  }
  console.log('PASS orden de la tienda publicada',revision,rows.join(' > '));
  await checkSheets(config);
}

async function checkConnection() {
  const endpoint = backend + '/functions/v1/inquiry';
  const preflight = await request(endpoint, 'OPTIONS', {
    Origin: site, 'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'apikey,content-type'
  });
  assert.equal(preflight.status, 204, 'Conexión previa al formulario');
  assert.equal(preflight.headers.get('access-control-allow-origin'), site);
  assert.match(preflight.headers.get('access-control-allow-methods') || '', /\bPOST\b/i);
  const allowed = preflight.headers.get('access-control-allow-headers') || '';
  assert.match(allowed, /\bapikey\b/i);
  assert.match(allowed, /\bcontent-type\b/i);
  console.log('PASS el servicio acepta solicitudes de la tienda.');
  const reply = await request(endpoint, 'HEAD', {Origin: site, apikey});
  assert.equal(reply.status, 204, 'Disponibilidad de la función inquiry');
  assert.equal(reply.headers.get('access-control-allow-origin'), site);
  console.log('PASS conexión y configuración básica de inquiry, sin enviar mensajes.');
}

async function checkAlerts() {
  const response = await request(backend + '/functions/v1/chat-whatsapp', 'OPTIONS', {
    Origin:site, 'Access-Control-Request-Method':'POST',
    'Access-Control-Request-Headers':'authorization,apikey,content-type'
  });
  assert.equal(response.status,204);
  assert.equal(response.headers.get('access-control-allow-origin'),site);
  assert.match(response.headers.get('access-control-allow-headers')||'', /authorization/i);
  console.log('PASS conexión del panel de avisos. No se comprueba la entrega en WhatsApp.');
}

async function checkMobile() {
  const url = backend + '/functions/v1/mobile-alerts';
  const pre = await request(url,'OPTIONS',{
    Origin:site, 'Access-Control-Request-Method':'POST',
    'Access-Control-Request-Headers':'authorization,apikey,content-type'
  });
  assert.equal(pre.status,204);
  assert.equal(pre.headers.get('access-control-allow-origin'),site);
  assert.match(pre.headers.get('access-control-allow-headers')||'', /authorization/i);
  const worker = await request(site + '/mp-alert-worker.js','GET');
  assert.equal(worker.status,200);
  assert.match(worker.headers.get('content-type') || '', /javascript/);
  assert.equal((await worker.text()).trim(),read('mp-alert-worker.js').trim());
  console.log('PASS servicio de avisos móviles y worker publicados, sin suscribir ni enviar.');
}

const productPages = ['tejas-y-cubiertas-ecuador','cielo-raso-pvc-ecuador','herramientas-y-maquinarias-ecuador',
  'paneles-wpc-ecuador','pisos-spc-y-acabados','policarbonato-ecuador'];
const results = await Promise.allSettled([
  checkPage('index.html', ['section-order.js','public-home-layout.js','public-integrations.js','animated-chatbot.js','chat-workspace.js','quote-messages.js']),
  checkPage('panel.html', ['panel.js','panel-drafts.js','panel-draft-sync.js','panel-draft-files.js','module-registry.js','member-permissions.js','admin-trade-agreements.js','catalog-manager.js','tejas-editor.js','visibility-controls.js','section-order.js','cms_shared.js','content-forms.js','chat-workspace.js','mobile-alerts.js','admin-calculator.js','admin-panel-polish.js','campaigns.js','contact-settings.js','social-settings.js','location-settings.js','media-gallery.js','state-editor.js','stories.js','video-library.js','video-management.js']),
  checkConnection(),
  checkAlerts(),
  checkMobile(),
  checkOrder(),
  checkPage('catalogo-digital.html', []),
  checkPage('fichas-tecnicas.html', ['technical-library.js']),
  ...productPages.map(page=>checkPage(page+'.html', []))
]);
for (const [i, r] of results.entries()) {
  if (r.status === 'fulfilled') continue;
  process.exitCode = 1;
  console.error('Revisar', ['tienda','panel','conexión','avisos','celular','orden de apartados','catálogo digital','fichas técnicas',...productPages][i], r.reason?.message, r.reason?.cause?.code || '');
}

// El subdominio se publica de forma independiente. Consultar únicamente sus dos
// recursos públicos y distinguir la espera de Cloudflare de un fallo en la tienda.
async function checkEstimatePublication(){
  const siteEstimate='https://preliquidacion.megaprimeimportaciones.com/';
  const file=read('preliquidacion-site/index.html');
  const src=file.match(/from ['"](\.\/calculator\.mjs\?[^'"]+)['"]/)[1];
  const expected=read('preliquidacion-site/calculator.mjs').trim().replaceAll('\r\n','\n');
  const url=new URL(siteEstimate);
  url.searchParams.set('revision',process.env.GITHUB_SHA?.slice(0,12)||'actual');
  let reason;
  for (let attempt=0;attempt<3;attempt++) {
    try{
      const [home,module]=await Promise.all([request(url,'GET'),request(new URL(src,url),'GET')]);
      assert.equal(home.status,200,'Estado HTTP del inicio '+home.status);
      assert.equal(module.status,200,'Estado HTTP del módulo '+module.status);
      const [markup,code]=await Promise.all([home.text(),module.text()]);
      assert.ok(markup.includes(src) && markup.includes('Se guardó la versión anterior.'),'Falta la nueva versión en la página');
      for (const control of ['saveFromPayments','downloadFromPayments','saveAndDownload','savePdfAs','paymentPreview','savePdfFromPayments','printFromPayments']) {
        assert.ok(markup.includes('id="'+control+'"'),'Falta el control de pagos '+control);
      }
      assert.ok(markup.includes('id="payCapital" type="text" inputmode="decimal"'),'Verificar campo decimal de capital.');
      for (const section of ['documents','operationSummary']) {
        assert.ok(markup.includes('href="#'+section+'"') && markup.includes('id="'+section+'"'),
          'Revisar destino de navegación en preliquidación: '+section);
      }
      assert.ok(code.trim().replaceAll('\r\n','\n')===expected,'El módulo de cálculo publicado es diferente');
      console.log('PASS preliquidación publicada en el subdominio. Página actual y módulo de cálculo verificado.',src);
      return;
    }catch(error){reason=error.message}
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,6000));
  }
  console.warn('::warning::Revisar publicación independiente de preliquidación. '+reason);
}
// El dominio de materiales se publica por separado. Probar solo la ruta de clientes.
async function checkMaterialsPublication(){
  const local = read('calculadora-mpi/Calculadora_Mega_Prime_Unificada.html').trim();
  const connection = JSON.parse(read('calculadora-mpi/conexion.json'));
  assert.equal(new URL(connection.url).origin,backend);
  assert.ok(connection.publishableKey.startsWith('sb_publishable_'));
  const headers={apikey:connection.publishableKey,Origin:new URL(materialsSite).origin};
  for (let attempt=1;attempt<=3;attempt++) {
    try {
      const get=async (path, label, options) => {
        const reply=await request(path,'GET',options);
        assert.equal(reply.status,200,label+' HTTP '+reply.status);
        return reply;
      };
      const home=await get(materialsSite,'Calculadora de materiales');
      assert.ok((await home.text()).trim()===local, 'La edición del subdominio no coincide con la publicada en la tienda.');
      const asset=async (file) => {
        const response=await get(new URL(file,materialsSite),file);
        return response.text();
      };
      const config=JSON.parse(await asset('conexion.json'));
      assert.ok(config.url===connection.url && config.publishableKey===connection.publishableKey,'Revisar la configuración pública de la calculadora.');
      assert.ok((await asset('sitemap.xml')).includes('<loc>'+materialsSite+'</loc>'));
      assert.ok((await asset('robots.txt')).includes('Sitemap: '+materialsSite+'sitemap.xml'));
      for(const file of ['premium-calc.js','config.js','premium-base.css','premium-calc.css']){
        assert.ok((await asset(file)).trim()===read(file).trim(),'Revisar '+file+' en el subdominio.');
      }
      const records=await (await get(backend+'/rest/v1/mpi_materiales_config?id=eq.1&select=config,revision','Configuración de materiales',headers)).json();
      assert.ok(records.length===1 && records[0].config,'No se pudo cargar la configuración de materiales sin iniciar sesión.');
      await get(backend+'/rest/v1/mpi_material_price_settings?id=eq.1&select=show_prices,vat_rate','Ajustes de precios',headers);
      console.log('PASS calculadora de materiales en '+materialsSite+' HTTP 200, contenido, recursos, sitemap y configuración pública. Revisión',records[0].revision);
      return;
    } catch(err) {
      if(attempt===3)throw err;
      await new Promise(resolve=>setTimeout(resolve,6000));
    }
  }
}
await Promise.all([checkEstimatePublication(),checkMaterialsPublication()]);
