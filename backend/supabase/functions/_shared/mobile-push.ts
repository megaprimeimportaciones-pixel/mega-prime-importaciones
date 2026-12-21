import { buildPushHTTPRequest } from 'npm:@pushforge/builder@2.0.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.8';

type Device = {id:string,endpoint:string,keys:{auth:string,p256dh:string}};
type Keys = {publicKey:string,privateJWK:JsonWebKey};
type Kind = 'chat'|'cotizacion'|'test';

// Los datos del navegador no pueden convertir el servicio de avisos en un proxy.
export function pushEndpoint(value:unknown): value is string {
  return typeof value === 'string' && value.length <= 1800 &&
    /^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)|updates\.push\.services\.mozilla\.com\/wpush\/v[12]|web\.push\.apple\.com)\/[A-Za-z0-9_:=.-]{20,}$/.test(value);
}

export async function subscriptionKeys(input:any) {
  const auth = input?.auth, p256dh = input?.p256dh;
  if (typeof auth !== 'string' || !/^[\w-]{22}$/.test(auth) ||
      typeof p256dh !== 'string' || !/^B[\w-]{86}$/.test(p256dh)) return null;
  try {
    const binary = atob(p256dh.replace(/-/g,'+').replace(/_/g,'/')+'=');
    const raw = Uint8Array.from(binary, c=>c.charCodeAt(0));
    await crypto.subtle.importKey('raw',raw,{name:'ECDH',namedCurve:'P-256'},false,[]);
    return {auth,p256dh};
  } catch {return null;}
}

export async function pushIdentity(db:SupabaseClient, initialize=false):Promise<Keys> {
  let result = await db.rpc('mp_mobile_keys');
  if (!result.error && !result.data && initialize) {
    const key = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    const privateJWK = await crypto.subtle.exportKey('jwk',key.privateKey);
    const raw = await crypto.subtle.exportKey('raw',key.publicKey);
    const publicKey = btoa(String.fromCharCode(...new Uint8Array(raw)))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    result = await db.rpc('mp_mobile_keys',{p_candidate:{publicKey,privateJWK}});
  }
  if (result.error || !result.data?.publicKey || !result.data?.privateJWK?.d)
    throw Error('Identidad no disponible');
  return result.data;
}

export async function deliverPush(db:SupabaseClient,device:Device,identity:Keys,kind:Kind,id:string) {
  if (!pushEndpoint(device.endpoint)) return false;
  const subscription = {endpoint:device.endpoint,keys:device.keys};
  const {endpoint,headers,body} = await buildPushHTTPRequest({
    privateJWK: identity.privateJWK,
    subscription,
    message: {
      payload: {kind,id},
      adminContact:'https://megaprimeimportaciones.com',
      options:{ttl:kind === 'test' ? 60 : 14400,urgency:'high'}
    }
  });
  if (endpoint !== device.endpoint) return false;
  const res = await fetch(endpoint,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(8000)});
  await res.body?.cancel().catch(()=>{});
  if (res.status === 404 || res.status === 410)
    await db.rpc('mp_mobile_devices',{p_action:'expired',p_stale_id:device.id});
  return res.ok;
}

// Los enlaces a WhatsApp y los borradores del carrito no pasan por este flujo.
export async function sendMobile(db:SupabaseClient,kind:'chat'|'cotizacion',id:string) {
  const {data,error} = await db.rpc('mp_mobile_devices',{p_action:'recipients'});
  if (error || !Array.isArray(data)) throw Error('Destinos no disponibles');
  if (!data.length) return;
  const identity = await pushIdentity(db);
  const sent = await Promise.allSettled(data.map(device=>deliverPush(db,device,identity,kind,id)));
  if (sent.some(r=>r.status==='rejected'|| !r.value)) throw Error('Aviso no aceptado');
}
