import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function listAllMedia(prefix = "", depth = 0): Promise<any[]> {
  if (depth > 5) return [];
  const output: any[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from("media").list(prefix, {
      limit: 1000, offset, sortBy: { column: "name", order: "asc" }
    });
    if (error) throw new Error("Storage listing failed: " + error.message);
    const page = data || [];
    for (const item of page) {
      const path = prefix ? prefix + "/" + item.name : item.name;
      if (item.id) {
        output.push({ name: path, created_at: item.created_at || null, updated_at: item.updated_at || null, last_accessed_at: item.last_accessed_at || null, metadata: item.metadata || {} });
      } else {
        output.push(...await listAllMedia(path, depth + 1));
      }
    }
    if (page.length < 1000) break;
  }
  return output;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const token = req.headers.get("x-mpi-retention-token") || "";
  if (!token || token.length < 32) return json({ error: "Unauthorized" }, 401);
  const { data: allowed, error: authError } = await admin.rpc("verify_storage_retention_secret", { p_token: token });
  if (authError || allowed !== true) return json({ error: "Unauthorized" }, 401);

  const started = new Date();
  const cutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
  let scanned = 0, referenced = 0, deleted = 0, failed = 0, bytes = 0;
  const failures: string[] = [];

  let objects: any[];
  try { objects = await listAllMedia(); }
  catch (error) { return json({ error: String(error) }, 500); }

  const candidates = objects.filter(o => {
    const activityDates = [o.created_at, o.updated_at, o.last_accessed_at]
      .map(value => value ? Date.parse(value) : NaN)
      .filter(Number.isFinite);
    return activityDates.length > 0 && Math.max(...activityDates) < cutoffMs;
  });
  scanned = objects.length;
  const candidateCount = candidates.length;

  for (let i = 0; i < candidates.length; i += 500) {
    const batch = candidates.slice(i, i + 500);
    const names = batch.map(o => o.name);
    const { data: referencedNames, error: refError } = await admin.rpc("find_referenced_storage_objects", { p_object_names: names });
    if (refError) return json({ error: "Reference check failed", detail: refError.message }, 500);
    const protectedNames = new Set<string>(referencedNames || []);
    referenced += batch.filter(o => protectedNames.has(o.name)).length;
    const safe = batch.filter(o => !protectedNames.has(o.name));

    for (let j = 0; j < safe.length; j += 100) {
      const chunk = safe.slice(j, j + 100);
      const { data: removed, error: removeError } = await admin.storage.from("media").remove(chunk.map(o => o.name));
      if (removeError) {
        failed += chunk.length;
        failures.push(removeError.message.slice(0, 300));
        continue;
      }
      const removedNames = new Set((removed || []).map((o: any) => o.name));
      for (const item of chunk) {
        if (removedNames.has(item.name)) {
          deleted++;
          bytes += Number(item.metadata?.size || 0);
        } else {
          failed++;
        }
      }
    }
  }

  const { data: storageUsage, error: storageUsageError } = await admin.rpc("get_storage_usage_summary");
  if (storageUsageError) failures.push("Storage usage monitor: " + storageUsageError.message.slice(0, 240));

  const finished = new Date();
  const { error: logError } = await admin.rpc("record_storage_retention_run", {
    p_started_at: started.toISOString(), p_finished_at: finished.toISOString(),
    p_scanned: scanned, p_referenced: referenced, p_deleted: deleted,
    p_failed: failed, p_bytes: bytes,
    p_details: {
      cutoff: new Date(cutoffMs).toISOString(),
      grace_days: 30,
      candidate_objects: candidateCount,
      storage_usage: storageUsage || null,
      failures
    }
  });
  if (logError) console.error("retention log insert failed", logError.message);

  return json({
    ok: true,
    policy: { bucket: "media", grace_days: 30, excluded_bucket: "preliquidacion-privada" },
    scanned_objects: scanned,
    candidate_objects: candidateCount,
    retained_referenced: referenced,
    deleted_objects: deleted,
    failed_objects: failed,
    bytes_reclaimed: bytes,
    storage_usage: storageUsage || null
  });
});