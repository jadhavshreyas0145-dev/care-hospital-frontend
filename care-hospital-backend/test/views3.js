/* ---------- billing: payments, dues, shift, expenses ---------- */
const billsState = { date: istDate() };
const MODES = ["cash", "upi", "card", "insurance", "other"];
const EXP_CAT = { salary: "Salary", rent: "Rent", electricity: "Electricity", medicines: "Medicines", supplies: "Supplies", maintenance: "Maintenance", marketing: "Marketing", doctor_payout: "Doctor payout", other: "Other" };
const billBadge = st => h("span", { class: "badge s-" + (st === "paid" ? "paid" : st === "cancelled" ? "cancelled" : "unpaid") }, st === "partial" ? "part paid" : st);
const net = rows => rows.reduce((t, p) => t + (p.kind === "payment" ? 1 : -1) * Number(p.amount), 0);

async function viewBills() {
  loading("bills");
  const from = billsState.date + "T00:00:00+05:30", to = billsState.date + "T23:59:59.999+05:30", admin = me.role === "admin";
  const [payQ, dueQ, shiftQ, expQ, closedQ] = await Promise.all([
    sb.from("payments").select("*, bills(bill_no, appointment_id, patients(full_name, phone))").gte("at", from).lte("at", to).order("id", { ascending: false }),
    sb.from("bills").select("id,bill_no,appointment_id,total,due,status,created_at, patients(full_name,phone)").in("status", ["unpaid", "partial"]).gt("subtotal", 0).order("id", { ascending: false }).limit(100),
    sb.from("cash_shifts").select("*").eq("staff_id", me.id).is("closed_at", null).maybeSingle(),
    sb.from("expenses").select("*").eq("exp_date", billsState.date).order("id", { ascending: false }),
    sb.from("cash_shifts").select("*").gte("closed_at", from).lte("closed_at", to).order("id", { ascending: false })]);
  if (payQ.error) fail(payQ.error);
  const pays = payQ.data || [], dues = dueQ.data || [], shift = shiftQ.data, exps = expQ.data || [], closed = closedQ.data || [];
  const byMode = {}; pays.forEach(p => byMode[p.mode] = (byMode[p.mode] || 0) + (p.kind === "payment" ? 1 : -1) * Number(p.amount));
  const run = async fn => { const { error } = await fn(); if (error) fail(error); viewBills(); };

  const counted = h("input", { type: "number", min: 0, step: "1", required: true, style: "width:130px", placeholder: "₹" }), sNote = h("input", { type: "text", maxlength: 200, placeholder: "Note (optional)" });
  const eCat = h("select", {}, Object.entries(EXP_CAT).map(([v, t]) => h("option", { value: v }, t))), eAmt = h("input", { type: "number", min: 1, step: "1", required: true, style: "width:120px" });
  const eMode = h("select", {}, ["cash", "upi", "card", "bank"].map(m => h("option", { value: m }, m.toUpperCase()))), eNote = h("input", { type: "text", maxlength: 200, style: "min-width:220px" });

  shell("bills", h("div", {}, h("h1", {}, "Billing · " + fmtDay(billsState.date)),
    h("div", { class: "row noprint" }, h("label", {}, "Date", h("input", { type: "date", value: billsState.date, onchange: e => { billsState.date = e.target.value || istDate(); viewBills(); } })),
      h("button", { class: "btn sec", disabled: !pays.length, onclick: () => downloadCsv("payments-" + billsState.date + ".csv", ["Time", "Bill no", "Patient", "Type", "Amount", "Mode", "Note"],
        pays.map(p => [fmtDT(p.at), (p.bills || {}).bill_no, ((p.bills || {}).patients || {}).full_name, p.kind, p.amount, p.mode, p.note])) }, "Download CSV")),
    h("div", { class: "stats" },
      h("div", { class: "stat" }, h("b", {}, rs(net(pays))), h("span", {}, "Money received")),
      Object.entries(byMode).map(([m, v]) => h("div", { class: "stat" }, h("b", {}, rs(v)), h("span", {}, m.toUpperCase()))),
      h("div", { class: "stat" }, h("b", {}, rs(dues.reduce((t, b) => t + Number(b.due), 0))), h("span", {}, "Still to collect (" + dues.length + " bills)"))),

    h("h2", {}, "My cash shift"),
    h("div", { class: "card" }, !shift
      ? h("div", { class: "row", style: "margin:0;align-items:center" }, h("span", {}, "No shift open."), h("button", { class: "btn", onclick: () => run(() => sb.rpc("open_shift")) }, "Open my shift"))
      : h("form", { class: "row", style: "margin:0", onsubmit: ev => { ev.preventDefault(); (async () => { const { data, error } = await sb.rpc("close_shift", { p_counted: Number(counted.value), p_note: sNote.value.trim() || null });
            if (error) fail(error); else { const d = Number(data.diff); setFlash("Shift closed. Cash expected " + rs(data.expected_cash) + ", counted " + rs(data.counted_cash) + (d === 0 ? ". Cash matches." : d < 0 ? ". Short by " + rs(-d) + "." : ". Extra " + rs(d) + "."), d === 0 ? "ok" : "err"); } viewBills(); })(); } },
          h("span", { style: "align-self:center" }, "Open since " + fmtDT(shift.opened_at)), h("label", {}, "Cash counted in drawer", counted), h("label", {}, "Note", sNote), h("button", { class: "btn" }, "Close shift"))),
    closed.length ? h("div", { class: "tablewrap", style: "margin-top:10px" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Closed", "Cash expected", "Cash counted", "Difference", "UPI", "Card", "Note"].map((t, i) => h("th", { class: i > 0 && i < 6 ? "num" : "" }, t)))),
      h("tbody", {}, closed.map(c => h("tr", {}, h("td", {}, fmtDT(c.closed_at)), h("td", { class: "num" }, rs(c.expected_cash)), h("td", { class: "num" }, rs(c.counted_cash)),
        h("td", { class: "num" }, h("span", { class: Number(c.diff) ? "late" : "" }, (Number(c.diff) > 0 ? "+" : "") + rs(c.diff))), h("td", { class: "num" }, rs(c.expected_upi)), h("td", { class: "num" }, rs(c.expected_card)), h("td", {}, c.note || "")))))) : null,

    h("h2", {}, "Payments on this day"),
    pays.length ? h("div", { class: "tablewrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Time", "Bill", "Patient", "Amount", "Mode", ""].map((t, i) => h("th", { class: i === 3 ? "num" : "" }, t)))),
      h("tbody", {}, pays.map(p => h("tr", {}, h("td", {}, fmtTime(p.at)), h("td", {}, (p.bills || {}).bill_no), h("td", {}, ((p.bills || {}).patients || {}).full_name),
        h("td", { class: "num" }, p.kind === "refund" ? h("span", { class: "late" }, "−" + rs(p.amount) + " refund") : rs(p.amount)), h("td", {}, p.mode.toUpperCase(), p.note && h("small", {}, p.note)),
        h("td", {}, h("a", { class: "btn sm sec", href: "#bill/" + (p.bills || {}).appointment_id, style: "text-decoration:none" }, "Open"))))))) : h("div", { class: "card empty" }, "No payments on this day."),

    h("h2", {}, "Bills with money still to collect"),
    dues.length ? h("div", { class: "tablewrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Bill", "Patient", "Total", "Due", ""].map((t, i) => h("th", { class: i === 2 || i === 3 ? "num" : "" }, t)))),
      h("tbody", {}, dues.map(b => h("tr", {}, h("td", {}, b.bill_no, h("small", {}, fmtDay(istDate(new Date(b.created_at))))), h("td", {}, (b.patients || {}).full_name, h("small", {}, (b.patients || {}).phone)),
        h("td", { class: "num" }, rs(b.total)), h("td", { class: "num" }, h("b", {}, rs(b.due))), h("td", {}, h("a", { class: "btn sm sec", href: "#bill/" + b.appointment_id, style: "text-decoration:none" }, "Open"))))))) : h("div", { class: "card empty" }, "Nothing pending."),

    h("h2", {}, "Expenses on this day"),
    exps.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Category", "Amount", "Paid by", "Note", "Status"].map((t, i) => h("th", { class: i === 1 ? "num" : "" }, t)))),
      h("tbody", {}, exps.map(e => h("tr", {}, h("td", {}, EXP_CAT[e.category]), h("td", { class: "num" }, rs(e.amount)), h("td", {}, e.paid_mode.toUpperCase()), h("td", {}, e.note || ""),
        h("td", {}, e.approved ? h("span", { class: "badge s-paid" }, "Approved") : h("span", { class: "badge s-unpaid" }, "Waiting for admin"),
          admin && !e.approved && h("button", { class: "btn sm", style: "margin-left:6px", onclick: () => run(() => sb.from("expenses").update({ approved: true }).eq("id", e.id)) }, "Approve"))))))) : null,
    h("form", { class: "row", style: "margin-top:12px", onsubmit: ev => { ev.preventDefault(); run(() => sb.from("expenses").insert({ exp_date: billsState.date, category: eCat.value, amount: Number(eAmt.value), paid_mode: eMode.value, note: eNote.value.trim() || null })); } },
      h("label", {}, "Add expense", eCat), h("label", {}, "Amount (₹)", eAmt), h("label", {}, "Paid by", eMode), h("label", {}, "Note", eNote), h("button", { class: "btn sec" }, "Add expense"))));
}

