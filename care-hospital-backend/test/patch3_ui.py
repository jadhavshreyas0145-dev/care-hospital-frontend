def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)
def cut(s, start, end, new):
    i = s.index(start); j = s.index(end, i); return s[:i] + new + s[j:]

# schema: let marketing read staff names (needed to assign enquiries)
p = 'supabase/schema.sql'; s = open(p, encoding='utf-8').read()
s = rep(s, "  using (id = (select auth.uid()) or (select public.my_role()) in ('reception','doctor','billing','admin'));",
        "  using (id = (select auth.uid()) or (select public.my_role()) in ('reception','doctor','billing','marketing','admin'));")
open(p, 'w', encoding='utf-8').write(s)

p = 'site/app.html'; s = open(p, encoding='utf-8').read()

# nav
s = rep(s, 'admin: ["today", "new", "patients", "bills", "team", "setup", "staff", "activity", "marketing"],', 'admin: ["owner", "today", "new", "patients", "bills", "enquiries", "team", "setup", "staff", "activity", "marketing"],')
s = rep(s, 'reception: ["today", "new", "patients", "bills", "team"],', 'reception: ["today", "new", "patients", "bills", "enquiries", "team"],')
s = rep(s, 'marketing: ["marketing", "team"],', 'marketing: ["marketing", "enquiries", "team"],')
s = rep(s, 'const TITLES = { today: "Appointments",', 'const TITLES = { owner: "Owner dashboard", enquiries: "Enquiries", today: "Appointments",')
s = rep(s, "marketing: viewMarketing, team: viewTeam })[view]();", "marketing: viewMarketing, team: viewTeam, owner: viewOwner, enquiries: viewEnquiries })[view]();")

# board: money received from payments; due on the bill button; admin check-out with dues
s = rep(s, '(canBill() ? ", bills(id,status,total)" : "");', '(canBill() ? ", bills(id,status,total,due)" : "");')
old = s[s.index("  if (canBill()) {\n    const pay = await sb.from(\"bills\")"):s.index("  const dateIn = h(\"input\", { type: \"date\", value: board.date,")]
s = s.replace(old, '''  if (canBill()) {
    const pay = await sb.from("payments").select("kind,amount").gte("at", board.date + "T00:00:00+05:30").lte("at", board.date + "T23:59:59.999+05:30");
    collected = (pay.data || []).reduce((t, p) => t + (p.kind === "payment" ? 1 : -1) * Number(p.amount), 0);
  }

''')
s = rep(s, 'b ? (b.status === "paid" ? "Bill (paid)" : "Bill " + rs(b.total)) : "Make bill"));', 'b ? (b.status === "paid" ? "Bill (paid)" : b.status === "partial" ? "Due " + rs(b.due) : "Bill " + rs(b.total)) : "Make bill"));')
s = rep(s, '  if (canBill() && s === "completed" && b && b.status === "paid") acts.push(go("Check out", "checked_out"));',
        '  if (canBill() && s === "completed" && b && b.status === "paid") acts.push(go("Check out", "checked_out"));\n  else if (me.role === "admin" && s === "completed" && b && b.status !== "cancelled") acts.push(go("Check out with dues", "checked_out", "sec"));')

# setup: payout share + discount limit
s = rep(s, 'const [d, lv, ss, sv] = await Promise.all([sb.from("doctors").select("*").order("sort").order("id"), sb.from("doctor_leave").select("*").order("from_date"),',
        'const [d, lv, ss, sv, cfg] = await Promise.all([sb.from("doctors").select("*").order("sort").order("id"), sb.from("doctor_leave").select("*").order("from_date"),')
