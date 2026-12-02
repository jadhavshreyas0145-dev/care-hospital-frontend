// POST /functions/v1/send-notifications      (called by the scheduler every few minutes; ?reminders=1 once a day)
// Takes queued messages from the database and hands each to the provider for its channel.
// A message that fails is tried again later (5 times in all) and never blocks a booking or a payment.
//
// Providers (set the ones you use; a channel with no provider stays unsent and shows as failed in the portal):
//   Any channel  NOTIFY_WEBHOOK_URL (+ NOTIFY_WEBHOOK_SECRET)   posts {channel,to,message,type,lang,params} to your own automation
//   WhatsApp     WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_TEMPLATE_PREFIX   Meta WhatsApp Cloud API, approved templates
//   Email        RESEND_API_KEY, EMAIL_FROM
import { env, serviceClient } from "../_shared/http.ts";
import { safeEqual } from "../_shared/logic.ts";

type Msg = { id: number; channel: "whatsapp" | "sms" | "email"; lang: string; to_addr: string; message: string; type: string; params: Record<string, string> };

const has = (n: string) => !!Deno.env.get(n);

async function viaWebhook(m: Msg): Promise<void> {
  const res = await fetch(env("NOTIFY_WEBHOOK_URL"), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(has("NOTIFY_WEBHOOK_SECRET") ? { Authorization: `Bearer ${env("NOTIFY_WEBHOOK_SECRET")}` } : {}) },
    body: JSON.stringify({ channel: m.channel, to: m.to_addr, message: m.message, type: m.type, lang: m.lang, params: m.params }),
  });
  if (!res.ok) throw new Error(`webhook ${res.status}`);
}

// Business-started WhatsApp messages must use a template approved by Meta. Template names are
// <prefix>_<type> (for example care_confirmed) with body values in this order: name, doctor, date, time, ref.
async function viaWhatsAppCloud(m: Msg): Promise<void> {
  const ver = Deno.env.get("WHATSAPP_API_VERSION") ?? "v21.0";
  const res = await fetch(`https://graph.facebook.com/${ver}/${env("WHATSAPP_PHONE_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", to: m.to_addr, type: "template",
      template: {
        name: `${Deno.env.get("WHATSAPP_TEMPLATE_PREFIX") ?? "care"}_${m.type}`,
        language: { code: m.lang === "hi" ? "hi" : m.lang === "mr" ? "mr" : "en" },
        components: [{ type: "body", parameters: ["name", "doctor", "date", "time", "ref"].map((k) => ({ type: "text", text: m.params?.[k] || "-" })) }],
      },
    }),
  });
  if (!res.ok) throw new Error(`whatsapp ${res.status}`);
}

async function viaResend(m: Msg): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: [m.to_addr], subject: "Care Multispeciality Hospital: your appointment", text: m.message }),
  });
  if (!res.ok) throw new Error(`email ${res.status}`);
}

async function send(m: Msg): Promise<void> {
  if (m.channel === "email" && has("RESEND_API_KEY")) return viaResend(m);
  if (m.channel === "whatsapp" && has("WHATSAPP_TOKEN")) return viaWhatsAppCloud(m);
  if (has("NOTIFY_WEBHOOK_URL")) return viaWebhook(m);
  throw new Error(`no provider set for ${m.channel}`);
}

Deno.serve(async (req) => {
  // only the scheduler may call this
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!given || !safeEqual(given, env("CRON_SECRET"))) return new Response("forbidden", { status: 403 });
  const svc = serviceClient();
  const out = { reminders: 0, sent: 0, failed: 0 };
  try {
    if (new URL(req.url).searchParams.get("reminders") === "1") {
      const { data, error } = await svc.rpc("enqueue_reminders");
      if (error) throw new Error(error.message);
      out.reminders = Number(data ?? 0);
    }
    const { data: batch, error } = await svc.rpc("notifications_claim", { p_limit: 25 });
    if (error) throw new Error(error.message);
    for (const m of (batch ?? []) as Msg[]) {
      let okSent = true, errText: string | null = null;
      try { await send(m); } catch (e) { okSent = false; errText = String((e as Error)?.message ?? e).slice(0, 200); }
      await svc.rpc("notification_result", { p_id: m.id, p_ok: okSent, p_error: errText });
      okSent ? out.sent++ : out.failed++;
    }
    return new Response(JSON.stringify({ success: true, data: out }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("send-notifications", String((e as Error)?.message ?? e).slice(0, 200));
    return new Response(JSON.stringify({ success: false }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
