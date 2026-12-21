// Comprobación de publicación. Solo consulta recursos públicos, sin sesiones ni formularios.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const site = 'https://megaprimeimportaciones.com';
const backend = 'https://cwjzokilpccpaziaoktv.supabase.co';
const read = name => readFileSync(new URL('../frontend/' + name, import.meta.url), 'utf8');
const config = read('config.js');
const apikey = config.match(/anonKey:\s*['"](sb_publishable_[\w-]+)['"]/)?.[1];
assert.equal(read('CNAME').trim(), new URL(site).hostname);
assert.ok(config.includes(backend) && apikey, 'Revisar la conexión pública de la tienda.');
const request = (url, method, headers) => fetch(url, {
  method, headers, signal: AbortSignal.timeout(15000), redirect: 'error', credentials: 'omit'
});

async function checkPage(file, scripts) {
  const local = read(file);
  const page = new URL(file === 'index.html' ? '/' : '/' + file, site);
  page.searchParams.set('revision', process.env.GITHUB_SHA?.slice(0,12) || 'actual');
  const result = await request(page, 'GET');
  assert.equal(result.status, 200, file);
  const html = await result.text();
  for (const name of scripts) {
    const src = local.split('src="').slice(1).map(item => item.split('"')[0])
      .find(path => path.startsWith(name + '?'));
    assert.ok(src && html.includes('src="' + src + '"'), 'Revisar la versión de ' + name + ' en ' + file);
  }
  console.log('PASS', file, 'carga las versiones de chat publicadas.');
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

const results = await Promise.allSettled([
  checkPage('index.html', ['section-order.js','public-home-layout.js','public-integrations.js','animated-chatbot.js','chat-workspace.js','quote-messages.js']),
  checkPage('panel.html', ['section-order.js','cms_shared.js','content-forms.js','chat-workspace.js','mobile-alerts.js']),
  checkConnection(),
  checkAlerts(),
  checkMobile()
]);
for (const [i, r] of results.entries()) {
  if (r.status === 'fulfilled') continue;
  process.exitCode = 1;
  console.error('Revisar', ['tienda','panel','conexión','avisos','celular'][i], r.reason?.message, r.reason?.cause?.code || '');
}
