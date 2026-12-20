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
  let handler;
  const Deno = { env: { get: key => key === options.omit ? undefined : env[key] }, serve: fn => { handler = fn } };
  async function fetch(url, init) {
    const body = init.body;
    const fields = typeof body === 'string' && body.startsWith('{')
      ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
    checks.push({ url: String(url), method: init.method, fields });
    if (options.offline) throw new Error('Verificación sin conexión');
    return Response.json(options.verification ?? { success: true, hostname });
  }
  function createClient() {
    return { from: table => ({
      async insert(data) {
        inserts.push({ table, data: structuredClone(data) });
        return { error: options.dbError ? { message: 'internal-test-error' } : null };
      }
    }) };
  }
  runInNewContext(script, {
    Deno, fetch, createClient, URL, URLSearchParams, Request, Response, FormData,
    Headers, TextEncoder, TextDecoder, AbortSignal, AbortController, crypto, setTimeout, clearTimeout
  }, { filename: 'inquiry.ts' });
  const request = new Request(env.SUPABASE_URL + '/functions/v1/inquiry', {
    method: options.method ?? 'POST',
    headers: { Origin: options.origin ?? origin, 'Content-Type': 'application/json' },
    body: options.method ? undefined : options.raw ?? JSON.stringify({ ...valid, ...changes })
  });
  const response = await handler(request);
  return { response, checks, inserts };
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
  table: 'inquiries', data: { name, contact, question, consent, transcript, kind: 'chat', quote: null }
}]);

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
assert.equal(quotation.inserts[0].data.quote.items[0].quantity, 2);

const failure = await send({}, { dbError: true });
assert.equal(failure.inserts.length, 1);
assert.ok(failure.response.status >= 400);
assert.doesNotMatch(await failure.response.text(), /internal-test-error/);
console.log('PASS: registro de consultas, autorización, Turnstile, límites y errores simulados.');