async function viewBill(apptId) {
  loading("bills");
  const { data: a } = await sb.from("appointments").select(APPT + ", patients(id,full_name,phone,age,gender), doctors(name,speciality)").eq("id", apptId).maybeSingle();
  if (!a) { setFlash("Appointment not found.", "err"); location.hash = "today"; return; }
  let { data: b } = await sb.from("bills").select("*").eq("appointment_id", apptId).maybeSingle();
  if (!b) {
    if (!["checked_in", "in_consultation", "completed"].includes(a.status)) { setFlash("A bill can be made only after the patient has checked in.", "err"); location.hash = "today"; return; }
    const ins = await sb.from("bills").insert({ appointment_id: apptId, patient_id: a.patient_id }).select("*").single();
    if (ins.error) { fail(ins.error); location.hash = "today"; return; }
    b = (await sb.from("bills").select("*").eq("id", ins.data.id).single()).data || ins.data;      // re-read: the doctor's fee is added after insert
  }
  const [{ data: items }, { data: svcs }, { data: pays }] = await Promise.all([
    sb.from("bill_items").select("*").eq("bill_id", b.id).order("id"), sb.from("services").select("*").eq("active", true).order("name"), sb.from("payments").select("*").eq("bill_id", b.id).order("id")]);
  const priceList = svcs || [], payments = pays || [], admin = me.role === "admin";
  const open = b.status === "unpaid", canPay = ["unpaid", "partial"].includes(b.status) && Number(b.due) > 0, p = a.patients || {}, d = a.doctors || {};
  const redo = () => viewBill(apptId);
  const act = async fn => { const { error } = await fn(); if (error) fail(error); redo(); };

  const desc = h("input", { type: "text", maxlength: 120, required: true, placeholder: "Item", style: "min-width:220px" });
  const qty = h("input", { type: "number", min: "0.01", step: "0.01", value: 1, required: true, style: "width:80px" });
  const rate = h("input", { type: "number", min: 0, step: "0.01", required: true, style: "width:110px", placeholder: "₹" });
  const svc = h("select", { onchange: e => { const x = priceList.find(v => String(v.id) === e.target.value); if (x) { desc.value = x.name; rate.value = Number(x.rate); } } },
    h("option", { value: "" }, "Price list…"), priceList.map(x => h("option", { value: x.id }, x.name + (Number(x.rate) ? " · " + rs(x.rate) : ""))));
  const disc = h("input", { type: "number", min: 0, step: "0.01", value: Number(b.discount), style: "width:110px" });
  const amt = h("input", { type: "number", min: "0.01", max: Number(b.due), step: "0.01", value: Number(b.due), required: true, style: "width:120px" });
  const mode = h("select", {}, MODES.map(m => h("option", { value: m }, m.toUpperCase())));
  const rAmt = h("input", { type: "number", min: "0.01", max: Number(b.paid_total), step: "0.01", required: true, style: "width:120px" }), rMode = h("select", {}, MODES.map(m => h("option", { value: m }, m.toUpperCase()))), rNote = h("input", { type: "text", maxlength: 200, required: true, placeholder: "Reason for refund" });
  const checkout = async () => { const { error } = await sb.from("appointments").update({ status: "checked_out" }).eq("id", a.id); if (error) { fail(error); return redo(); } setFlash("Patient checked out."); location.hash = "today"; };

  shell("bills", h("div", {},
    h("a", { href: "#today", class: "noprint" }, "← Back to appointments"),
    h("div", { class: "receipt-head" }, h("h1", { style: "margin:0" }, "CARE MULTISPECIALITY HOSPITAL"),
      h("div", {}, "New Taj Building, Chirag Nagar, Ghatkopar (W), Mumbai 400086 · 80979 96418")),
    h("h1", { style: "margin-top:8px" }, "Bill " + b.bill_no + " ", billBadge(b.status)),
    h("div", { class: "card", style: "margin-bottom:14px" },
      h("div", { class: "grid2" },
        h("div", {}, h("b", {}, p.full_name), h("div", {}, [uhid(p.id), p.phone, p.age != null ? p.age + "y" : "", p.gender].filter(Boolean).join(" · "))),
        h("div", {}, h("b", {}, d.name), h("div", {}, d.speciality + " · " + fmtDay(a.appt_date))))),
    h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, h("th", {}, "Item"), h("th", { class: "num" }, "Qty"), h("th", { class: "num" }, "Rate"), h("th", { class: "num" }, "Amount"), open && h("th", { class: "noprint" }, ""))),
      h("tbody", {},
        (items || []).map(i => h("tr", {}, h("td", {}, i.description), h("td", { class: "num" }, Number(i.qty)), h("td", { class: "num" }, rs(i.rate)), h("td", { class: "num" }, rs(i.amount)),
          open && h("td", { class: "noprint" }, h("button", { class: "btn sm danger", onclick: () => act(() => sb.from("bill_items").delete().eq("id", i.id)) }, "Remove")))),
        !(items || []).length && h("tr", {}, h("td", { colspan: 5, class: "empty" }, "No items yet.")),
        [["Subtotal", rs(b.subtotal)], Number(b.discount) > 0 && ["Discount", "−" + rs(b.discount)], ["Total", rs(b.total), 1], ["Paid", rs(b.paid_total)], ["Balance due", rs(b.due), 1]].filter(Boolean).map(([l, v, bold]) =>
          h("tr", {}, h("td", { colspan: 3, class: "num" }, bold ? h("b", {}, l) : l), h("td", { class: "num" }, bold ? h("b", {}, v) : v), open && h("td", { class: "noprint" })))))),
    open && h("form", { class: "row noprint", style: "margin-top:14px", onsubmit: ev => { ev.preventDefault(); const x = priceList.find(v => String(v.id) === svc.value && v.name === desc.value.trim());
        act(() => sb.from("bill_items").insert({ bill_id: b.id, service_id: x ? x.id : null, description: desc.value.trim(), qty: Number(qty.value), rate: Number(rate.value) })); } },
      h("label", {}, "From price list", svc), h("label", {}, "Item", desc), h("label", {}, "Qty", qty), h("label", {}, "Rate", rate), h("button", { class: "btn sec" }, "Add")),
    (open || admin) && b.status !== "cancelled" && h("div", { class: "row noprint", style: "margin-top:10px" },
      h("label", {}, "Discount (₹)", disc), h("button", { class: "btn sec", onclick: () => act(() => sb.from("bills").update({ discount: Number(disc.value || 0) }).eq("id", b.id)) }, "Apply discount"),
      open && !payments.length && h("button", { class: "btn danger", style: "margin-left:auto", onclick: ev => { const t = ev.currentTarget; if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "Tap again to cancel this bill"; return; } act(() => sb.from("bills").update({ status: "cancelled" }).eq("id", b.id)); } }, "Cancel bill")),

    canPay && h("form", { class: "row noprint card", style: "margin-top:14px", onsubmit: ev => { ev.preventDefault(); const btn = ev.currentTarget.querySelector("button"); btn.disabled = true;
        act(() => sb.from("payments").insert({ bill_id: b.id, amount: Number(amt.value), mode: mode.value })); } },
      h("label", {}, "Amount received (₹)", amt), h("label", {}, "Payment by", mode), h("button", { class: "btn" }, "Payment received"),
      h("span", { style: "align-self:center;color:var(--muted)" }, "Enter a smaller amount to take a part payment.")),

    payments.length ? h("div", {}, h("h2", {}, "Payments"), h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("tbody", {}, payments.map(y => h("tr", {}, h("td", {}, fmtDT(y.at)), h("td", {}, y.kind === "refund" ? "Refund" : "Payment"), h("td", {}, y.mode.toUpperCase()),
        h("td", { class: "num" }, (y.kind === "refund" ? "−" : "") + rs(y.amount)), h("td", {}, y.note || ""))))))) : null,
    admin && Number(b.paid_total) > 0 && h("form", { class: "row noprint", style: "margin-top:12px", onsubmit: ev => { ev.preventDefault(); act(() => sb.from("payments").insert({ bill_id: b.id, kind: "refund", amount: Number(rAmt.value), mode: rMode.value, note: rNote.value.trim() })); } },
      h("label", {}, "Refund (₹), admin only", rAmt), h("label", {}, "Paid back by", rMode), h("label", {}, "Reason", rNote), h("button", { class: "btn danger" }, "Refund")),

    h("div", { class: "row noprint", style: "margin-top:14px" },
      h("button", { class: "btn sec", onclick: () => window.print() }, "Print"),
      a.status === "completed" && b.status === "paid" && h("button", { class: "btn", onclick: checkout }, "Check out patient"),
      a.status === "completed" && b.status !== "paid" && b.status !== "cancelled" && admin && h("button", { class: "btn sec", onclick: checkout }, "Check out with " + rs(b.due) + " due (admin)"),
      a.status === "completed" && b.status !== "paid" && !admin && h("span", { style: "color:var(--muted)" }, "Check-out opens when the bill is fully paid. An admin can approve check-out with dues."),
      !["completed", "checked_out"].includes(a.status) && h("span", { style: "color:var(--muted)" }, "Check-out opens once the doctor marks the consult done."))));
}

