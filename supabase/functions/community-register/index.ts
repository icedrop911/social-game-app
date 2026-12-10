import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

async function hash(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  try {
    const body = await req.json();
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");
    const displayName = String(body.displayName ?? username).trim().slice(0, 50) || username;

    if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) {
      return reply(400, { error: "Username must be 3–24 characters using letters, numbers or underscores." });
    }
    if (password.length < 8 || password.length > 72) {
      return reply(400, { error: "Password must be between 8 and 72 characters." });
    }

    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return reply(500, { error: "Community registration is not configured." });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const forwarded = req.headers.get("cf-connecting-ip")
      || req.headers.get("x-real-ip")
      || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || "unknown";
    const ipHash = await hash(forwarded);

    await admin.from("community_registration_attempts").delete()
      .lt("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

    const { error: attemptError } = await admin.from("community_registration_attempts").insert({ ip_hash: ipHash });
    if (attemptError) return reply(503, { error: "Registration is temporarily unavailable. Please try again." });

    const { count, error: countError } = await admin.from("community_registration_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
    if (countError) return reply(503, { error: "Registration is temporarily unavailable. Please try again." });
    if ((count ?? 0) > 8) return reply(429, { error: "Too many sign-up attempts. Please try again later." });

    const { data: existing, error: lookupError } = await admin.from("community_profiles")
      .select("id").ilike("username", username).maybeSingle();
    if (lookupError) return reply(503, { error: "Could not check that username. Please try again." });
    if (existing) return reply(409, { error: "That username is already taken. Choose another one." });

    const email = username.toLowerCase() + "@members.goodcompany.invalid";
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { username, display_name: displayName },
    });
    if (error || !data.user) {
      const message = error?.message?.toLowerCase().includes("already")
        ? "That username is already taken. Choose another one."
        : "Could not create your account. Please check your details and try again.";
      return reply(error?.message?.toLowerCase().includes("already") ? 409 : 400, { error: message });
    }

    const { data: profile, error: profileError } = await admin.from("community_profiles")
      .select("username").eq("id", data.user.id).maybeSingle();
    if (profileError || profile?.username?.toLowerCase() !== username.toLowerCase()) {
      await admin.auth.admin.deleteUser(data.user.id);
      return reply(409, { error: "That username is already taken. Choose another one." });
    }

    return reply(201, { success: true, username });
  } catch {
    return reply(400, { error: "Invalid registration request." });
  }
});
