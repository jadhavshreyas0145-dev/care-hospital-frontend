def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)
def cut(s, start, end, new):
    i = s.index(start); j = s.index(end, i); return s[:i] + new + s[j:]

p = 'site/app.html'; s = open(p, encoding='utf-8').read()

# nav + router
s = rep(s, 'admin: ["owner", "today", "new", "patients", "bills", "enquiries",', 'admin: ["owner", "today", "new", "patients", "ipd", "bills", "enquiries",')
s = rep(s, 'reception: ["today", "new", "patients", "bills", "enquiries", "team"],', 'reception: ["today", "new", "patients", "ipd", "bills", "enquiries", "team"],')
s = rep(s, 'doctor: ["today", "team"],', 'doctor: ["today", "ipd", "team"],')
s = rep(s, 'billing: ["today", "bills", "team"],', 'billing: ["today", "ipd", "bills", "team"],')
s = rep(s, 'const TITLES = { owner: "Owner dashboard",', 'const TITLES = { ipd: "Admitted patients", owner: "Owner dashboard",')
s = rep(s, '  if (view === "bill" && canBill()) return viewBill(Number(arg));', '  if (view === "bill" && canBill()) return viewBill(Number(arg), false);\n  if (view === "ibill" && canBill()) return viewBill(Number(arg), true);')
s = rep(s, "team: viewTeam, owner: viewOwner, enquiries: viewEnquiries })[view]();", "team: viewTeam, owner: viewOwner, enquiries: viewEnquiries, ipd: viewIpd })[view]();")

# hospital's decision: the front desk marks "consult done" (no notes box for them; notes belong to the doctor)
s = rep(s, '''  if ((me.role === "doctor" || me.role === "admin") && s === "in_consultation")
    acts.push(h("button", { class: "btn sm", onclick: () => completeDialog(a) }, "Consult done"));''',
        '''  if ((me.role === "doctor" || me.role === "admin") && s === "in_consultation")
    acts.push(h("button", { class: "btn sm", onclick: () => completeDialog(a) }, "Consult done"));
  else if (me.role === "reception" && s === "in_consultation") acts.push(go("Consult done", "completed"));''')

# billing page links work for IPD bills too
s = rep(s, 'sb.from("payments").select("*, bills(bill_no, appointment_id, patients(full_name, phone))")', 'sb.from("payments").select("*, bills(bill_no, appointment_id, admission_id, patients(full_name, phone))")')
s = rep(s, 'sb.from("bills").select("id,bill_no,appointment_id,total,due,status,created_at, patients(full_name,phone)")', 'sb.from("bills").select("id,bill_no,appointment_id,admission_id,total,due,status,created_at, patients(full_name,phone)")')
s = rep(s, 'h("td", {}, h("a", { class: "btn sm sec", href: "#bill/" + (p.bills || {}).appointment_id, style: "text-decoration:none" }, "Open"))))))) : h("div", { class: "card empty" }, "No payments on this day."),',
        'h("td", {}, h("a", { class: "btn sm sec", href: billHref(p.bills), style: "text-decoration:none" }, "Open"))))))) : h("div", { class: "card empty" }, "No payments on this day."),')
s = rep(s, 'h("td", {}, h("a", { class: "btn sm sec", href: "#bill/" + b.appointment_id, style: "text-decoration:none" }, "Open"))))))) : h("div", { class: "card empty" }, "Nothing pending."),',
        'h("td", {}, h("a", { class: "btn sm sec", href: billHref(b), style: "text-decoration:none" }, "Open"))))))) : h("div", { class: "card empty" }, "Nothing pending."),')

# owner dashboard: beds in use
s = rep(s, '      stat("Still to collect", rs(n("dues_all")), "all open bills")),', '      stat("Still to collect", rs(n("dues_all")), "all open bills"), stat("Beds in use now", n("admitted_now") + " of " + n("beds"))),')

