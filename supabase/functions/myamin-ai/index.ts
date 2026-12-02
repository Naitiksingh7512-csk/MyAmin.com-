import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = new Set([
  "https://myamin.in",
  "https://www.myamin.in",
  "https://naitiksingh7512-csk.github.io",
]);
const corsFor = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

Deno.serve((req: Request) => {
  const cors = corsFor(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  return new Response(
    JSON.stringify({ error: "The My Amin AI service is disabled." }),
    { status: 410, headers: { ...cors, "Content-Type": "application/json" } }
  );
});