s = rep(s, 'sb.from("services").select("*").order("name")]);\n  doctors = d.data || doctors;', 'sb.from("services").select("*").order("name"), sb.from("settings").select("*")]);\n  doctors = d.data || doctors;\n  const limit = h("input", { type: "number", min: 0, max: 100, step: 1, value: Number(((cfg.data || []).find(x => x.key === "discount_limit_pct") || {}).value ?? 20), style: "width:90px" });')
s = rep(s, '    const onc = h("input", { type: "checkbox", checked: !!x.on_call }), act = h("input", { type: "checkbox", checked: !!x.active });\n    return h("tr", {}, h("td", {}, h("b", {}, x.name), h("small", {}, x.speciality)), h("td", {}, timing), h("td", {}, fee), h("td", {}, cap), h("td", {}, onc), h("td", {}, act),',
        '    const onc = h("input", { type: "checkbox", checked: !!x.on_call }), act = h("input", { type: "checkbox", checked: !!x.active });\n    const share = h("input", { type: "number", min: 0, max: 100, step: 1, value: Number(x.payout_pct || 0) });\n    return h("tr", {}, h("td", {}, h("b", {}, x.name), h("small", {}, x.speciality)), h("td", {}, timing), h("td", {}, fee), h("td", {}, share), h("td", {}, cap), h("td", {}, onc), h("td", {}, act),')
s = rep(s, 'daily_capacity: num(cap.value), on_call: onc.checked, active: act.checked }).eq("id", x.id)) }, "Save")));', 'payout_pct: Number(share.value || 0), daily_capacity: num(cap.value), on_call: onc.checked, active: act.checked }).eq("id", x.id)) }, "Save")));')
s = rep(s, '["Doctor", "Timing shown on website", "Fee (₹)", "Daily limit", "On call", "Active", ""]', '["Doctor", "Timing shown on website", "Fee (₹)", "Payout share %", "Daily limit", "On call", "Active", ""]')
s = rep(s, '    h("h2", {}, "Price list"),', '    h("h2", {}, "Discount limit"),\n    h("div", { class: "row" }, h("label", {}, "Staff can give a discount up to (% of bill)", limit),\n      h("button", { class: "btn sec", onclick: () => run(sb.from("settings").update({ value: Number(limit.value || 0) }).eq("key", "discount_limit_pct")) }, "Save"),\n      h("span", { style: "align-self:center;color:var(--muted)" }, "A bigger discount needs an admin.")),\n    h("h2", {}, "Price list"),')

# activity labels
s = rep(s, 'export: "Download",', 'export: "Download", payments: "Payment", cash_shifts: "Cash shift", expenses: "Expense", leads: "Enquiry", camps: "Health camp", settings: "Setting", attendance: "Attendance", tasks: "Task", campaigns: "Campaign",')

# replace billing views, add owner + enquiries
s = cut(s, "/* ---------- billing ---------- */", "/* ---------- staff & access (admin) ---------- */", open('test/views3.js', encoding='utf-8').read() + "\n")
# viewEnquiries/viewBill use slotField, HEARD etc. defined later in the file as function declarations / consts evaluated before boot(): fine.
open(p, 'w', encoding='utf-8').write(s)

# ---------- public website: call-back form ----------
p = 'site/index.html'; s = open(p, encoding='utf-8').read()
s = rep(s, '''    <div id="bookRes" role="status" aria-live="polite"></div>
  </form>''', '''    <div id="bookRes" role="status" aria-live="polite"></div>
  </form>
  <h2 style="margin-top:44px">Not sure which doctor? We will call you</h2>
  <p class="lead">Leave your number and tell us the problem. Our front desk will call and guide you.</p>
  <form class="book" id="callForm" novalidate>
    <div class="f">
      <label>Your name<input name="name" type="text" maxlength="80" required autocomplete="name"></label>
      <label>Mobile number<input name="phone" type="tel" inputmode="numeric" maxlength="14" required autocomplete="tel" placeholder="10 digit number"></label>
      <label class="wide">What is the problem? (optional)<input name="interest" type="text" maxlength="200"></label>
      <label class="wide" style="flex-direction:row;align-items:flex-start;gap:8px;font-weight:400"><input name="consent" type="checkbox" required style="margin-top:4px"> <span>Yes, the hospital may call or WhatsApp me on this number.</span></label>
      <label class="hp" aria-hidden="true">Leave this empty<input name="website" type="text" tabindex="-1" autocomplete="off"></label>
      <div class="wide"><button class="btn btn-primary" type="submit">Call me back</button></div>
    </div>
    <div id="callRes" role="status" aria-live="polite"></div>
  </form>''')
