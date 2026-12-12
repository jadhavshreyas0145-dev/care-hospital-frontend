// POST /functions/v1/razorpay-webhook   (called by Razorpay, not by the website)
// Deploy with JWT checking off for this one function; it is protected by the webhook signature instead.
// Events to switch on in Razorpay: payment.captured, payment.failed, order.paid, refund.created, refund.processed, refund.failed
import { env, serviceClient } from "../_shared/http.ts";
import { verifyWebhookSignature } from "../_shared/logic.ts";

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

type Entity = Record<string, unknown>;

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply(405, { success: false });
  let eventId = "";
  const svc = serviceClient();
  try {
    const raw = await req.text();                       // the signature is over the exact bytes received
    if (raw.length > 200_000) return reply(413, { success: false });
    const sig = req.headers.get("x-razorpay-signature") ?? "";
    if (!(await verifyWebhookSignature(raw, sig, env("RAZORPAY_WEBHOOK_SECRET")))) return reply(400, { success: false, error: { code: "BAD_SIGNATURE" } });

    const evt = JSON.parse(raw) as { event?: string; payload?: Record<string, { entity?: Entity }> };
    const type = String(evt.event ?? "");
    eventId = req.headers.get("x-razorpay-event-id") ?? "";
    if (!eventId) return reply(400, { success: false, error: { code: "NO_EVENT_ID" } });

    const { data: fresh, error: claimErr } = await svc.rpc("webhook_claim", { p_event: eventId, p_type: type });
    if (claimErr) throw new Error(claimErr.message);
    if (fresh !== true) return reply(200, { success: true, duplicate: true });      // already handled once

    const pay = evt.payload?.payment?.entity;
    const refund = evt.payload?.refund?.entity;
    let err: { message: string } | null = null;

    if ((type === "payment.captured" || type === "order.paid") && pay?.order_id) {
      ({ error: err } = await svc.rpc("online_payment_confirm", {
        p_order: pay.order_id, p_payment: pay.id, p_amount_paise: Number(pay.amount), p_method: String(pay.method ?? ""),
      }));
      // an order that is not ours (for example made by hand in the dashboard) is not an error to retry
      if (err && /ORDER_NOT_FOUND/.test(err.message)) err = null;
    } else if (type === "payment.failed" && pay?.order_id) {
      ({ error: err } = await svc.rpc("online_payment_failed", {
        p_order: pay.order_id, p_payment: pay.id, p_reason: String(pay.error_description ?? pay.error_code ?? "failed").slice(0, 200),
      }));
    } else if (type.startsWith("refund.") && refund?.payment_id) {
      ({ error: err } = await svc.rpc("online_refund_webhook", {
        p_payment: refund.payment_id, p_refund: refund.id, p_amount_paise: Number(refund.amount),
        p_status: type === "refund.processed" ? "processed" : type === "refund.failed" ? "failed" : "pending",
      }));
    }
    if (err) throw new Error(err.message);
    return reply(200, { success: true });
  } catch (e) {
    console.error("razorpay-webhook", String((e as Error)?.message ?? e).slice(0, 200));
    if (eventId) await svc.rpc("webhook_release", { p_event: eventId });   // so Razorpay's retry is not thrown away
    return reply(500, { success: false });
  }
});
