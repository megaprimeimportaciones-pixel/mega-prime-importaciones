import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../backend/supabase/functions/inquiry/index.ts', import.meta.url), 'utf8');
const script = stripTypeScriptTypes(source).replace(/^import .*;?\s*$/gm, '');
const hostname = 'megaprimeimportaciones.com';
const origin = 'https://' + hostname;
const env = {
  SITE_URL: origin + '/',
  TURNSTILE_SECRET_KEY: 'test-secret',
  SUPABASE_URL: 'https://db.example.invalid',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-key'
};
const valid = {
  name: 'Prueba local', contact: 'qa@example.invalid', question: '¿Hay existencias?',
  consent: true, token: 'test-token', transcript: [{ role: 'user', text: 'Consulta de prueba' }]
};

// Una instancia aislada por caso. Ninguna petición sale del proceso.
async function send(changes = {}, options = {}) {
  const checks = [], inserts = [];
  const mobile = [], alerts = [], tasks = [], generated = [];
  let handler, committed = false;
  const settings = { ...env, WHATSAPP_NOTIFY_MODE: options.mode };
  const Deno = { env: { get: key => key === options.omit ? undefined : settings[key] }, serve: fn => { handler = fn } };
  const EdgeRuntime = { waitUntil(task) { tasks.push(task) } };
  const mockCrypto = { randomUUID() {
    const id = crypto.randomUUID();
    generated.push(id);
    return id;
  } };
  async function sendMobile(client,kind,id) {
    mobile.push({sameClient:client===service,committed,kind,id});
    if (options.mobileError) throw Error('Aviso móvil simulado sin conexión');
  }
  async function dispatchAlert(client, payload) {
    alerts.push({ sameClient: client === service, committed, payload: structuredClone(payload) });
    if (options.alertError) throw new Error('Aviso simulado sin conexión');
  }
  async function fetch(url, init) {
    const body = init.body;
    const fields = typeof body === 'string' && body.startsWith('{')
      ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
    checks.push({ url: String(url), method: init.method, fields });
    if (options.offline) throw new Error('Verificación sin conexión');
    return Response.json(options.verification ?? { success: true, hostname });
  }
  const service = { from: table => ({
    async insert(data) {
      inserts.push({ table, data: structuredClone(data) });
      await Promise.resolve();
      committed = !options.dbError;
      return { error: options.dbError ? { message: 'internal-test-error' } : null };
    }
  }) };
  runInNewContext(script, {
    Deno, fetch, createClient: () => service, EdgeRuntime, dispatchAlert, sendMobile,
    URL, URLSearchParams, Request, Response, FormData, crypto: mockCrypto,
    Headers, TextEncoder, TextDecoder, AbortSignal, AbortController, setTimeout, clearTimeout
  }, { filename: 'inquiry.ts' });
  const request = new Request(env.SUPABASE_URL + '/functions/v1/inquiry', {
    method: options.method ?? 'POST',
    headers: { Origin: options.origin ?? origin, 'Content-Type': 'application/json' },
    body: options.method ? undefined : options.raw ?? JSON.stringify({ ...valid, ...changes })
  });
  const response = await handler(request);
  await Promise.allSettled(tasks);
  return { response, checks, inserts, mobile, alerts, tasks, generated };
}

