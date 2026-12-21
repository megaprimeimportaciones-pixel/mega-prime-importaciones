import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.8';
import { dispatchAlert, isUUID, isMessageId, settings } from '../_shared/chat-alert.ts';

const store = 'https://megaprimeimportaciones.com';
const baseURL = Deno.env.get('SUPABASE_URL')!;
const service = () => createClient(baseURL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  {auth:{persistSession:false,autoRefreshToken:false}});
const encoder = new TextEncoder();
const cors = {
  'Access-Control-Allow-Origin':store, 'Access-Control-Allow-Methods':'POST,OPTIONS',
  'Access-Control-Allow-Headers':'authorization,apikey,content-type', 'Cache-Control':'no-store'
};
const reply = (status:number, result:object) => Response.json(result,{status,headers:cors});

async function readBytes(req:Request, limit:number) {
  if (Number(req.headers.get('content-length')) > limit || !req.body) return null;
  const reader = req.body.getReader();
  const pieces:Uint8Array[] = [];
  let size = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); return null; }
    pieces.push(value);
  }
  const body = new Uint8Array(size);
  let pos = 0;
  for (const piece of pieces) {body.set(piece,pos);pos += piece.byteLength;}
  return body;
}

// Webhooks de Meta. La firma cubre los bytes exactos recibidos antes de leer JSON.
async function authentic(signature:string, raw:Uint8Array, secret:string) {
  if (!secret || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false;
  const mac = Uint8Array.from(signature.slice(7).match(/../g)!, pair => parseInt(pair,16));
  const key = await crypto.subtle.importKey('raw',encoder.encode(secret),
    {name:'HMAC',hash:'SHA-256'},false,['verify']);
  return crypto.subtle.verify('HMAC',key,mac,raw);
}

async function recordEvent(db:SupabaseClient, event:any) {
  if (!isMessageId(event?.id) || !/^[1-9]\d{7,14}$/.test(event.recipient_id) ||
      !['delivered','read','sent','failed'].includes(event.status)) return;
  const delivered = event.status === 'delivered' || event.status === 'read';
  const failed = event.status === 'failed';
  const code = event.errors?.[0]?.code;
  const callback = String(event.biz_opaque_callback_data || '');
  const notice = callback.startsWith('mp-chat:') ? callback.slice(8) : null;
  const update = {
    provider_id:event.id, status:failed ? 'fallido' : 'enviado',
    // Nunca copiar al historial el texto libre ni los datos del destinatario de Meta.
    error:failed ? (Number.isInteger(code) && code > 0 && code <= 99999999
      ? 'Meta '+code : 'Meta no pudo entregar el aviso') : null,
    ...(delivered ? {delivered_at:new Date().toISOString()} : {})
  };
  // No retroceder al recibir eventos duplicados o en desorden.
  let query = db.from('chat_notifications').update(update)
    .eq('phone','+'+event.recipient_id).is('delivered_at',null)
    .in('status',delivered ? ['enviado','incierto','procesando','fallido'] : ['enviado','incierto','procesando']);
  if (isUUID(notice)) {
    // El identificador propio también permite conciliar una respuesta HTTP perdida.
    query = query.eq('id',notice).or('provider_id.is.null,provider_id.eq.'+event.id);
  } else query = query.eq('provider_id',event.id);
  const {error} = await query;
  if (error) throw Error('Error de registro');
}

async function webhook(req:Request, signature:string) {
  const cfg = settings();
  if (!cfg.appSecret || !cfg.sender) return new Response(null,{status:403});
  const raw = await readBytes(req,3*1024*1024);
  if (!raw) return new Response(null,{status:413});
  if (!await authentic(signature,raw,cfg.appSecret)) return new Response(null,{status:403});
  const payload = JSON.parse(new TextDecoder().decode(raw));
  if (payload?.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry))
    return new Response(null,{status:400});
  const db = service();
  for (const entry of payload.entry) {
    for (const change of entry?.changes || []) {
      const value = change?.value;
      if (change?.field !== 'messages' || value?.metadata?.phone_number_id !== cfg.sender ||
          !Array.isArray(value.statuses)) continue;
      for (const event of value.statuses) await recordEvent(db,event);
    }
  }
  return new Response('OK',{status:200});
}

