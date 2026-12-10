import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Endpoint heredado retirado. La Calculadora Premium usa Supabase Auth y staff_role().
Deno.serve(() => new Response(JSON.stringify({
  error: "legacy_calculator_retired",
  message: "El acceso de la calculadora anterior fue retirado. Utiliza la Calculadora Premium de Mega Prime."
}), {
  status: 410,
  headers: {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
}));
