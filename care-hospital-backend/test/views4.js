const billHref = b => b && b.admission_id ? "#ibill/" + b.admission_id : "#bill/" + (b || {}).appointment_id;

/* one bill screen for both: OPD visit (id = appointment) and IPD stay (id = admission) */
async function viewBill(id, ipd) {
  loading("bills");
  let a, b;
  if (ipd) {
    const q = await sb.from("admissions").select("*, patients(id,full_name,phone,age,gender), doctors(name,speciality), beds(label, wards(name))").eq("id", id).maybeSingle();
    a = q.data; if (!a) { setFlash("Admission not found.", "err"); location.hash = "ipd"; return; }
    b = (await sb.from("bills").select("*").eq("admission_id", id).maybeSingle()).data;
    if (!b) { setFlash("Bill not found.", "err"); location.hash = "ipd"; return; }
  } else {
    const q = await sb.from("appointments").select(APPT + ", patients(id,full_name,phone,age,gender), doctors(name,speciality)").eq("id", id).maybeSingle();
    a = q.data; if (!a) { setFlash("Appointment not found.", "err"); location.hash = "today"; return; }
    b = (await sb.from("bills").select("*").eq("appointment_id", id).maybeSingle()).data;
    if (!b) {
      if (!["checked_in", "in_consultation", "completed"].includes(a.status)) { setFlash("A bill can be made only after the patient has checked in.", "err"); location.hash = "today"; return; }
      const ins = await sb.from("bills").insert({ appointment_id: id, patient_id: a.patient_id }).select("*").single();
      if (ins.error) { fail(ins.error); location.hash = "today"; return; }
      b = (await sb.from("bills").select("*").eq("id", ins.data.id).single()).data || ins.data;      // re-read: the doctor's fee is added after insert
    }
  }
  const [{ data: items }, { data: svcs }, { data: pays }] = await Promise.all([
    sb.from("bill_items").select("*").eq("bill_id", b.id).order("id"), sb.from("services").select("*").eq("active", true).order("name"), sb.from("payments").select("*").eq("bill_id", b.id).order("id")]);
  const priceList = svcs || [], payments = pays || [], admin = me.role === "admin", front = isFront();
  const staying = ipd && a.status === "admitted";
  const open = staying ? !["paid", "cancelled"].includes(b.status) : b.status === "unpaid";
  const canPay = staying || (["unpaid", "partial"].includes(b.status) && Number(b.due) > 0);
  const credit = Math.max(0, Number(b.paid_total) - Number(b.total));
  const p = a.patients || {}, d = a.doctors || {};
  const redo = () => viewBill(id, ipd);
  const act = async fn => { const { error } = await fn(); if (error) fail(error); redo(); };

  const desc = h("input", { type: "text", maxlength: 120, required: true, placeholder: "Item", style: "min-width:220px" });
  const qty = h("input", { type: "number", min: "0.01", step: "0.01", value: 1, required: true, style: "width:80px" });
  const rate = h("input", { type: "number", min: 0, step: "0.01", required: true, style: "width:110px", placeholder: "₹" });
  const svc = h("select", { onchange: e => { const x = priceList.find(v => String(v.id) === e.target.value); if (x) { desc.value = x.name; rate.value = Number(x.rate); } } },
    h("option", { value: "" }, "Price list…"), priceList.map(x => h("option", { value: x.id }, x.name + (Number(x.rate) ? " · " + rs(x.rate) : ""))));
  const disc = h("input", { type: "number", min: 0, step: "0.01", value: Number(b.discount), style: "width:110px" });
  const amt = h("input", { type: "number", min: "0.01", step: "0.01", value: Number(b.due) || "", required: true, style: "width:120px", ...(staying ? {} : { max: Number(b.due) }) });
  const mode = h("select", {}, MODES.map(m => h("option", { value: m }, m.toUpperCase())));
  const rAmt = h("input", { type: "number", min: "0.01", max: Number(b.paid_total), step: "0.01", value: credit || "", required: true, style: "width:120px" }), rMode = h("select", {}, MODES.map(m => h("option", { value: m }, m.toUpperCase()))), rNote = h("input", { type: "text", maxlength: 200, required: true, placeholder: "Reason for refund" });
  const checkout = async () => { const { error } = await sb.from("appointments").update({ status: "checked_out" }).eq("id", a.id); if (error) { fail(error); return redo(); } setFlash("Patient checked out."); location.hash = "today"; };
  const discharge = async ev => { const t = ev.currentTarget; if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "Tap again to discharge"; return; }
    const { data, error } = await sb.rpc("discharge_patient", { p_adm: a.id }); if (error) { fail(error); return redo(); }
    setFlash("Patient discharged. Total " + rs(data.total) + ", paid " + rs(data.paid) + (Number(data.credit) ? ". Refund due to patient: " + rs(data.credit) + " (admin)." : Number(data.due) ? ". Still due: " + rs(data.due) + "." : "."), Number(data.due) || Number(data.credit) ? "err" : "ok"); redo(); };

  shell(ipd ? "ipd" : "bills", h("div", {},
    h("a", { href: ipd ? "#ipd" : "#today", class: "noprint" }, ipd ? "← Back to admitted patients" : "← Back to appointments"),
    h("div", { class: "receipt-head" }, h("h1", { style: "margin:0" }, "CARE MULTISPECIALITY HOSPITAL"),
      h("div", {}, "New Taj Building, Chirag Nagar, Ghatkopar (W), Mumbai 400086 · 80979 96418")),
    h("h1", { style: "margin-top:8px" }, (ipd ? "Admission bill " : "Bill ") + b.bill_no + " ", billBadge(b.status), staying ? h("span", { class: "badge s-checked_in", style: "margin-left:4px" }, "Still admitted") : null),
    h("div", { class: "card", style: "margin-bottom:14px" },
      h("div", { class: "grid2" },
        h("div", {}, h("b", {}, p.full_name), h("div", {}, [uhid(p.id), p.phone, p.age != null ? p.age + "y" : "", p.gender].filter(Boolean).join(" · "))),
        h("div", {}, h("b", {}, d.name), h("div", {}, ipd ? ((a.beds || {}).wards || {}).name + ", bed " + (a.beds || {}).label + " · admitted " + fmtDT(a.admitted_at) + (a.discharged_at ? " · discharged " + fmtDT(a.discharged_at) : "")
          : d.speciality + " · " + fmtDay(a.appt_date))))),
    h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, h("th", {}, "Item"), h("th", { class: "num" }, "Qty"), h("th", { class: "num" }, "Rate"), h("th", { class: "num" }, "Amount"), open && h("th", { class: "noprint" }, ""))),
      h("tbody", {},
        (items || []).map(i => h("tr", {}, h("td", {}, i.description), h("td", { class: "num" }, Number(i.qty)), h("td", { class: "num" }, rs(i.rate)), h("td", { class: "num" }, rs(i.amount)),
          open && h("td", { class: "noprint" }, h("button", { class: "btn sm danger", onclick: () => act(() => sb.from("bill_items").delete().eq("id", i.id)) }, "Remove")))),
        !(items || []).length && h("tr", {}, h("td", { colspan: 5, class: "empty" }, "No items yet.")),
        [["Subtotal", rs(b.subtotal)], Number(b.discount) > 0 && ["Discount", "−" + rs(b.discount)], ["Total", rs(b.total), 1], [ipd ? "Paid / advance" : "Paid", rs(b.paid_total)],
          credit > 0 ? ["Advance left over", rs(credit), 1] : ["Balance due", rs(b.due), 1]].filter(Boolean).map(([l, v, bold]) =>
          h("tr", {}, h("td", { colspan: 3, class: "num" }, bold ? h("b", {}, l) : l), h("td", { class: "num" }, bold ? h("b", {}, v) : v), open && h("td", { class: "noprint" })))))),
    open && h("form", { class: "row noprint", style: "margin-top:14px", onsubmit: ev => { ev.preventDefault(); const x = priceList.find(v => String(v.id) === svc.value && v.name === desc.value.trim());
        act(() => sb.from("bill_items").insert({ bill_id: b.id, service_id: x ? x.id : null, description: desc.value.trim(), qty: Number(qty.value), rate: Number(rate.value) })); } },
      h("label", {}, "From price list", svc), h("label", {}, "Item", desc), h("label", {}, "Qty", qty), h("label", {}, "Rate", rate), h("button", { class: "btn sec" }, "Add"),
      staying && h("button", { class: "btn sec", type: "button", onclick: () => act(() => sb.rpc("room_charges", { p_adm: a.id })) }, "Update room charges")),
    (open || admin) && b.status !== "cancelled" && h("div", { class: "row noprint", style: "margin-top:10px" },
      h("label", {}, "Discount (₹)", disc), h("button", { class: "btn sec", onclick: () => act(() => sb.from("bills").update({ discount: Number(disc.value || 0) }).eq("id", b.id)) }, "Apply discount"),
      !ipd && open && !payments.length && h("button", { class: "btn danger", style: "margin-left:auto", onclick: ev => { const t = ev.currentTarget; if (!t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "Tap again to cancel this bill"; return; } act(() => sb.from("bills").update({ status: "cancelled" }).eq("id", b.id)); } }, "Cancel bill")),

    canPay && h("form", { class: "row noprint card", style: "margin-top:14px", onsubmit: ev => { ev.preventDefault(); const btn = ev.currentTarget.querySelector("button"); btn.disabled = true;
        act(() => sb.from("payments").insert({ bill_id: b.id, amount: Number(amt.value), mode: mode.value })); } },
      h("label", {}, staying ? "Advance / payment (₹)" : "Amount received (₹)", amt), h("label", {}, "Payment by", mode), h("button", { class: "btn" }, "Payment received"),
      h("span", { style: "align-self:center;color:var(--muted)" }, staying ? "Advance can be taken before the charges are added." : "Enter a smaller amount to take a part payment.")),

    payments.length ? h("div", {}, h("h2", {}, "Payments"), h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("tbody", {}, payments.map(y => h("tr", {}, h("td", {}, fmtDT(y.at)), h("td", {}, y.kind === "refund" ? "Refund" : "Payment"), h("td", {}, y.mode.toUpperCase()),
        h("td", { class: "num" }, (y.kind === "refund" ? "−" : "") + rs(y.amount)), h("td", {}, y.note || ""))))))) : null,
    admin && Number(b.paid_total) > 0 && h("form", { class: "row noprint", style: "margin-top:12px", onsubmit: ev => { ev.preventDefault(); act(() => sb.from("payments").insert({ bill_id: b.id, kind: "refund", amount: Number(rAmt.value), mode: rMode.value, note: rNote.value.trim() })); } },
      h("label", {}, "Refund (₹), admin only", rAmt), h("label", {}, "Paid back by", rMode), h("label", {}, "Reason", rNote), h("button", { class: "btn danger" }, "Refund")),

    h("div", { class: "row noprint", style: "margin-top:14px" },
      h("button", { class: "btn sec", onclick: () => window.print() }, "Print"),
      staying && front && h("button", { class: "btn", onclick: discharge }, "Discharge patient"),
      staying && front && h("span", { style: "color:var(--muted)" }, "Room charges are added at discharge. The balance must be paid first; an admin can approve discharge with dues."),
      !ipd && a.status === "completed" && b.status === "paid" && h("button", { class: "btn", onclick: checkout }, "Check out patient"),
      !ipd && a.status === "completed" && b.status !== "paid" && b.status !== "cancelled" && admin && h("button", { class: "btn sec", onclick: checkout }, "Check out with " + rs(b.due) + " due (admin)"),
      !ipd && a.status === "completed" && b.status !== "paid" && !admin && h("span", { style: "color:var(--muted)" }, "Check-out opens when the bill is fully paid. An admin can approve check-out with dues."),
      !ipd && !["completed", "checked_out"].includes(a.status) && h("span", { style: "color:var(--muted)" }, "Check-out opens once the consult is marked done."))));
}

