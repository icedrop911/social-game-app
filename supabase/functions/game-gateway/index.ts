import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const allowedOrigins = new Set([
  "https://good-company-orcin.vercel.app",
  "https://good-company-git-security-backend-hardening-trivas.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

const publishableKeys = (() => {
  try {
    return Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"));
  } catch {
    return [];
  }
})();
const acceptedApiKeys = new Set([
  Deno.env.get("SUPABASE_ANON_KEY"),
  ...publishableKeys,
].filter((value): value is string => typeof value === "string" && value.length > 0));

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin ?? "https://good-company-orcin.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const limits: Record<string, [string, number, number]> = {
  verify_game_age: ["age_check", 5, 3600],
  create_game_room: ["room_create", 8, 600],
  join_game_room: ["room_join", 30, 300],
  get_room_snapshot: ["room_snapshot", 180, 60],
  expire_stale_game_rooms: ["room_cleanup", 3, 60],
};

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && !allowedOrigins.has(origin) && !/^https:\/\/good-company-[a-z0-9-]+-trivas\.vercel\.app$/.test(origin)) {
    return json({ data: null, error: "Origin not allowed" }, 403, origin);
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ data: null, error: "Method not allowed" }, 405, origin);

  const apiKey = req.headers.get("apikey");
  if (!apiKey || !acceptedApiKeys.has(apiKey)) {
    return json({ data: null, error: "Invalid API key" }, 401, origin);
  }

  // Supabase's edge gateway supplies Cloudflare's client-IP header. Never trust a
  // browser-supplied client_id as a substitute for the network identity.
  const clientIp = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip");
  if (!clientIp || clientIp.length > 64) {
    return json({ data: null, error: "Client network identity unavailable" }, 503, origin);
  }

  let body: { rpc?: string; args?: Record<string, unknown> };
  try {
    const raw = await req.text();
    if (raw.length > 16_384) return json({ data: null, error: "Request too large" }, 413, origin);
    body = JSON.parse(raw);
  } catch {
    return json({ data: null, error: "Invalid JSON body" }, 400, origin);
  }

  const rpc = body.rpc;
  const args = body.args ?? {};
  if (!rpc || !Object.hasOwn(limits, rpc) && rpc !== "game_room_action") {
    return json({ data: null, error: "RPC is not allowed through this gateway" }, 400, origin);
  }
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    return json({ data: null, error: "Invalid RPC arguments" }, 400, origin);
  }

  let [action, maximum, seconds] = limits[rpc] ?? ["game_action", 60, 60];
  if (rpc === "game_room_action") {
    const actionName = typeof args.p_action === "string" ? args.p_action : "";
    if (actionName === "report") [action, maximum, seconds] = ["prompt_report_ip", 5, 3600];
    else if (actionName === "vote") [action, maximum, seconds] = ["game_vote_ip", 90, 60];
  }

  const actorHash = await sha256(clientIp);
  const { error: limitError } = await admin.rpc("enforce_game_ip_rate_limit", {
    p_action: action,
    p_actor_hash: actorHash,
    p_max_events: maximum,
    p_window_seconds: seconds,
  });
  if (limitError) {
    const limited = /too many requests/i.test(limitError.message);
    return json({ data: null, error: limited ? "Too many requests. Please wait and try again." : "Game protection is temporarily unavailable." }, limited ? 429 : 503, origin);
  }

  const { data, error } = await admin.rpc(rpc, args);
  if (error) return json({ data: null, error: error.message }, 200, origin);
  return json({ data, error: null }, 200, origin);
});
