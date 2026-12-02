// POST /functions/v1/razorpay-verify
// Body: what Razorpay Checkout hands the browser after payment.
// The browser saying "paid" is never trusted: the signature is checked with the secret key and
// the payment is then read back from Razorpay before anything is marked paid.
import { z } from "npm:zod@3";
import { env, fail, failFrom, ok, preflight, rateLimit, razorpay, readJson, serviceClient } from "../_shared/http.ts";
import { verifyPaymentSignature } from "../_shared/logic.ts";

const Body = z.object({
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]{6,40}$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{6,40}$/),
  razorpay_signature: z.string().regex(/^[a-fA-F0-9]{64}$/),
}).strict();

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) return fail(req, 400, "VALIDATION_ERROR", "Payment details are not valid");
    const b = parsed.data;
    const svc = serviceClient();
    if (!(await rateLimit(svc, req, "verify", 20, 600))) return fail(req, 429, "RATE_LIMITED", "Too many tries. Please wait a few minutes");

    if (!(await verifyPaymentSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature, env("RAZORPAY_KEY_SECRET")))) {
      return fail(req, 400, "BAD_SIGNATURE", "This payment could not be verified");
    }
    const pay = await razorpay("GET", `/payments/${b.razorpay_payment_id}`);
    if (pay.order_id !== b.razorpay_order_id) return fail(req, 400, "ORDER_MISMATCH", "This payment could not be verified");
    if (pay.status !== "captured") {
      // authorised but not captured yet: the webhook finishes it when Razorpay captures the money
      return ok(req, "Payment received, waiting for the bank to confirm", { status: "pending" }, 202);
    }
    const { data, error } = await svc.rpc("online_payment_confirm", {
      p_order: b.razorpay_order_id, p_payment: b.razorpay_payment_id, p_amount_paise: Number(pay.amount), p_method: String(pay.method ?? ""),
    });
    if (error) throw new Error(error.message);
    return ok(req, "Payment successful", { status: "paid", appointment_id: data?.appointment_id });
  } catch (e) {
    return failFrom(req, e, "razorpay-verify");
  }
});