/* ---------- admitted patients and beds ---------- */
async function viewIpd() {
  loading("ipd");
  const front = isFront();
  const [wq, bq, aq] = await Promise.all([sb.from("wards").select("*").eq("active", true).order("id"), sb.from("beds").select("*").eq("active", true).order("id"),
    sb.from("admissions").select("*, patients(id,full_name,phone), doctors(name)" + (canBill() ? ", bills(id,total,paid_total,due,status)" : "")).eq("status", "admitted").order("admitted_at")]);
  if (aq.error) fail(aq.error);
  const wards = wq.data || [], beds = bq.data || [], adm = aq.data || [];
  const byBed = new Map(adm.map(a => [a.bed_id, a])), free = beds.filter(b => !byBed.has(b.id));
  const wardOf = b => wards.find(w => w.id === b.ward_id) || {};
  const days = a => Math.max(1, Math.ceil((Date.now() - new Date(a.admitted_at)) / 864e5));
  const bedOpts = () => wards.flatMap(w => free.filter(b => b.ward_id === w.id).map(b => h("option", { value: b.id }, w.name + " · bed " + b.label + " · " + rs(w.daily_rate) + "/day")));
  const run = async (fn, msg) => { const { error } = await fn(); if (error) fail(error); else if (msg) setFlash(msg); viewIpd(); };

  let picked = null;
  const phone = h("input", { type: "tel", inputmode: "numeric", maxlength: 10, pattern: "[0-9]{10}", required: true, placeholder: "10 digit mobile" }), name = h("input", { type: "text", maxlength: 80, required: true });
  const doc = h("select", { required: true }, h("option", { value: "" }, "Choose doctor"), doctors.filter(d => d.active).map(d => h("option", { value: d.id }, d.name + " — " + d.speciality)));
  const bed = h("select", { required: true }, h("option", { value: "" }, free.length ? "Choose bed" : "No free bed"), bedOpts()), matches = h("div", {});
  phone.addEventListener("input", async () => {
    picked = null; matches.replaceChildren();
    const v = phone.value.replace(/\D/g, ""); if (v.length !== 10) return;
    const { data } = await sb.from("patients").select("*").eq("phone", v).limit(6);
    if (data && data.length) matches.replaceChildren(h("div", { class: "card", style: "margin-bottom:12px" }, h("b", {}, "Already registered on this number:"),
      data.map(p => h("div", { style: "margin-top:6px" }, h("button", { class: "btn sm sec", type: "button", onclick: () => { picked = p; name.value = p.full_name; matches.replaceChildren(h("div", { class: "msg ok" }, "Existing patient " + uhid(p.id) + " selected.")); } }, p.full_name + " · " + uhid(p.id))))));
  });
  async function admit(ev) {
    ev.preventDefault();
    try {
      let pid = picked && picked.id;
      if (!pid) { const { data, error } = await sb.from("patients").insert({ full_name: name.value.trim(), phone: phone.value.replace(/\D/g, "") }).select("id").single(); if (error) throw error; pid = data.id; }
      const { error } = await sb.rpc("admit_patient", { p_patient: pid, p_doctor: Number(doc.value), p_bed: Number(bed.value) }); if (error) throw error;
      setFlash("Patient admitted.");
    } catch (e) { fail(e); }
    viewIpd();
  }
  function moveDialog(a) {
    const to = h("select", {}, h("option", { value: "" }, free.length ? "Choose bed" : "No free bed"), bedOpts());
    dialog("Move " + ((a.patients || {}).full_name || ""), h("label", {}, "New bed", to), () => { if (to.value) run(() => sb.rpc("transfer_bed", { p_adm: a.id, p_bed: Number(to.value) }), "Patient moved."); });
  }

  shell("ipd", h("div", {}, h("h1", {}, "Admitted patients"),
    h("div", { class: "stats" }, [["Beds in use", adm.length + " of " + beds.length], ["Free beds", free.length]].map(([l, v]) => h("div", { class: "stat" }, h("b", {}, v), h("span", {}, l))),
      wards.map(w => { const all = beds.filter(b => b.ward_id === w.id); return h("div", { class: "stat" }, h("b", {}, all.filter(b => byBed.has(b.id)).length + " / " + all.length), h("span", {}, w.name)); })),
    wards.map(w => h("div", {}, h("h2", {}, w.name + " · " + rs(w.daily_rate) + " per day"),
      h("div", { class: "acts" }, beds.filter(b => b.ward_id === w.id).map(b => { const a = byBed.get(b.id);
        return h("span", { class: "badge " + (a ? "s-completed" : "s-paid"), style: "padding:8px 12px;font-size:13px" }, b.label + (a ? " · " + ((a.patients || {}).full_name || "") : " · free")); })))),

    h("h2", {}, "Who is admitted"),
    adm.length ? h("div", { class: "tablewrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Patient", "Doctor", "Bed", "Since", canBill() && "Bill", ""].filter(Boolean).map(t => h("th", {}, t)))),
      h("tbody", {}, adm.map(a => { const b = beds.find(x => x.id === a.bed_id) || {}, bl = one(a.bills), p = a.patients || {};
        const cr = bl ? Number(bl.paid_total) - Number(bl.total) : 0;
        return h("tr", {}, h("td", {}, h("b", {}, p.full_name), h("small", {}, p.phone)), h("td", {}, (a.doctors || {}).name), h("td", {}, wardOf(b).name, h("small", {}, "bed " + b.label)),
          h("td", {}, fmtDT(a.admitted_at), h("small", {}, "day " + days(a))),
          canBill() && h("td", {}, bl ? "Charges " + rs(bl.total) : "—", bl && h("small", {}, "Advance / paid " + rs(bl.paid_total) + (cr > 0 ? " · " + rs(cr) + " left over" : " · due " + rs(bl.due)))),
          h("td", {}, h("div", { class: "acts" }, canBill() && h("a", { class: "btn sm", href: "#ibill/" + a.id, style: "text-decoration:none" }, "Bill / advance / discharge"),
            front && h("button", { class: "btn sm sec", onclick: () => moveDialog(a) }, "Move bed")))); })))) : h("div", { class: "card empty" }, "No one is admitted."),

    front && h("div", {}, h("h2", {}, "Admit a patient"),
      h("form", { class: "card", style: "max-width:760px", onsubmit: admit },
        h("div", { class: "grid2" }, h("label", {}, "Mobile number", phone), h("label", {}, "Patient name", name)), matches,
        h("div", { class: "row", style: "margin-top:12px" }, h("label", { style: "flex:1;min-width:240px" }, "Doctor", doc), h("label", { style: "flex:1;min-width:240px" }, "Bed", bed)),
        h("button", { class: "btn", disabled: !free.length }, "Admit")))));
}
