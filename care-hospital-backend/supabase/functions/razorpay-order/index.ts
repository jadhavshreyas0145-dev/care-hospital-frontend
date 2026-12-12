// POST /functions/v1/razorpay-order
// Body: { "appointment_id": 12 }  (signed-in patient)   or   { "ref": "CMH261201-AB12CD", "phone": "98xxxxxxxx" }  (guest)
// Makes a Razorpay order for the doctor's fee. The amount is read from the database, never from the browser.
import { z } from "npm:zod@3";
import { env, fail, failFrom, isSignedIn, ok, preflight, rateLimit, razorpay, readJson, serviceClient, userClient } from "../_shared/http.ts";

const Body = z.union([
  z.object({ appointment_id: z.number().int().positive() }).strict(),
  z.object({ ref: z.string().trim().min(8).max(20), phone: z.string().trim().min(10).max(16) }).strict(),
]);

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) return fail(req, 400, "VALIDATION_ERROR", "Please check the details and try again");
    const svc = serviceClient();
    if (!(await rateLimit(svc, req, "order", 10, 600))) return fail(req, 429, "RATE_LIMITED", "Too many tries. Please wait a few minutes");

    let intent: Record<string, unknown>;
    if ("appointment_id" in parsed.data) {
      if (!isSignedIn(req)) return fail(req, 401, "SIGN_IN_REQUIRED", "Please sign in first");
      const { data, error } = await userClient(req).rpc("pay_intent", { p_appt: parsed.data.appointment_id });   // checks it is the caller's own
      if (error) throw new Error(error.message);
      intent = data;
    } else {
      const { data, error } = await svc.rpc("pay_intent_by_ref", { p_ref: parsed.data.ref, p_phone: parsed.data.phone });
      if (error) throw new Error(error.message);
      intent = data;
    }

    const amount = Number(intent.amount_paise);
    const order = await razorpay("POST", "/orders", {
      amount, currency: "INR", receipt: String(intent.ref).slice(0, 40),
      notes: { appointment_id: String(intent.appointment_id), ref: String(intent.ref) },
    });
    const { error: recErr } = await svc.rpc("online_order_record", {
      p_appt: intent.appointment_id, p_order: order.id, p_amount_paise: amount,
    });
    if (recErr) throw new Error(recErr.message);

    return ok(req, "Order created", {
      key_id: env("RAZORPAY_KEY_ID"),            // the public key id; the secret never leaves the server
      order_id: order.id, amount, currency: "INR", ref: intent.ref, doctor: intent.doctor,
      prefill: { name: intent.name, contact: intent.phone, email: intent.email ?? undefined },
    });
  } catch (e) {
    return failFrom(req, e, "razorpay-order");
  }
});
