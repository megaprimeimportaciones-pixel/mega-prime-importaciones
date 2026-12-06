import { createClient } from 'npm:@supabase/supabase-js@2.49.8';

const url = Deno.env.get('SUPABASE_URL')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);
const fallbackSite = 'https://megaprimeimportaciones-pixel.github.io/mega-prime-importaciones';
const canonicalSite = 'https://megaprimeimportaciones.com';
const site = (Deno.env.get('SITE_BASE_URL') || canonicalSite).replace(/\/$/, '');
const sites = new Map([[new URL(fallbackSite).origin, fallbackSite], [new URL(site).origin, site], [new URL(canonicalSite).origin, canonicalSite], ['https://www.megaprimeimportaciones.com','https://www.megaprimeimportaciones.com']]);
const mailKey = Deno.env.get('RESEND_API_KEY');
const sender = Deno.env.get('RECOVERY_FROM');

type Account = { id: string | null; email: string | null };
class RequestError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

async function settings(action: string, target: string | null = null, email: string | null = null): Promise<Account> {
  const { data, error } = await service.rpc('preliquidation_account_admin', { action, target, email_address: email });
  if (error || !data) throw new Error('Configuración de acceso no disponible.');
  return data as Account;
}

function getEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RequestError('Ingresa un correo válido.');
  return email;
}

async function recover(email: string, siteBase: string) {
  const account = await settings('recover', null, email);
  if (!account.id || !account.email) return;
  if (!mailKey || !sender) throw new Error('El servicio de correo de Resend no está configurado.');
  const { data, error } = await service.auth.admin.generateLink({ type: 'recovery', email: account.email });
  if (error || data?.user?.id !== account.id || !data.properties?.hashed_token) throw new Error('No se pudo generar el enlace.');
  const link = siteBase + '/preliquidacion.html#recovery_token=' + encodeURIComponent(data.properties.hashed_token);
  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: 'Bearer ' + mailKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: sender, to: account.email, subject: 'Recupera tu acceso a la calculadora · Mega Prime',
      text: 'Abre este enlace para establecer una nueva contraseña de la calculadora de Mega Prime.\n\n' +
        link + '\n\nSi no solicitaste el cambio, puedes ignorar este mensaje.',
    }),
  });
  if (!sent.ok) throw new Error('El servicio de correo rechazó el envío.');
}

Deno.serve(async request => {
  const origin = request.headers.get('Origin') || '';
  const siteBase = sites.get(origin);
  const headers = {
    'Access-Control-Allow-Origin': siteBase ? origin : 'null',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type',
    'Cache-Control': 'no-store', 'Content-Type': 'application/json', 'Vary': 'Origin',
  };
  const reply = (body: object, status = 200) => new Response(JSON.stringify(body), { headers, status });
  if (!siteBase) return reply({ error: 'Origen no autorizado.' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
  if (request.method !== 'POST') return reply({ error: 'Método no autorizado.' }, 405);
  try {
    const raw = await request.text();
    if (raw.length > 2048) throw new RequestError('La solicitud es demasiado larga.');
    let body;
    try { body = JSON.parse(raw); } catch { throw new RequestError('Solicitud inválida.'); }
    if (body?.action === 'recover') {
      const captcha = typeof body.captcha === 'string' ? body.captcha : '';
      const secret = Deno.env.get('TURNSTILE_SECRET_KEY') || '';
      if (!secret || !captcha) throw new RequestError('Completa la verificación de seguridad.', 403);
      const verificationResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret, response: captcha }),
      });
      const verification = await verificationResponse.json();
      if (!verification.success || verification.hostname !== new URL(origin).hostname) {
        throw new RequestError('La verificación de seguridad no fue válida. Intenta nuevamente.', 403);
      }
      try { await recover(getEmail(body.email), siteBase); }
      catch (error) {
        if (error instanceof RequestError) throw error;
        console.error('Falló el envío de recuperación de preliquidación.');
      }
      return reply({ ok: true });
    }

    const token = request.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if (!token) throw new RequestError('Inicia sesión en el panel.', 401);
    const scoped = createClient(url, anonKey, {
      ...options, global: { headers: { Authorization: 'Bearer ' + token } },
    });
    const { data: { user }, error: authError } = await scoped.auth.getUser(token);
    if (authError || !user) throw new RequestError('La sesión del panel expiró.', 401);
    const { data: owner, error: ownerError } = await scoped.rpc('preliquidation_owner_access');
    if (ownerError || owner !== true) throw new RequestError('Acceso reservado al administrador principal.', 403);

    const existing = await settings('status');
    if (body?.action === 'status') return reply({ ok: true, email: existing.email });
    if (body?.action !== 'create' && body?.action !== 'password') throw new RequestError('Operación no válida.');
    const password = body.password;
    if (typeof password !== 'string' || password.length < 16 || password.length > 128 || password !== body.confirmation) {
      throw new RequestError('La contraseña debe tener 16 a 128 caracteres y coincidir con su confirmación.');
    }
    if (body.action === 'password') {
      if (!existing.id) throw new RequestError('Crea primero la cuenta de la calculadora.');
      const { error } = await service.auth.admin.updateUserById(existing.id, { password });
      if (error) throw new RequestError(error.message);
      await settings('revoke', existing.id);
      return reply({ ok: true, email: existing.email });
    }

    if (existing.id) throw new RequestError('La cuenta ya existe. Puedes cambiar su contraseña.', 409);
    const email = getEmail(body.email);
    const { data: created, error: createError } = await service.auth.admin.createUser({
      email, password, email_confirm: true, app_metadata: { mega_prime_preliquidation: true },
    });
    if (createError || !created.user) throw new RequestError('No se pudo crear la cuenta. Usa un correo distinto al de los usuarios existentes.');
    const id = created.user.id;
    const assignment = await settings('activate', id).catch(() => settings('activate', id));
    if (assignment.id !== id) {
      await service.auth.admin.deleteUser(id);
      throw new RequestError('La cuenta ya fue configurada desde otra sesión.', 409);
    }
    return reply({ ok: true, email: assignment.email });
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: error.message }, error.status);
    console.error('Operación de preliquidación no completada.');
    return reply({ error: 'No se pudo completar la operación. Intenta nuevamente.' }, 503);
  }
});