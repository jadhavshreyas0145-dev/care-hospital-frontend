// POST /functions/v1/razorpay-refund     (admin only)
// Body: { "online_id": 3, "amount": 200, "note": "visit cancelled" }   amount in rupees
// The database checks that the caller is an admin and that the amount is allowed, before and after the gateway call.
import { z } from "npm:zod@3";
import { fail, failFrom, isSignedIn, ok, preflight, razorpay, readJson, userClient } from "../_shared/http.ts";

const Body = z.object({
  online_id: z.number().int().positive(),
  amount: z.number().positive().max(1_000_000).multipleOf(0.01),
  note: z.string().trim().max(200).optional(),
}).strict();

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    if (!isSignedIn(req)) return fail(req, 401, "SIGN_IN_REQUIRED", "Please sign in first");
    const parsed = Body.safeParse(await readJson(req));
    if (!parsed.success) return fail(req, 400, "VALIDATION_ERROR", "Please check the amount");
    const b = parsed.data;
    const db = userClient(req);        // runs as the signed-in staff member, so the admin check is the database's

    const { data: begin, error: e1 } = await db.rpc("online_refund_begin", { p_online: b.online_id, p_amount: b.amount, p_note: b.note ?? null });
    if (e1) throw new Error(e1.message);

    const refund = await razorpay("POST", `/payments/${begin.payment_id}/refund`, {
      amount: Number(begin.amount_paise), notes: { online_id: String(b.online_id) },
    });

    const { error: e2 } = await db.rpc("online_refund_done", {
      p_online: b.online_id, p_refund: refund.id, p_amount: b.amount, p_note: b.note ?? null,
    });
    if (e2) {
      // money has moved at Razorpay but our record failed: the refund webhook will still record it; say so plainly
      console.error("razorpay-refund record", e2.message.slice(0, 200));
      return ok(req, "Refund sent. It will show here in a few minutes", { refund_id: refund.id, recorded: false }, 202);
    }
    return ok(req, "Refund sent", { refund_id: refund.id, recorded: true });
  } catch (e) {
    return failFrom(req, e, "razorpay-refund");
  }
});
