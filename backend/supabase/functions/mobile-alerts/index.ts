import {createClient} from 'npm:@supabase/supabase-js@2.49.8';
import {pushEndpoint,subscriptionKeys,pushIdentity,deliverPush} from '../_shared/mobile-push.ts';

const origin = 'https://megaprimeimportaciones.com';
const headers = {
  'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS',
  'Access-Control-Allow-Headers':'authorization,apikey,content-type','Cache-Control':'no-store'
};
const reply = (status:number,data:object) => Response.json(data,{status,headers});
const fail = (status:number,error:string) => reply(status,{error});

async function read(req:Request) {
  const size = 6144, reader = req.body?.getReader();
  if (!reader || Number(req.headers.get('content-length')) > size) return null;
  const bytes = new Uint8Array(size);
  let pos = 0;
  while (true) {
    const {done,value} = await reader.read();
    if (done) break;
    if (pos + value.length > size) { await reader.cancel(); return null; }
    bytes.set(value,pos);
    pos += value.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0,pos)));
}

Deno.serve(async req => {
  if (req.headers.get('origin') !== origin) return fail(403,'Origen no permitido.');
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers});
  if (req.method !== 'POST') return fail(405,'Método no permitido.');
  const authorization = req.headers.get('authorization') || '';
  const invalid = () => fail(401,'Inicia sesión de nuevo.');
  if (!/^Bearer [^\s]+$/i.test(authorization)) return invalid();
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return fail(415,'Se requiere JSON.');
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const auth = {persistSession:false,autoRefreshToken:false};
    const client = createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{
      auth,global:{headers:{Authorization:authorization}}
    });
    const user = await client.auth.getUser(authorization.slice(7));
    const owner = user.data?.user?.id;
    if (user.error || !owner) return invalid();
    const [role,access] = await Promise.all([client.rpc('staff_role'),client.rpc('can_manage',{capability:'manage_inbox'})]);
    if (role.error || role.data !== 'owner' || access.error || access.data !== true)
      return fail(403,'Solo el propietario con acceso a la bandeja puede configurar sus avisos.');

    const input = await read(req);
    const action = input?.action;
    if (!['status','subscribe','unsubscribe','disableAll','test'].includes(action))
      return fail(400,'Acción no válida.');
    const endpoint = action === 'subscribe' ? input.subscription?.endpoint : input.endpoint;
    if (action !== 'disableAll' && !(action === 'status' && endpoint == null) && !pushEndpoint(endpoint))
      return fail(400,'Este servicio de notificaciones no es compatible.');
    const keys = action === 'subscribe' ? await subscriptionKeys(input.subscription?.keys) : null;
    if (action === 'subscribe' && !keys) return fail(400,'Suscripción no válida.');

    const db = createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth});
    const {data,error} = await db.rpc('mp_mobile_devices',{
      p_owner:owner,p_action:action,p_endpoint:action === 'disableAll' ? null : endpoint ?? null,p_keys:keys
    });
    if (error || !data) throw Error();
    if (action === 'status') {
      const {publicKey} = await pushIdentity(db,true);
      return reply(200,{ok:true,publicKey,count:data.count,enabled:data.enabled,last4:data.last4});
    }
    if (!data.ok) {
      if (data.reason === 'retry') return fail(429,'Comprueba que esté activo y espera diez segundos entre pruebas.');
      if (data.reason === 'limit') return fail(409,'Desactiva los avisos de otro dispositivo antes de agregar uno nuevo.');
      return fail(409,'Este navegador ya está vinculado a otra cuenta.');
    }
    if (action === 'test') {
      const identity = await pushIdentity(db);
      if (!await deliverPush(db,data,identity,'test',crypto.randomUUID()))
        return fail(502,'El navegador no aceptó la prueba. Revisa los permisos del sitio.');
    }
    return reply(200,{ok:true});
  } catch (err) {
    return err instanceof SyntaxError ? fail(400,'JSON inválido.') : fail(503,'No se pudo completar la operación de avisos.');
  }
});