/* ---------- owner dashboard (admin) ---------- */
const ownState = { from: istDate(new Date(Date.now() - 29 * 864e5)), to: istDate(), doctor: "", spec: "" };
async function viewOwner() {
  loading("owner");
  const [sumQ, payQ] = await Promise.all([
    sb.rpc("owner_summary", { p_from: ownState.from, p_to: ownState.to, p_doctor: ownState.doctor ? Number(ownState.doctor) : null, p_speciality: ownState.spec || null }),
    sb.rpc("doctor_payouts", { p_from: ownState.from, p_to: ownState.to })]);
  if (sumQ.error) { fail(sumQ.error); return shell("owner", h("div", {})); }
  const j = sumQ.data || {}, n = k => Number(j[k] || 0), payouts = (payQ.data || []).filter(x => Number(x.collected) || Number(x.visits));
  const specs = [...new Set(doctors.map(d => d.speciality))];
  const set = (k, v) => { ownState[k] = v; if (k === "spec") ownState.doctor = ""; viewOwner(); };
  const profit = n("revenue") - n("expenses"), cash = n("collected") - n("expenses");
  const stat = (l, v, note) => h("div", { class: "stat" }, h("b", {}, v), h("span", {}, l), note && h("small", { style: "display:block;color:var(--muted)" }, note));
  shell("owner", h("div", {}, h("h1", {}, "Owner dashboard"),
    h("div", { class: "row" },
      h("label", {}, "From", h("input", { type: "date", value: ownState.from, onchange: e => set("from", e.target.value || istDate()) })),
      h("label", {}, "To", h("input", { type: "date", value: ownState.to, onchange: e => set("to", e.target.value || istDate()) })),
      h("label", {}, "Department", h("select", { onchange: e => set("spec", e.target.value) }, h("option", { value: "" }, "All departments"), specs.map(x => h("option", { value: x, selected: x === ownState.spec }, x)))),
      h("label", {}, "Doctor", h("select", { onchange: e => set("doctor", e.target.value) }, h("option", { value: "" }, "All doctors"),
        doctors.filter(d => !ownState.spec || d.speciality === ownState.spec).map(d => h("option", { value: d.id, selected: String(d.id) === String(ownState.doctor) }, d.name)))),
      h("button", { class: "btn sec", onclick: () => downloadCsv("owner-" + ownState.from + "-to-" + ownState.to + ".csv", ["Doctor", "Department", "Visits", "Billed", "Received", "Dues"],
        (j.by_doctor || []).map(r => [r.doctor, r.speciality, r.visits, r.revenue, r.collected, r.dues])) }, "Download CSV")),
    h("div", { class: "stats" },
      stat("Bookings", n("bookings"), n("online_requests") + " from website"), stat("Patients who came", n("visits"), n("cancelled") + " cancelled / no show"),
      stat("Billed (revenue)", rs(n("revenue")), "bills made in this period"), stat("Money received", rs(n("collected")), "payments minus refunds"),
      j.has_expenses ? stat("Expenses", rs(n("expenses")), "approved only") : stat("Expenses", "—", "shown without a doctor filter"),
      j.has_expenses && stat("Profit", rs(profit), "billed − expenses"), j.has_expenses && stat("Cash flow", rs(cash), "received − expenses"),
      stat("Still to collect", rs(n("dues_all")), "all open bills")),
    h("p", { style: "color:var(--muted);max-width:820px" }, "Billed is what patients were charged. Money received is what actually came in, on the day it came. The gap between them is the dues."),
    h("h2", {}, "By doctor"),
    (j.by_doctor || []).length ? h("div", { class: "tablewrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Doctor", "Visits", "Billed", "Received", "Dues"].map((t, i) => h("th", { class: i ? "num" : "" }, t)))),
      h("tbody", {}, j.by_doctor.map(r => h("tr", {}, h("td", {}, h("b", {}, r.doctor), h("small", {}, r.speciality)), h("td", { class: "num" }, r.visits), h("td", { class: "num" }, rs(r.revenue)), h("td", { class: "num" }, rs(r.collected)), h("td", { class: "num" }, rs(r.dues))))))) : h("div", { class: "card empty" }, "No visits in this period."),
    h("div", { class: "grid2", style: "margin-top:8px" },
      h("div", {}, h("h2", {}, "Received by mode"), h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("tbody", {},
        Object.entries(j.by_mode || {}).map(([m, v]) => h("tr", {}, h("td", {}, m.toUpperCase()), h("td", { class: "num" }, rs(v)))), !Object.keys(j.by_mode || {}).length && h("tr", {}, h("td", { class: "empty" }, "No payments.")))))),
      h("div", {}, h("h2", {}, "Expenses by category"), h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("tbody", {},
        Object.entries(j.by_expense || {}).map(([c, v]) => h("tr", {}, h("td", {}, EXP_CAT[c] || c), h("td", { class: "num" }, rs(v)))), !Object.keys(j.by_expense || {}).length && h("tr", {}, h("td", { class: "empty" }, "No approved expenses."))))))),
    h("h2", {}, "Doctor payout (share of money received)"),
    payouts.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Doctor", "Visits", "Received", "Share", "Payout"].map((t, i) => h("th", { class: i ? "num" : "" }, t)))),
      h("tbody", {}, payouts.map(r => h("tr", {}, h("td", {}, r.doctor), h("td", { class: "num" }, r.visits), h("td", { class: "num" }, rs(r.collected)), h("td", { class: "num" }, Number(r.payout_pct) + "%"), h("td", { class: "num" }, h("b", {}, rs(r.payout)))))))) : h("div", { class: "card empty" }, "Nothing to pay out. Set each doctor's share in Doctors & prices."),
    h("h2", {}, "Day by day"),
    h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Day", "Patients who came", "Money received"].map((t, i) => h("th", { class: i ? "num" : "" }, t)))),
      h("tbody", {}, (j.by_day || []).filter(r => Number(r.visits) || Number(r.collected)).map(r => h("tr", {}, h("td", {}, fmtDay(r.day)), h("td", { class: "num" }, r.visits), h("td", { class: "num" }, rs(r.collected)))))))));
}