async function dashboard(req:Request) {
  const auth = req.headers.get('authorization') || '';
  const invalid = () => reply(401,{error:'Inicia sesión de nuevo.'});
  if (!/^Bearer [^\s]+$/i.test(auth)) return invalid();
  const client = createClient(baseURL,Deno.env.get('SUPABASE_ANON_KEY')!, {
    global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}
  });
  const session = await client.auth.getUser(auth.slice(7));
  const uid = session.data?.user?.id;
  if (session.error || !isUUID(uid)) return invalid();
  const role = await client.rpc('staff_role');
  const permission = await client.rpc('can_manage',{capability:'manage_inbox'});
  if (role.error || !role.data || permission.error || permission.data !== true)
    return reply(403,{error:'Sin permiso para la bandeja.'});
  const raw = await readBytes(req,1024);
  if (!raw) return reply(400,{error:'Revisa la solicitud.'});
  const input = JSON.parse(new TextDecoder().decode(raw));
  if (!['status','send'].includes(input?.action)) return reply(400,{error:'Acción no válida.'});
  const target = await client.from('notification_targets').select('phone,enabled,consent_at')
    .eq('user_id',uid).maybeSingle();
  if (target.error) return reply(503,{error:'No se pudo consultar el destino.'});
  const cfg = settings(), phone = target.data?.phone;
  const enabled = !!(target.data?.enabled && target.data.consent_at);
  const owner = role.data === 'owner';
  const matches = !!phone && phone === cfg.phone;
  const configured = cfg.configured && owner && matches;
  const automatic = configured && enabled && cfg.mode === 'automatic';
  const canDispatch = enabled && configured && (cfg.mode === 'manual' || automatic);
  const recent = (countPending = false) => client.from('chat_notifications')
    .select('id,created_at,status,claimed_at,delivered_at,error', countPending ? {count:'exact'} : {})
    .eq('user_id',uid).eq('phone',phone).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1);
  const [jobs,pending] = await Promise.all([
    phone ? recent().maybeSingle() : null,
    (canDispatch || (owner && phone && input.action === 'status')) ? recent(input.action === 'status')
      .eq('status','pendiente').is('claimed_at',null).is('provider_id',null)
      .is('delivered_at',null).maybeSingle() : null
  ]);
  if (jobs?.error || pending?.error) return reply(503,{error:'No se pudo consultar el estado.'});
  const last = jobs?.data, ready = pending?.data;
  const canSend = !!(canDispatch && ready);
  if (input.action === 'send') {
    if (!canSend || !isUUID(input.id) || ready?.id !== input.id)
      return reply(409,{error:'Este aviso no está disponible para envío.'});
    const result = await dispatchAlert(service(),{ownerId:uid,noticeId:input.id});
    return reply(result === 'enviado' ? 200 : 409,{status:result});
  }
  const stale = last?.status === 'procesando' && Date.parse(last.claimed_at) < Date.now()-300000;
  const code = last?.status === 'fallido' && /^Meta [1-9]\d{0,7}$/.test(last.error)
    ? Number(last.error.slice(5)) : null;
  // Solo se comprueba la configuración local. Nunca se consulta a Meta desde el panel.
  const diagnostics = owner ? {
    mode:cfg.mode === 'automatic' || cfg.mode === 'manual' ? cfg.mode : 'off',
    pendingCount:phone ? pending?.count ?? null : null,
    destination:!cfg.phone ? 'missing' : matches ? 'match' : 'mismatch',
    sender:!!cfg.sender, token:!!cfg.token, template:!!cfg.name,
    webhook:!!(cfg.appSecret && cfg.verifyToken && cfg.appSecret !== cfg.verifyToken),
    errorCode:code
  } : undefined;
  return reply(200,{
    enabled, last4:phone?.slice(-4) || null, configured, automatic, canSend, diagnostics,
    pending:canSend ? {id:ready.id,created_at:ready.created_at} : null,
    latest:last ? {id:last.id, created_at:last.created_at, status:stale?'incierto':last.status,
      delivered_at:last.delivered_at} : null
  });
}

Deno.serve(async req => {
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams;
      const token = settings().verifyToken, challenge = q.get('hub.challenge');
      if (!token || q.get('hub.mode') !== 'subscribe' || q.get('hub.verify_token') !== token ||
          !challenge || challenge.length > 256) return new Response(null,{status:403});
      return new Response(challenge,{headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}});
    }
    const origin = req.headers.get('origin');
    if (req.method === 'OPTIONS' && origin === store) return new Response(null,{status:204,headers:cors});
    if (req.method !== 'POST') return new Response(null,{status:405});
    const signature = req.headers.get('x-hub-signature-256');
    if (signature !== null) return await webhook(req,signature);
    if (origin !== store) return new Response(null,{status:403});
    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return reply(415,{error:'Se requiere JSON.'});
    return await dashboard(req);
  } catch (error) {
    return reply(error instanceof SyntaxError ? 400 : 503,{error:'No se pudo procesar la solicitud.'});
  }
});
