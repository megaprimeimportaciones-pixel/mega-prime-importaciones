// Solo la tarea programada presenta el secreto de Vault. El solicitante no
// elige el depósito ni las rutas que se retiran.
const origin = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const headers = new Headers({ 'Content-Type': 'application/json', apikey: key ?? '' });
if (key?.startsWith('eyJ')) headers.set('Authorization', 'Bearer ' + key);
const validPath = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/[a-f0-9]{64}$/;
const reply = (status: number, data: Record<string, unknown>) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return reply(405, { ok: false });
  const token = request.headers.get('x-mpi-retention-token') ?? '';
  if (token.length < 32 || token.length > 256) return reply(401, { ok: false });
  if (!origin || !key) return reply(503, { ok: false });
  const deadline = Date.now() + 45000;
  async function call(path: string, body: object, method = 'POST') {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('timeout');
    const response = await fetch(origin + path, {
      method, headers, body: JSON.stringify(body), redirect: 'error',
      signal: AbortSignal.timeout(Math.min(12000, remaining))
    });
    if (!response.ok) throw new Error('request');
    return response.json();
  }
  let expired = 0, requested = 0, deleted = 0;
  try {
    const verified = await call('/rest/v1/rpc/verify_storage_retention_secret', { p_token: token });
    if (verified !== true) return reply(401, { ok: false });

    // La transacción ha bloqueado las rutas para impedir que otro dispositivo
    // vuelva a asociarlas a un borrador durante el borrado físico.
    const result = await call('/rest/v1/rpc/panel_draft_cleanup', {});
    if (!Array.isArray(result?.paths) || !Number.isSafeInteger(result.expired) ||
        result.expired < 0 || !result.paths.every((path: unknown) =>
          typeof path === 'string' && validPath.test(path))) throw new Error('paths');
    const paths = [...new Set<string>(result.paths)];
    expired = result.expired;
    requested = paths.length;
    for (let i = 0; i < paths.length; i += 100) {
      const prefixes = paths.slice(i, i + 100);
      const removed = await call('/storage/v1/object/panel-drafts', { prefixes }, 'DELETE');
      if (!Array.isArray(removed)) throw new Error('storage');
      const confirmed = new Set(removed.map(row => row?.name));
      deleted += prefixes.filter(name => confirmed.has(name)).length;
    }
  } catch {
    // La próxima ejecución revisará las reservas que siguen pendientes.
    return reply(502, { ok: false, expired, deleted, failed: requested - deleted });
  }
  const failed = requested - deleted;
  return reply(failed ? 502 : 200, { ok: !failed, expired, deleted, failed });
});
