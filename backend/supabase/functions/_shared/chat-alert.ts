import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.8';

const env = (name: string) => Deno.env.get(name)?.trim() || '';
export const isUUID = (id: unknown): id is string =>
  typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export const isMessageId = (id: unknown): id is string =>
  typeof id === 'string' && /^wamid\.[A-Za-z0-9+/=_-]{1,500}$/.test(id);

export function settings() {
  const mode = env('WHATSAPP_NOTIFY_MODE');
  const phone = env('WHATSAPP_NOTIFY_TO');
  const token = env('WHATSAPP_TOKEN');
  const sender = env('WHATSAPP_PHONE_ID');
  const version = env('META_GRAPH_VERSION') || 'v25.0';
  const name = env('WHATSAPP_NOTIFY_TEMPLATE');
  const language = env('WHATSAPP_NOTIFY_LANGUAGE') || 'es';
  const appSecret = env('WHATSAPP_APP_SECRET');
  const verifyToken = env('WHATSAPP_VERIFY_TOKEN');
  const configured = !!(token && appSecret && verifyToken && appSecret !== verifyToken &&
    /^\+[1-9]\d{7,14}$/.test(phone) && /^\d{5,30}$/.test(sender) &&
    /^v\d{1,3}\.\d+$/.test(version) && /^[a-z0-9_]{1,512}$/.test(name) &&
    /^[a-z]{2,3}(_[A-Z]{2})?$/.test(language));
  return {mode,phone,token,sender,version,name,language,appSecret,verifyToken,configured};
}

type Alert = {inquiryId: string} | {noticeId: string, ownerId: string};

export async function dispatchAlert(db: SupabaseClient, alert: Alert) {
  const cfg = settings();
  const auto = 'inquiryId' in alert;
  if (!cfg.configured || !(cfg.mode === 'automatic' || (!auto && cfg.mode === 'manual'))) return 'disabled';
  if (auto ? !isUUID(alert.inquiryId) : !isUUID(alert.noticeId) || !isUUID(alert.ownerId)) return 'invalid';
  const {data: id, error} = await db.rpc('claim_owner_chat_alert', {
    p_phone:cfg.phone, p_inquiry:auto ? alert.inquiryId : null,
    p_notice:auto ? null : alert.noticeId, p_owner:auto ? null : alert.ownerId
  });
  if (error) throw Error('No se pudo reservar el aviso.');
  if (!isUUID(id)) return 'skipped';

  // Una única solicitud. Ante un corte, esperar el webhook sin duplicar el envío.
  let result: {status:string, error:string|null, provider_id?:string} =
    {status:'incierto',error:'Falta confirmación de Meta'};
  try {
    const res = await fetch('https://graph.facebook.com/'+cfg.version+'/'+cfg.sender+'/messages', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
      headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},
      body:JSON.stringify({
        messaging_product:'whatsapp', to:cfg.phone.slice(1), type:'template',
        biz_opaque_callback_data:'mp-chat:'+id,
        template:{name:cfg.name,language:{code:cfg.language}}
      })
    });
    const data = await res.json();
    const wamid = data?.messages?.[0]?.id;
    if (res.ok && isMessageId(wamid)) {
      result = {status:'enviado',provider_id:wamid,error:null};
    } else if (res.status >= 400 && res.status < 500 && data?.error) {
      const code = Number.isInteger(data.error.code) ? data.error.code : res.status;
      result = {status:'fallido',error:'Meta '+code};
    }
  } catch { /* La falta de respuesta no prueba que el envío haya fallado. */ }
  // Un evento firmado puede haberse adelantado a la respuesta HTTP.
  const saved = await db.from('chat_notifications').update(result).eq('id',id)
    .eq('status','procesando').is('provider_id',null).is('delivered_at',null);
  if (saved.error) throw Error('No se pudo guardar el estado.');
  return result.status;
}