/* ---------- enquiries and health camps ---------- */
const enqState = { status: "", due: false };
const LEAD_ST = { new: "New", contacted: "Contacted", follow_up: "Follow up", booked: "Booked", not_interested: "Not interested" };
const LEAD_SRC = { ...HEARD, phone: "Phone call" };
async function viewEnquiries() {
  loading("enquiries");
  const today = istDate(), canBook = isFront(), canCamp = me.role === "marketing" || me.role === "admin";
  let q = sb.from("leads").select("*").order("id", { ascending: false }).limit(200);
  if (enqState.status) q = q.eq("status", enqState.status);
  if (enqState.due) q = q.lte("callback_date", today).in("status", ["new", "contacted", "follow_up"]);
  const [lq, cq, sq] = await Promise.all([q, sb.from("camps").select("*").order("camp_date", { ascending: false }), sb.from("staff").select("id,full_name,email,role,active").order("full_name")]);
  if (lq.error) fail(lq.error);
  const leads = lq.data || [], camps = cq.data || [], staff = (sq.data || []).filter(s => s.active && ["reception", "marketing", "admin"].includes(s.role));
  const run = async fn => { const { error } = await fn(); if (error) fail(error); else setFlash("Saved."); viewEnquiries(); };
  const campName = id => (camps.find(c => c.id === id) || {}).name;

  const row = l => {
    const st = h("select", {}, Object.entries(LEAD_ST).filter(([v]) => v !== "booked" || l.status === "booked").map(([v, t]) => h("option", { value: v, selected: v === l.status }, t)));
    const who = h("select", {}, h("option", { value: "" }, "Nobody"), staff.map(s => h("option", { value: s.id, selected: s.id === l.assigned_to }, s.full_name || s.email)));
    const cb = h("input", { type: "date", value: l.callback_date || "", disabled: !l.consent }), notes = h("input", { type: "text", maxlength: 1000, value: l.notes || "", placeholder: "Notes" });
    const booked = l.status === "booked";
    return h("tr", {},
      h("td", {}, h("b", {}, l.full_name), h("small", {}, l.phone), h("small", {}, LEAD_SRC[l.source] + (l.camp_id ? " · " + (campName(l.camp_id) || "camp") : "") + " · " + fmtDay(istDate(new Date(l.created_at))))),
      h("td", {}, l.interest || "—", h("small", {}, l.consent ? "Agreed to be contacted" : h("span", { class: "late" }, "No permission to call back"))),
      h("td", {}, booked ? h("span", { class: "badge s-paid" }, "Booked") : st), h("td", {}, who), h("td", {}, cb, l.callback_date && l.callback_date <= today && !booked ? h("small", { class: "late" }, "Call due") : null), h("td", {}, notes),
      h("td", {}, h("div", { class: "acts" },
        h("button", { class: "btn sm sec", onclick: () => run(() => sb.from("leads").update({ ...(booked ? {} : { status: st.value }), assigned_to: who.value || null, callback_date: cb.value || null, notes: notes.value.trim() || null }).eq("id", l.id)) }, "Save"),
        canBook && !booked && h("button", { class: "btn sm", onclick: () => bookLead(l) }, "Book appointment"))));
  };
  function bookLead(l) {
    const date = h("input", { type: "date", value: today, min: today }), doc = h("select", {}, h("option", { value: "" }, "Choose doctor"), doctors.filter(d => d.active).map(d => h("option", { value: d.id }, d.name + " — " + d.speciality)));
    const time = h("input", { type: "text", disabled: true, placeholder: "No fixed slots for this doctor" }), tf = slotField(() => doc.value, () => date.value, time);
    date.addEventListener("change", tf.load); doc.addEventListener("change", tf.load);
    dialog("Book: " + l.full_name, h("div", {}, h("label", { style: "margin-bottom:10px" }, "Doctor", doc), h("label", { style: "margin-bottom:10px" }, "Date", date), h("label", {}, "Time", tf.el)),
      async () => { if (!doc.value) { setFlash("Choose a doctor.", "err"); return viewEnquiries(); }
        const { error } = await sb.rpc("convert_lead", { p_lead: l.id, p_doctor: Number(doc.value), p_date: date.value, p_slot: tf.get().slot_time });
        if (error) fail(error); else setFlash("Appointment booked for " + fmtDay(date.value) + "."); viewEnquiries(); });
  }
  const nName = h("input", { type: "text", required: true, minlength: 2, maxlength: 80 }), nPhone = h("input", { type: "tel", required: true, pattern: "[0-9]{10}", maxlength: 10, placeholder: "10 digit mobile" });
  const nSrc = h("select", {}, Object.entries(LEAD_SRC).map(([v, t]) => h("option", { value: v, selected: v === "phone" }, t))), nInt = h("input", { type: "text", maxlength: 200, style: "min-width:200px" });
  const nCamp = h("select", {}, h("option", { value: "" }, "No camp"), camps.map(c => h("option", { value: c.id }, c.name + " · " + fmtDay(c.camp_date)))), nCons = h("input", { type: "checkbox" });
  const cName = h("input", { type: "text", required: true, minlength: 2, maxlength: 80 }), cDate = h("input", { type: "date", required: true }), cLoc = h("input", { type: "text", maxlength: 120 });

  shell("enquiries", h("div", {}, h("h1", {}, "Enquiries"),
    h("div", { class: "row" },
      h("label", {}, "Status", h("select", { onchange: e => { enqState.status = e.target.value; viewEnquiries(); } }, h("option", { value: "" }, "All"), Object.entries(LEAD_ST).map(([v, t]) => h("option", { value: v, selected: v === enqState.status }, t)))),
      h("label", { class: "inline" }, h("input", { type: "checkbox", checked: enqState.due, onchange: e => { enqState.due = e.target.checked; viewEnquiries(); } }), "Only calls due today or earlier"),
      me.role !== "reception" && h("button", { class: "btn sec", disabled: !leads.length, onclick: () => downloadCsv("enquiries.csv", ["Name", "Mobile", "Source", "Interest", "Status", "Callback", "Permission"],
        leads.map(l => [l.full_name, l.phone, LEAD_SRC[l.source], l.interest, LEAD_ST[l.status], l.callback_date, l.consent ? "yes" : "no"])) }, "Download CSV")),
    leads.length ? h("div", { class: "tablewrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Person", "Asked about", "Status", "Given to", "Call back on", "Notes", ""].map(t => h("th", {}, t)))), h("tbody", {}, leads.map(row)))) : h("div", { class: "card empty" }, "No enquiries here."),
    h("h2", {}, "Add an enquiry"),
    h("form", { class: "row", onsubmit: ev => { ev.preventDefault(); run(() => sb.from("leads").insert({ full_name: nName.value.trim(), phone: nPhone.value.trim(), source: nCamp.value ? "camp" : nSrc.value, interest: nInt.value.trim() || null, camp_id: nCamp.value ? Number(nCamp.value) : null, consent: nCons.checked })); } },
      h("label", {}, "Name", nName), h("label", {}, "Mobile", nPhone), h("label", {}, "Came from", nSrc), h("label", {}, "Health camp", nCamp), h("label", {}, "Asked about", nInt),
      h("label", { class: "inline" }, nCons, "Agreed to be called back"), h("button", { class: "btn" }, "Add")),
    h("h2", {}, "Health camps"),
    camps.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("thead", {}, h("tr", {}, ["Camp", "Date", "Place", "People registered"].map(t => h("th", {}, t)))),
      h("tbody", {}, camps.map(c => h("tr", {}, h("td", {}, c.name), h("td", {}, fmtDay(c.camp_date)), h("td", {}, c.location || "—"), h("td", {}, leads.filter(l => l.camp_id === c.id).length)))))) : h("div", { class: "card empty" }, "No camps yet."),
    canCamp && h("form", { class: "row", style: "margin-top:12px", onsubmit: ev => { ev.preventDefault(); run(() => sb.from("camps").insert({ name: cName.value.trim(), camp_date: cDate.value, location: cLoc.value.trim() || null })); } },
      h("label", {}, "New camp", cName), h("label", {}, "Date", cDate), h("label", {}, "Place", cLoc), h("button", { class: "btn sec" }, "Add camp")),
    h("p", { style: "color:var(--muted)" }, "To register someone at a camp, add an enquiry and choose the camp. Without their permission, a call-back date cannot be set.")));
}