const preflight = await send({}, { method: 'OPTIONS' });
assert.equal(preflight.response.status, 204);
assert.equal(preflight.response.headers.get('access-control-allow-origin'), origin);
assert.equal(preflight.checks.length + preflight.inserts.length, 0);
assert.match(preflight.response.headers.get('access-control-allow-methods'), /HEAD/);
for (const omit of [undefined, 'TURNSTILE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_URL']) {
  const probe = await send({}, { method: 'HEAD', omit });
  assert.equal(probe.response.status, omit ? 503 : 204);
  assert.equal(await probe.response.text(), '');
  assert.equal(probe.checks.length + probe.inserts.length, 0);
}
assert.equal((await send({}, { method: 'HEAD', origin: 'https://example.invalid' })).response.status, 403);
const success = await send({ status: 'resuelta', id: 777, extra: 'ignorar' });
assert.ok(success.response.ok);
assert.equal(success.response.headers.get('access-control-allow-origin'), origin);
assert.equal((await success.response.json()).ok, true);
assert.equal(success.checks.length, 1);
const [check] = success.checks;
assert.equal(check.url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
assert.equal(check.method, 'POST');
assert.equal(check.fields.secret, env.TURNSTILE_SECRET_KEY);
assert.equal(check.fields.response, valid.token);
const { name, contact, question, consent, transcript } = valid;
assert.deepEqual(success.inserts, [{
  table: 'inquiries', data: { id: success.generated[0], name, contact, question, consent, transcript, kind: 'chat', quote: null }
}]);
assert.equal(success.alerts.length, 0, 'Sin configuración no deben salir mensajes por WhatsApp.');
assert.equal(success.tasks.length, 1);
assert.deepEqual(success.mobile,[{sameClient:true,committed:true,kind:'chat',id:success.generated[0]}]);
const offline = await send({},{mobileError:true});
assert.equal(offline.response.status,200);
assert.equal(offline.inserts.length,1);

// Un aviso solo puede corresponder a la consulta recién confirmada por el servidor.
const clientId = '11111111-1111-4111-8111-111111111111';
for (const alertError of [false, true]) {
  const result = await send({ id: clientId }, { mode: 'automatic', alertError });
  assert.equal(result.response.ok, true);
  assert.deepEqual(await result.response.json(), { ok: true });
  assert.equal(result.inserts.length, 1);
  const inquiryId = result.inserts[0].data.id;
  assert.notEqual(inquiryId, clientId);
  assert.ok(result.generated.includes(inquiryId));
  assert.deepEqual(result.alerts, [{ sameClient: true, committed: true, payload: { inquiryId } }]);
  assert.equal(result.tasks.length, 2);
  assert.deepEqual(result.mobile,[{sameClient:true,committed:true,kind:'chat',id:inquiryId}]);
  assert.equal(typeof result.tasks[0]?.then, 'function');
}
for (const [options, expectedStatus] of [
  [{ mode: 'manual' }, 200],
  [{ mode: 'automatic', verification: { success: false, hostname } }, 403],
  [{ mode: 'automatic', dbError: true }, 503]
]) {
  const result = await send({}, options);
  assert.equal(result.response.status, expectedStatus);
  assert.equal(result.alerts.length, 0);
  assert.equal(result.tasks.length, expectedStatus===200 ? 1 : 0);
  assert.equal(result.mobile.length, expectedStatus===200 ? 1 : 0);
}

const longTranscript = Array.from({ length: 17 }, () => ({ role: 'user', text: 'x'.repeat(1950) }));
for (const [label, changes, options] of [
  ['método de lectura', {}, { method: 'GET' }],
  ['formulario muy grande', { extra: 'x'.repeat(131072) }],
  ['cotización sin artículos', { kind: 'cotizacion', quote: { items: [] } }],
  ['origen ajeno', {}, { origin: 'https://example.invalid' }],
  ['JSON inválido', {}, { raw: '{' }],
  ['sin autorización', { consent: false }],
  ['autorización ausente', { consent: undefined }],
  ['autorización como texto', { consent: 'true' }],
  ['token vacío', { token: '' }],
  ['transcripción extensa', { transcript: longTranscript }],
  ['tamaño en bytes', { transcript: Array(12).fill({ role: 'user', text: '🙂'.repeat(950) }) }],
  ['verificación rechazada', {}, { verification: { success: false, hostname } }],
  ['dominio incorrecto', {}, { verification: { success: true, hostname: 'example.invalid' } }],
  ['verificación inaccesible', {}, { offline: true }]
]) {
  const { response, inserts } = await send(changes, options);
  assert.ok(response.status >= 400, label);
  assert.equal(inserts.length, 0, label);
}

for (const [code, expected, description] of [
  ['invalid-input-response',403,'Verificación antispam inválida.'],
  ['timeout-or-duplicate',403,'Verificación vencida.'],
  ['invalid-input-secret',503,'Verificación no disponible.'],
  ['internal-error',503,'Verificación no disponible.']
]) {
  const { response, inserts } = await send({}, { verification: {success:false, 'error-codes':[code]} });
  assert.equal(response.status, expected);
  assert.equal((await response.json()).error, description);
  assert.equal(inserts.length, 0);
}

const quotation = await send({
  kind: 'cotizacion', quote: { items: [{ name: 'Teja de prueba', quantity: 2 }] }
});
assert.equal(quotation.response.ok, true);
assert.deepEqual(quotation.mobile,[{sameClient:true,committed:true,kind:'cotizacion',id:quotation.inserts[0].data.id}]);
assert.equal(quotation.inserts[0].data.quote.items[0].quantity, 2);

const failure = await send({}, { dbError: true });
assert.equal(failure.inserts.length, 1);
assert.ok(failure.response.status >= 400);
assert.doesNotMatch(await failure.response.text(), /internal-test-error/);
console.log('PASS: registro de consultas, autorización, Turnstile, límites y errores simulados.');