s = rep(s, "    form.reset(); f.date.value = f.date.min; f.spec.dispatchEvent(new Event(\"change\"));\n  });", '''    form.reset(); f.date.value = f.date.min; f.spec.dispatchEvent(new Event("change"));
  });
  const cf = document.getElementById("callForm"), cres = document.getElementById("callRes");
  cf.addEventListener("submit", async ev => {
    ev.preventDefault();
    if (cf.elements.website.value || !cf.reportValidity()) return;
    const f = cf.elements, btn = cf.querySelector("button[type=submit]"); btn.disabled = true;
    const { error } = await sb.rpc("submit_enquiry", { p_name: f.name.value, p_phone: f.phone.value, p_interest: f.interest.value, p_consent: f.consent.checked });
    btn.disabled = false;
    cres.replaceChildren(el("div", "res " + (error ? "err" : "ok"), error ? (error.message || "Could not send") + " You can also call 80979 96418." : "Thank you. We will call you soon."));
    if (!error) cf.reset();
  });''')
open(p, 'w', encoding='utf-8').write(s)

# ---------- ui test stub ----------
p = 'test/ui.mjs'; t = open(p, encoding='utf-8').read()
t = rep(t, "  patients: [pat],", "  patients: [pat], payments: [{ id: 1, bill_id: 5, kind: 'payment', amount: 300, mode: 'cash', at: now, note: null, bills: { bill_no: 'CMH-2611-00001', appointment_id: 3, patients: pat } }, { id: 2, bill_id: 5, kind: 'refund', amount: 100, mode: 'cash', at: now, note: 'x', bills: { bill_no: 'CMH-2611-00001', appointment_id: 3, patients: pat } }], cash_shifts: [{ id: 1, staff_id: 'u', opened_at: now, closed_at: now, expected_cash: 200, expected_upi: 0, expected_card: 0, counted_cash: 190, diff: -10, note: 'n' }], expenses: [{ id: 1, exp_date: today, category: 'supplies', amount: 500, paid_mode: 'cash', note: 'gloves', approved: false }], settings: [{ key: 'discount_limit_pct', value: 20 }], camps: [{ id: 1, name: 'BP camp', camp_date: today, location: 'Chirag Nagar' }], leads: [{ id: 1, full_name: '<img src=x onerror=alert(2)> Asha', phone: '9833300011', source: 'website', interest: 'knee', status: 'new', consent: true, callback_date: today, created_at: now, camp_id: 1 }, { id: 2, full_name: 'No Consent', phone: '9833300012', source: 'camp', status: 'booked', consent: false, created_at: now, appointment_id: 3 }],")
t = rep(t, "'staff', 'activity', 'setup', 'marketing', 'team'];", "'staff', 'activity', 'setup', 'marketing', 'team', 'owner', 'enquiries'];")
t = rep(t, "n === 'marketing_channels' ? [{ channel: 'google', bookings: 4,", "n === 'owner_summary' ? { bookings: 9, online_requests: 3, visits: 7, cancelled: 1, revenue: 5000, collected: 4200, dues_period: 800, dues_all: 900, expenses: 500, has_expenses: true, by_mode: { cash: 3000, upi: 1200 }, by_expense: { supplies: 500 }, by_day: [{ day: today, visits: 7, collected: 4200 }], by_doctor: [{ doctor: 'Dr. A', speciality: 'Physician', visits: 7, revenue: 5000, collected: 4200, dues: 800 }] } : n === 'doctor_payouts' ? [{ doctor_id: 1, doctor: 'Dr. A', speciality: 'Physician', visits: 7, collected: 4200, payout_pct: 60, payout: 2520 }] : n === 'marketing_channels' ? [{ channel: 'google', enquiries: 2, bookings: 4,")
t = rep(t, "const bill = { id: 5, bill_no: 'CMH-2611-00001', appointment_id: 3, patient_id: 1, subtotal: 800, discount: 50, total: 750, status: 'unpaid',", "const bill = { id: 5, bill_no: 'CMH-2611-00001', appointment_id: 3, patient_id: 1, subtotal: 800, discount: 50, total: 750, paid_total: 200, due: 550, status: 'partial',")
open(p, 'w', encoding='utf-8').write(t)
print('ui patched')
