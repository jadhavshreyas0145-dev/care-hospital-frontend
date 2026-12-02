// Helpers used by every server function: replies, CORS, database clients, Razorpay calls.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { clientIp, publicError, sha256Hex } from "./logic.ts";

export function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`CONFIG_MISSING_${name}`);
  return v;
}

const allowed = () => (Deno.env.get("ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const ok = allowed().includes(origin);
  return {
    ...(ok ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "600",
  };
}

const SECURE = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export function ok(req: Request, message: string, data: unknown = {}, status = 200): Response {
  return new Response(JSON.stringify({ success: true, message, data }), { status, headers: { ...SECURE, ...cors(req) } });
}

export function fail(req: Request, status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ success: false, message, error: { code } }), { status, headers: { ...SECURE, ...cors(req) } });
}

// turns any thrown error into a safe reply; details stay in the server log, without personal data
export function failFrom(req: Request, e: unknown, where: string): Response {
  const p = publicError(e);
  if (p.code === "SERVER_ERROR") console.error(where, String((e as Error)?.message ?? e).slice(0, 300));
  const status = p.code === "SERVER_ERROR" ? 500 : p.code.startsWith("CONFIG_MISSING") ? 503 : 400;
  return fail(req, status, p.code.startsWith("CONFIG_MISSING") ? "NOT_CONFIGURED" : p.code,
    p.code.startsWith("CONFIG_MISSING") ? "This feature is not switched on yet" : p.message);
}

export function preflight(req: Request): Response | null {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return fail(req, 405, "METHOD_NOT_ALLOWED", "Use POST");
  return null;
}

// acts as the server: only for the few database functions that are closed to everyone else
export function serviceClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
}

// acts as the caller: row level security and role checks apply exactly as in the browser
export function userClient(req: Request): SupabaseClient {
  const auth = req.headers.get("authorization") ?? "";
  return createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: auth ? { Authorization: auth } : {} },
  });
}

export function isSignedIn(req: Request): boolean {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  return !!t && t !== Deno.env.get("SUPABASE_ANON_KEY");
}

// counts tries per visitor; the address is stored only as a hash
export async function rateLimit(svc: SupabaseClient, req: Request, name: string, limit: number, windowSecs: number): Promise<boolean> {
  const key = `${name}:${(await sha256Hex(clientIp(req.headers))).slice(0, 32)}`;
  const { data, error } = await svc.rpc("rate_hit", { p_key: key, p_limit: limit, p_window_secs: windowSecs });
  if (error) throw new Error(error.message);
  return data === true;
}

export async function readJson(req: Request, maxBytes = 8000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("BODY_TOO_LARGE");
  try { return JSON.parse(text || "{}"); } catch { throw new Error("BAD_JSON"); }
}

// ---------------------------------------------------------------- Razorpay REST calls (server only)
export async function razorpay(method: "GET" | "POST", path: string, body?: unknown): Promise<Record<string, unknown>> {
  const auth = btoa(`${env("RAZORPAY_KEY_ID")}:${env("RAZORPAY_KEY_SECRET")}`);
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("razorpay", path.replace(/pay_\w+|order_\w+/g, "…"), res.status, String(json?.error?.code ?? ""));
    throw new Error("GATEWAY_ERROR");
  }
  return json as Record<string, unknown>;
}