# setup: wards and beds
s = rep(s, 'sb.from("services").select("*").order("name"), sb.from("settings").select("*")]);', 'sb.from("services").select("*").order("name"), sb.from("settings").select("*")]);\n  const [wq, bq] = await Promise.all([sb.from("wards").select("*").order("id"), sb.from("beds").select("*").order("id")]);\n  const wName = h("input", { type: "text", required: true, minlength: 2, maxlength: 60 }), wRate = h("input", { type: "number", min: 0, step: 1, required: true, style: "width:110px" }), wKind = h("select", {}, ["general", "private", "icu"].map(k => h("option", { value: k }, k)));\n  const bWard = h("select", { required: true }, (wq.data || []).map(w => h("option", { value: w.id }, w.name))), bLabel = h("input", { type: "text", required: true, maxlength: 20, placeholder: "e.g. G11", style: "width:110px" });')
s = rep(s, '    h("h2", {}, "Discount limit"),', '''    h("h2", {}, "Wards and beds"),
    h("p", { style: "color:var(--muted)" }, "These wards, bed counts and rates were filled in as a starting guess. Change them to match the hospital."),
    h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("thead", {}, h("tr", {}, ["Ward", "Beds", "Rate per day (₹)", "Active", ""].map(t => h("th", {}, t)))),
      h("tbody", {}, (wq.data || []).map(w => { const r = h("input", { type: "number", min: 0, step: 1, value: Number(w.daily_rate) }), a = h("input", { type: "checkbox", checked: !!w.active });
        return h("tr", {}, h("td", {}, h("b", {}, w.name), h("small", {}, w.kind)), h("td", {}, (bq.data || []).filter(b => b.ward_id === w.id && b.active).map(b => b.label).join(", ") || "—"), h("td", {}, r), h("td", {}, a),
          h("td", {}, h("button", { class: "btn sm", onclick: () => run(sb.from("wards").update({ daily_rate: Number(r.value || 0), active: a.checked }).eq("id", w.id)) }, "Save"))); })))),
    h("form", { class: "row", style: "margin-top:12px", onsubmit: sub(() => sb.from("beds").insert({ ward_id: Number(bWard.value), label: bLabel.value.trim() })) },
      h("label", {}, "Add a bed to", bWard), h("label", {}, "Bed name", bLabel), h("button", { class: "btn sec" }, "Add bed")),
    h("form", { class: "row", onsubmit: sub(() => sb.from("wards").insert({ name: wName.value.trim(), kind: wKind.value, daily_rate: Number(wRate.value || 0) })) },
      h("label", {}, "Add a ward", wName), h("label", {}, "Type", wKind), h("label", {}, "Rate per day", wRate), h("button", { class: "btn sec" }, "Add ward")),
    h("h2", {}, "Discount limit"),''')
s = rep(s, 'export: "Download", payments: "Payment",', 'export: "Download", admissions: "Admission", wards: "Ward", beds: "Bed", payments: "Payment",')

# new bill screen + admitted patients screen
s = cut(s, "async function viewBill(apptId) {", "/* ---------- owner dashboard (admin) ---------- */", open('test/views4.js', encoding='utf-8').read() + "\n")
open(p, 'w', encoding='utf-8').write(s)

p = 'test/ui.mjs'; t = open(p, encoding='utf-8').read()
t = rep(t, "  patients: [pat],", "  patients: [pat], wards: [{ id: 1, name: 'General ward', kind: 'general', daily_rate: 1000, active: true }], beds: [{ id: 1, ward_id: 1, label: 'G1', active: true }, { id: 2, ward_id: 1, label: 'G2', active: true }], admissions: [{ id: 1, patient_id: 1, doctor_id: 2, bed_id: 1, status: 'admitted', admitted_at: now, patients: pat, doctors: doc, beds: { label: 'G1', wards: { name: 'General ward' } }, bills: { id: 5, total: 750, paid_total: 2000, due: 0, status: 'partial' } }],")
t = rep(t, "'team', 'owner', 'enquiries'];", "'team', 'owner', 'enquiries', 'ipd', 'ibill/1'];")
open(p, 'w', encoding='utf-8').write(t)
print('ui patched')
