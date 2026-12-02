import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.105.0";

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

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const cors = corsFor(origin);
  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return reply({ error: "Sign in required" }, 401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const callerClient = createClient(url, anon, { auth: { persistSession: false } });
  const root = createClient(url, service, { auth: { persistSession: false } });
  const { data: auth, error: authError } = await callerClient.auth.getUser(jwt);
  if (authError || !auth.user) return reply({ error: "Valid sign-in required" }, 401);
  const user = auth.user;
  const { data: profile } = await root.from("user_profiles").select("account_status").eq("id", user.id).maybeSingle();
  const { data: aminProfile } = await root.from("amin_profiles").select("account_status,video_call_enabled,approval_status").eq("user_id", user.id).maybeSingle();
  if (profile?.account_status === "blocked" || profile?.account_status === "deleted" ||
      aminProfile?.account_status === "blocked" || aminProfile?.account_status === "deleted") {
    return reply({ error: "This account is blocked or inactive." }, 403);
  }
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const action = String(body.action || "");
  if (action === "start") {
    const bookingId = String(body.booking_id || "");
    const callType = String(body.call_type || "audio");
    if (!bookingId || !["audio", "video"].includes(callType)) return reply({ error: "A valid booking and call type are required." }, 400);
    const { data: booking, error: bookingError } = await root.from("bookings")
      .select("id,customer_user_id,amin_user_id,status").eq("id", bookingId).maybeSingle();
    if (bookingError) return reply({ error: bookingError.message }, 400);
    if (!booking || !booking.amin_user_id || booking.status === "cancelled") return reply({ error: "This booking is not assigned to an available Amin." }, 404);
    if (user.id !== booking.customer_user_id && user.id !== booking.amin_user_id) return reply({ error: "Only this booking's customer or Amin can call." }, 403);
    const calleeId = user.id === booking.customer_user_id ? booking.amin_user_id : booking.customer_user_id;
    const { data: calleeProfile } = await root.from("user_profiles").select("account_status").eq("id", calleeId).maybeSingle();
    const { data: calleeAmin } = await root.from("amin_profiles").select("account_status,video_call_enabled,approval_status").eq("user_id", calleeId).maybeSingle();
    if (calleeProfile?.account_status === "blocked" || calleeProfile?.account_status === "deleted" || calleeAmin?.account_status === "blocked" || calleeAmin?.account_status === "deleted" || (calleeAmin && calleeAmin.approval_status !== "approved")) {
      return reply({ error: "The other account is not available for calls." }, 403);
    }
    if (callType === "video" && (aminProfile?.video_call_enabled !== true && calleeAmin?.video_call_enabled !== true)) {
      return reply({ error: "Video calls are disabled by this Amin. Audio calling is still available." }, 403);
    }
    const { data: active } = await root.from("booking_calls").select("id,status")
      .eq("booking_id", bookingId).in("status", ["requested", "accepted"]).limit(1).maybeSingle();
    if (active) return reply({ error: "There is already an active call request for this booking.", call: active }, 409);
    const { data: call, error } = await root.from("booking_calls").insert({
      booking_id: bookingId, caller_user_id: user.id, callee_user_id: calleeId,
      call_type: callType, status: "requested"
    }).select("*").single();
    if (error) return reply({ error: error.message }, 400);
    await root.from("notifications").insert({
      user_id: calleeId, title: callType === "video" ? "Incoming video call request" : "Incoming audio call request",
      body: "A participant in booking " + bookingId + " is requesting a call.",
      notification_type: "booking_call", related_table: "booking_calls", related_id: call.id
    });
    return reply({ success: true, call }, 201);
  }
  const callId = String(body.call_id || "");
  if (!callId) return reply({ error: "Call ID is required." }, 400);
  const { data: call, error: callError } = await root.from("booking_calls").select("*").eq("id", callId).maybeSingle();
  if (callError) return reply({ error: callError.message }, 400);
  if (!call || (call.caller_user_id !== user.id && call.callee_user_id !== user.id)) return reply({ error: "Call not found for this account." }, 404);
  if (action === "accept") {
    if (call.callee_user_id !== user.id || call.status !== "requested") return reply({ error: "Only the invited participant can accept this request." }, 403);
    if (call.call_type === "video") {
      const { data: amin } = await root.from("amin_profiles").select("video_call_enabled").eq("user_id", call.callee_user_id).maybeSingle();
      const { data: aminCaller } = await root.from("amin_profiles").select("video_call_enabled").eq("user_id", call.caller_user_id).maybeSingle();
      if (amin?.video_call_enabled !== true && aminCaller?.video_call_enabled !== true) return reply({ error: "Amin has not enabled video calls." }, 403);
    }
    const { data: updated, error } = await root.from("booking_calls").update({ status: "accepted", accepted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", callId).eq("status", "requested").select("*").single();
    if (error) return reply({ error: error.message }, 400);
    return reply({ success: true, call: updated });
  }
  if (action === "reject" || action === "end") {
    if (action === "reject" && (call.callee_user_id !== user.id || call.status !== "requested")) return reply({ error: "Only the invited participant can decline a request." }, 403);
    const { data: updated, error } = await root.from("booking_calls").update({ status: action === "reject" ? "rejected" : "ended", ended_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", callId).select("*").single();
    if (error) return reply({ error: error.message }, 400);
    return reply({ success: true, call: updated });
  }
  return reply({ error: "Unknown action." }, 400);
});