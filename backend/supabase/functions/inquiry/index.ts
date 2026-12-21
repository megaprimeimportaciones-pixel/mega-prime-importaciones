import {createClient} from 'npm:@supabase/supabase-js@2.49.8';
import {sendMobile} from '../_shared/mobile-push.ts';
import {dispatchAlert} from '../_shared/chat-alert.ts';

declare const EdgeRuntime: {waitUntil: (task: Promise<unknown>) => void};

const storeOrigin = 'https://megaprimeimportaciones.com';
const origins = new Set([storeOrigin]);
const configured = Deno.env.get('SITE_URL');
if (configured) {
  const site = new URL(configured);
  if (site.protocol === 'https:') origins.add(site.origin);
}
const encoder = new TextEncoder();
const validText = (value: unknown, limit: number) =>
  typeof value === 'string' && !!value.trim() && value.length <= limit && !value.includes('\0');

function parseQuote(q: any) {
  if (!Array.isArray(q?.items) || !q.items.length || q.items.length > 100) return null;
  if (q.items.some((i: any) => !validText(i?.name, 200) || !Number.isFinite(i.quantity)
      || i.quantity <= 0 || i.quantity > 1000000)) return null;
  const quote = {
    project: String(q.project || '').slice(0, 190),
    client: String(q.client || '').slice(0, 190),
    paper: ['A4', 'A5', 'A3', 'LETTER', 'LEGAL'].includes(q.paper) ? q.paper : 'A4',
    items: q.items.map((i: any) => ({
      name: i.name, quantity: i.quantity,
      unit: String(i.unit || '').slice(0, 20), details: String(i.details || '').slice(0, 1000)
    }))
  };
  const json = JSON.stringify(quote);
  return json.length <= 50000 && encoder.encode(json).length <= 58000 ? quote : null;
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const headers = {
    'Access-Control-Allow-Origin': origins.has(origin) ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type',
    'Access-Control-Allow-Methods': 'POST,HEAD,OPTIONS',
    'Cache-Control': 'no-store', 'Vary': 'Origin'
  };
  const fail = (status: number, error: string) => Response.json({error}, {status, headers});
  if (!origins.has(origin)) return fail(403, 'Origen no permitido.');
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  // Comprobación sin datos personales, sin acceso a las tablas y sin llamadas externas.
  if (req.method === 'HEAD') {
    const configured = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'TURNSTILE_SECRET_KEY']
      .every(name => !!Deno.env.get(name)?.trim());
    return new Response(null, {status: configured ? 204 : 503, headers});
  }
  if (req.method !== 'POST') return fail(405, 'Método no permitido.');
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return fail(415, 'Se requiere JSON.');
  const maxBody = 128 * 1024;
  if (Number(req.headers.get('content-length')) > maxBody) return fail(413, 'Solicitud demasiado grande.');
  try {
    const reader = req.body?.getReader();
    if (!reader) return fail(400, 'Faltan los datos de la consulta.');
    const decoder = new TextDecoder();
    let size = 0, raw = '';
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBody) {
        await reader.cancel();
        return fail(413, 'Solicitud demasiado grande.');
      }
      raw += decoder.decode(value, {stream: true});
    }
    const b = JSON.parse(raw + decoder.decode());
    if (b?.consent !== true || !validText(b.name, 190) || !validText(b.contact, 190)
        || !validText(b.question, 2000) || !validText(b.token, 2048))
      return fail(400, 'Revisa la consulta, el contacto y la verificación.');

    const log = b.transcript ?? [];
    if (!Array.isArray(log) || log.length > 40 || log.some(x =>
      !['user','assistant'].includes(x?.role) || !validText(x?.text, 2000)))
      return fail(400, 'Conversación inválida.');
    // La bandeja solo lee el rol y el texto. Dejar margen para el formato de jsonb.
    const transcript = log.map(({role, text}) => ({role, text}));
    const json = JSON.stringify(transcript);
    if (json.length > 32000 || encoder.encode(json).length > 38000)
      return fail(400, 'Conversación demasiado extensa.');
    const kind = b.kind === 'cotizacion' ? 'cotizacion' : 'chat';
    const quote = kind === 'cotizacion' ? parseQuote(b.quote) : null;
    if (kind === 'cotizacion' && !quote) return fail(400, 'Cotización inválida.');

    const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
    if (!secret) return fail(503, 'Verificación no disponible.');
    const check = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({secret, response: b.token})
    });
    if (!check.ok) return fail(503, 'Verificación no disponible.');
    const verification = await check.json();
    if (verification.success !== true) {
      const codes = Array.isArray(verification['error-codes']) ? verification['error-codes'] : [];
      if (codes.some((code: string) => ['missing-input-secret','invalid-input-secret','internal-error','bad-request'].includes(code)))
        return fail(503, 'Verificación no disponible.');
      if (codes.includes('timeout-or-duplicate')) return fail(403, 'Verificación vencida.');
      return fail(403, 'Verificación antispam inválida.');
    }
    if (verification.hostname !== new URL(origin).hostname) return fail(403, 'Verificación antispam inválida.');

    const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const inquiryId = crypto.randomUUID();
    const {error} = await service.from('inquiries').insert({
      id:inquiryId,
      name: b.name.trim(), contact: b.contact.trim(), question: b.question.trim(),
      consent: true, transcript, kind, quote
    });
    if (error) return fail(503, 'No se pudo registrar la consulta.');
    // El cliente ya tiene su consulta registrada. Un problema con el aviso
    // interno nunca debe inducirle a enviar el formulario dos veces.
    const mobile = sendMobile(service,kind,inquiryId).catch(() => {
      console.warn('No se pudo confirmar uno o más avisos web.');
    });
    try { EdgeRuntime.waitUntil(mobile); } catch { await mobile; }
    if (Deno.env.get('WHATSAPP_NOTIFY_MODE')?.trim() === 'automatic') {
      const task = dispatchAlert(service, {inquiryId}).catch(() => {
        console.warn('Revisar el estado de los avisos de consultas en el panel.');
      });
      try { EdgeRuntime.waitUntil(task); } catch { await task; }
    }
    return Response.json({ok: true}, {headers});
  } catch (error) {
    return error instanceof SyntaxError ? fail(400, 'JSON inválido.') : fail(503, 'Servicio no disponible.');
  }
});
