import sys
def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:80])
    return s.replace(a, b)
def cut(s, start, end, new):
    i = s.index(start); j = s.index(end, i); return s[:i] + new + s[j:]

p = 'site/app.html'; s = open(p).read()

# ---- CSS: sidebar ----
s = rep(s, "  .receipt-head{display:none}", """  .s-emerg{background:#b3261e;color:#fff}
  .late{color:var(--red);font-weight:700}
  .inline{display:flex;gap:6px;align-items:center;flex-direction:row;font-weight:600;color:var(--ink)}
  td input[type=text],td input[type=number]{width:100%;min-width:70px}
  @media(min-width:960px){
    .app{display:grid;grid-template-columns:230px 1fr;min-height:100vh}
    .bar{flex-direction:column;align-items:stretch;padding:18px 12px;position:sticky;top:0;height:100vh;flex-wrap:nowrap}
    .tabs{flex-direction:column}
    .bar .who{margin:auto 0 0;display:flex;flex-direction:column;gap:8px}
  }
  .receipt-head{display:none}""")
s = rep(s, "    .bar,.noprint{display:none!important}", "    .bar,.noprint{display:none!important}\n    .app{display:block}")

# ---- constants / nav / helpers ----
s = rep(s, """const NAV = {
  admin: ["today", "new", "patients", "bills", "staff", "activity"],
  reception: ["today", "new", "patients", "bills"],
  doctor: ["today"],
  billing: ["today", "bills"],
};
const TITLES = { today: "Appointments", new: "New appointment", patients: "Patients", bills: "Billing", staff: "Staff & access", activity: "Staff activity" };""", """const NAV = {
  admin: ["today", "new", "patients", "bills", "setup", "staff", "activity", "marketing"],
  reception: ["today", "new", "patients", "bills"],
  doctor: ["today"],
  billing: ["today", "bills"],
  marketing: ["marketing"],
};
const TITLES = { today: "Appointments", new: "New appointment", patients: "Patients", bills: "Billing", setup: "Doctors & prices", staff: "Staff & access", activity: "Staff activity", marketing: "Marketing numbers" };
const APPT = "id,patient_id,doctor_id,appt_date,appt_time,source,heard_from,priority,status,token_no,confirmed_at,checked_in_at,consult_start_at,consult_end_at,checked_out_at,cancelled_at,created_at";
const HEARD = { google: "Google", meta: "Facebook / Instagram", website: "Website", referral: "Doctor / friend referral", camp: "Health camp", walk_by: "Saw the hospital", other: "Other" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const home = () => (NAV[me.role] || ["today"])[0];

// reason and notes come from a function that returns only what this role may see
async function withNotes(rows) {
  if (!rows.length || !["reception", "doctor", "admin"].includes(me.role)) return rows;
  const { data } = await sb.rpc("clinical_notes", { p_ids: rows.map(r => r.id) });
  const m = new Map((data || []).map(x => [x.appointment_id, x]));
  rows.forEach(r => { const x = m.get(r.id); if (x) { r.reason = x.reason; r.notes = x.notes; } });
  return rows;
}
function downloadCsv(name, header, rows) {
  const esc = v => { v = v == null ? "" : String(v); if (/^[=+\\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const csv = [header, ...rows].map(r => r.map(esc).join(",")).join("\\r\\n");
  const a = h("a", { href: URL.createObjectURL(new Blob(["\\ufeff" + csv], { type: "text/csv" })), download: name });
  document.body.append(a); a.click(); a.remove();
  sb.rpc("log_event", { p_action: "export", p_detail: name + " (" + rows.length + " rows)" });   // every export is recorded
}
function dialog(title, body, onSave) {
  const dlg = h("dialog", { style: "border:0;border-radius:12px;padding:20px;max-width:460px;width:92%" });
  const shut = () => { dlg.close(); dlg.remove(); };
  dlg.append(h("h2", { style: "margin-top:0" }, title), body,
    h("div", { class: "row", style: "margin:14px 0 0" }, h("button", { class: "btn", onclick: () => { shut(); onSave(); } }, "Save"), h("button", { class: "btn sec", onclick: shut }, "Back")));
  document.body.append(dlg); dlg.showModal();
}""")

# ---- idle sign-out + shell wrapper ----
s = rep(s, """async function signOut() { try { await sb.rpc("log_event", { p_action: "logout" }); } catch (e) {} await sb.auth.signOut(); me = null; location.hash = ""; renderAuth(); }""", """async function signOut(message) { try { await sb.rpc("log_event", { p_action: "logout" }); } catch (e) {} await sb.auth.signOut(); me = null; clearInterval(timer); clearTimeout(idleT); location.hash = ""; renderAuth(typeof message === "string" ? message : null); }
let idleT = null;
function armIdle() { clearTimeout(idleT); if (me) idleT = setTimeout(() => signOut("Signed out after 30 minutes without activity. Please sign in again."), 30 * 60 * 1000); }
["click", "keydown", "touchstart"].forEach(e => document.addEventListener(e, armIdle, { passive: true }));""")
assert s.count("onclick: signOut }") == 2
s = s.replace("onclick: signOut }", "onclick: () => signOut() }")
s = rep(s, "  window.onhashchange = route;\n  route();", "  window.onhashchange = route;\n  armIdle();\n  route();")
s = rep(s, '  root.replaceChildren(\n    h("div", { class: "bar" },', '  root.replaceChildren(h("div", { class: "app" },\n    h("div", { class: "bar" },')
s = rep(s, '    h("main", {}, takeFlash(), body));', '    h("main", {}, takeFlash(), body)));')

# ---- router ----
s = rep(s, """  const [view, arg] = (location.hash.slice(1) || "today").split("/");""", """  const [view, arg] = (location.hash.slice(1) || home()).split("/");""")
s = rep(s, """  if (!nav.includes(view)) { location.hash = "today"; return; }""", """  if (!nav.includes(view)) { location.hash = home(); return; }""")
s = rep(s, "activity: () => viewActivity() })[view]();", "activity: () => viewActivity(), setup: viewSetup, marketing: viewMarketing })[view]();")

# ---- board ----
s = rep(s, """  const sel = "*, patients(id,full_name,phone,age,gender), doctors(name,speciality)" + (canBill() ? ", bills(id,status,total)" : "");""", """  const sel = APPT + ", patients(id,full_name,phone,age,gender), doctors(name,speciality)" + (canBill() ? ", bills(id,status,total)" : "");""")
s = rep(s, """  const all = data || [];
  const rows = board.status""", """  const all = await withNotes(data || []);
  all.sort((a, b) => b.priority - a.priority);          // emergencies first, then token order
  const rows = board.status""")
s = rep(s, """  if (isFront() || me.role === "doctor") {
    if (s === "checked_in") acts.push(go("Start consult", "in_consultation"));
  }""", """  if (isFront() || me.role === "doctor") {
    if (s === "checked_in") acts.push(go("Start consult", "in_consultation"));
    if (["confirmed", "checked_in"].includes(s)) acts.push(h("button", { class: "btn sm sec", onclick: async () => {
      const { error } = await sb.from("appointments").update({ priority: a.priority ? 0 : 1 }).eq("id", a.id); if (error) fail(error); viewToday(true); } }, a.priority ? "Remove emergency" : "Emergency"));
  }
  if (isFront() && ["requested", "confirmed"].includes(s)) acts.push(h("button", { class: "btn sm sec", onclick: () => rescheduleDialog(a) }, "Reschedule"));""")
s = rep(s, """    h("td", {}, badge(s), h("small", {}, a.source === "website" ? "Online" : a.source === "phone" ? "Phone" : "Walk-in")),
    h("td", {}, a.checked_in_at ? "In " + fmtTime(a.checked_in_at) : "—",""", """    h("td", {}, badge(s), a.priority ? h("span", { class: "badge s-emerg", style: "margin-left:4px" }, "EMERGENCY") : null,
      h("small", {}, a.source === "website" ? "Online" : a.source === "phone" ? "Phone" : "Walk-in")),
    h("td", {}, a.checked_in_at ? "In " + fmtTime(a.checked_in_at) : "—", waitNote(a),""")
s = rep(s, "async function setStatus(a, to, btn, extra) {", """function waitNote(a) {
  if (a.status !== "checked_in" || !a.checked_in_at) return null;
  const m = Math.max(0, Math.floor((Date.now() - new Date(a.checked_in_at)) / 60000));
  return h("small", { class: m >= 30 ? "late" : "" }, "Waiting " + m + " min");
}
function rescheduleDialog(a) {
  const date = h("input", { type: "date", value: a.appt_date, min: istDate() });
  const doc = h("select", {}, doctors.filter(d => d.active || d.id === a.doctor_id).map(d => h("option", { value: d.id, selected: d.id === a.doctor_id }, d.name)));
  const time = h("input", { type: "text", maxlength: 20, value: a.appt_time || "", placeholder: "e.g. 6:30 pm" });
  dialog("Reschedule: " + ((a.patients || {}).full_name || ""), h("div", {}, h("label", { style: "margin-bottom:10px" }, "Date", date), h("label", { style: "margin-bottom:10px" }, "Doctor", doc), h("label", {}, "Time", time)),
    async () => { const { error } = await sb.from("appointments").update({ appt_date: date.value, doctor_id: Number(doc.value), appt_time: time.value.trim() || null }).eq("id", a.id);
      if (error) fail(error); else { setFlash("Appointment moved to " + fmtDay(date.value) + "."); board.date = date.value; } viewToday(); });
}
async function setStatus(a, to, btn, extra) {""")

# ---- new appointment ----
s = rep(s, """  const reason = h("input", { type: "text", maxlength: 300, style: "width:100%" });
  const matches = h("div", {});""", """  const reason = h("input", { type: "text", maxlength: 300, style: "width:100%" });
  const heard = h("select", {}, h("option", { value: "" }, "Not asked"), Object.entries(HEARD).map(([v, t]) => h("option", { value: v }, t)));
  const consent = h("input", { type: "checkbox" }), emerg = h("input", { type: "checkbox" });
  const matches = h("div", {});""")
s = rep(s, """gender: gender.value || null }).select("id").single();""", """gender: gender.value || null, comm_consent: consent.checked, consent_at: consent.checked ? new Date().toISOString() : null }).select("id").single();""")
s = rep(s, """reason: reason.value.trim() || null, source: source.value, status: "confirmed" }).select("id").single();""", """reason: reason.value.trim() || null, source: source.value, heard_from: heard.value || null, priority: emerg.checked ? 1 : 0, status: "confirmed" }).select("id").single();""")
s = rep(s, """      h("label", { style: "margin-bottom:16px" }, "Reason for visit", reason),""", """      h("label", { style: "margin-bottom:12px" }, "Reason for visit", reason),
      h("div", { class: "row" }, h("label", {}, "How did they hear about us?", heard),
        h("label", { class: "inline" }, emerg, "Emergency (seen first)"),
        h("label", { class: "inline" }, consent, "Patient agrees to calls / WhatsApp from the hospital")),""")

# ---- patient page ----
s = rep(s, """sb.from("appointments").select("*, doctors(name,speciality), bills(id,status,total,bill_no)").eq("patient_id", id).order("appt_date", { ascending: false }).order("id", { ascending: false })]);
  if (!p) { setFlash("Patient not found.", "err"); location.hash = "patients"; return; }""", """sb.from("appointments").select(APPT + ", doctors(name,speciality), bills(id,status,total,bill_no)").eq("patient_id", id).order("appt_date", { ascending: false }).order("id", { ascending: false })]);
  if (!p) { setFlash("Patient not found.", "err"); location.hash = "patients"; return; }
  await withNotes(ap || []);
  const setContact = async patch => { const { error } = await sb.from("patients").update(patch).eq("id", id); if (error) fail(error); viewPatient(id); };""")
s = rep(s, """    h("h2", {}, "Visits"),""", """    h("div", { class: "card row", style: "align-items:center" },
      h("span", {}, "Contact permission: ", h("b", {}, p.opt_out ? "Do not contact" : p.comm_consent ? "Agreed" + (p.consent_at ? " on " + fmtDT(p.consent_at) : "") : "Not given")),
      !p.opt_out && !p.comm_consent && h("button", { class: "btn sm sec", onclick: () => setContact({ comm_consent: true, consent_at: new Date().toISOString() }) }, "Patient agreed"),
      !p.opt_out && h("button", { class: "btn sm danger", onclick: () => setContact({ opt_out: true, comm_consent: false }) }, "Patient said do not contact"),
      p.opt_out && h("button", { class: "btn sm sec", onclick: () => setContact({ opt_out: false }) }, "Remove do-not-contact")),
    h("h2", {}, "Visits"),""")

# ---- bills: export + price list ----
s = rep(s, """    h("div", { class: "row noprint" }, h("label", {}, "Date", h("input", { type: "date", value: billsState.date, onchange: e => { billsState.date = e.target.value || istDate(); viewBills(); } }))),""", """    h("div", { class: "row noprint" }, h("label", {}, "Date", h("input", { type: "date", value: billsState.date, onchange: e => { billsState.date = e.target.value || istDate(); viewBills(); } })),
      h("button", { class: "btn sec", disabled: !rows.length, onclick: () => downloadCsv("bills-" + billsState.date + ".csv", ["Bill no", "Patient", "Mobile", "Doctor", "Subtotal", "Discount", "Total", "Status", "Mode", "Paid at"],
        rows.map(b => [b.bill_no, (b.patients || {}).full_name, (b.patients || {}).phone, ((b.appointments || {}).doctors || {}).name, b.subtotal, b.discount, b.total, b.status, b.payment_mode, b.paid_at ? fmtDT(b.paid_at) : ""])) }, "Download CSV")),""")
s = rep(s, """  const { data: a } = await sb.from("appointments").select("*, patients(id,full_name,phone,age,gender), doctors(name,speciality)").eq("id", apptId).maybeSingle();""", """  const { data: a } = await sb.from("appointments").select(APPT + ", patients(id,full_name,phone,age,gender), doctors(name,speciality)").eq("id", apptId).maybeSingle();""")
s = rep(s, """  const { data: items } = await sb.from("bill_items").select("*").eq("bill_id", b.id).order("id");""", """  const [{ data: items }, { data: svcs }] = await Promise.all([
    sb.from("bill_items").select("*").eq("bill_id", b.id).order("id"), sb.from("services").select("*").eq("active", true).order("name")]);
  const priceList = svcs || [];""")
s = rep(s, """  const disc = h("input", { type: "number", min: 0, step: "0.01", value: Number(b.discount), style: "width:110px" });""", """  const svc = h("select", { onchange: e => { const x = priceList.find(v => String(v.id) === e.target.value); if (x) { desc.value = x.name; rate.value = Number(x.rate); } } },
    h("option", { value: "" }, "Price list\\u2026"), priceList.map(x => h("option", { value: x.id }, x.name + (Number(x.rate) ? " \\u00B7 " + rs(x.rate) : ""))));
  const disc = h("input", { type: "number", min: 0, step: "0.01", value: Number(b.discount), style: "width:110px" });""")
s = rep(s, """act(() => sb.from("bill_items").insert({ bill_id: b.id, description: desc.value.trim(), qty: Number(qty.value), rate: Number(rate.value) })); } },
      h("label", {}, "Add item", desc),""", """const x = priceList.find(v => String(v.id) === svc.value && v.name === desc.value.trim());
        act(() => sb.from("bill_items").insert({ bill_id: b.id, service_id: x ? x.id : null, description: desc.value.trim(), qty: Number(qty.value), rate: Number(rate.value) })); } },
      h("label", {}, "From price list", svc), h("label", {}, "Item", desc),""")
s = cut(s, "const PRESETS = [", "async function viewBill(", "")
s = rep(s, """    h("datalist", { id: "presets" }, PRESETS.map(x => h("option", { value: x }))),\n""", "")
s = rep(s, """const desc = h("input", { type: "text", list: "presets", maxlength: 120,""", """const desc = h("input", { type: "text", maxlength: 120,""")

# ---- exports + roles ----
s = rep(s, """h("label", {}, "Search", q), h("button", { class: "btn" }, "Search")),""", """h("label", {}, "Search", q), h("button", { class: "btn" }, "Search"),
      me.role === "admin" && h("button", { class: "btn sec", type: "button", disabled: !rows.length, onclick: () => downloadCsv("patients-page-" + (page + 1) + ".csv", ["ID", "Name", "Mobile", "Age", "Gender", "Registered", "Contact OK", "Do not contact"],
        rows.map(p => [uhid(p.id), p.full_name, p.phone, p.age, p.gender, fmtDT(p.created_at), p.comm_consent ? "yes" : "no", p.opt_out ? "yes" : "no"])) }, "Download CSV")),""")
s = rep(s, """        people.map(([id, n]) => h("option", { value: id, selected: id === actState.staff }, n))))),""", """        people.map(([id, n]) => h("option", { value: id, selected: id === actState.staff }, n)))),
      h("button", { class: "btn sec", disabled: !rows.length, onclick: () => downloadCsv("activity-" + actState.from + "-to-" + actState.to + ".csv", ["When", "Who", "Role", "What", "Record"],
        rows.map(r => [fmtDT(r.at), r.staff_name, r.role, (ENTITY[r.entity] || r.entity) + ": " + (r.summary || r.action), r.entity_id])) }, "Download CSV")),""")
s = rep(s, """const ENTITY = { appointments: "Appointment", patients: "Patient", bills: "Bill", bill_items: "Bill item", staff: "Staff access", doctors: "Doctor", session: "Login" };""", """const ENTITY = { appointments: "Appointment", patients: "Patient", bills: "Bill", bill_items: "Bill item", staff: "Staff access", doctors: "Doctor", session: "Login", export: "Download", services: "Price list", doctor_leave: "Doctor leave", doctor_sessions: "Doctor timing" };""")
s = rep(s, """["pending", "reception", "doctor", "billing", "admin"].map(r => h("option", { value: r, selected: r === s.role }, r)))),""", """["pending", "reception", "doctor", "billing", "marketing", "admin"].map(r => h("option", { value: r, selected: r === s.role }, r)))),""")
s = rep(s, "Billing: bills and check-out only. Admin:", "Billing: bills and check-out only. Marketing: totals only, no patient names. Admin:")

# ---- new views ----
s = rep(s, "boot();\n</script>", open('test/new_views.js').read() + "\nboot();\n</script>")
open(p, 'w').write(s)

# ---- public form ----
p = 'site/index.html'; s = open(p).read()
s = rep(s, """      <label class="hp" aria-hidden="true">""", """      <label>How did you hear about us?<select name="heard"><option value="">Choose</option><option value="google">Google</option><option value="meta">Facebook / Instagram</option><option value="referral">Doctor or friend</option><option value="camp">Health camp</option><option value="walk_by">Saw the hospital</option><option value="other">Other</option></select></label>
      <label class="wide" style="flex-direction:row;align-items:flex-start;gap:8px;font-weight:400"><input name="consent" type="checkbox" style="margin-top:4px"> <span>The hospital may call or WhatsApp me about this appointment.</span></label>
      <label class="hp" aria-hidden="true">""")
s = rep(s, "p_date: f.date.value, p_reason: f.reason.value });", "p_date: f.date.value, p_reason: f.reason.value, p_consent: f.consent.checked, p_heard: f.heard.value || null });")
open(p, 'w').write(s)

# ---- ui test data ----
p = 'test/ui.mjs'; t = open(p).read()
t = rep(t, "  patients: [pat],", "  patients: [pat], services: [{ id: 1, name: 'ECG', rate: 300, active: true }], doctor_leave: [{ id: 1, doctor_id: 2, from_date: today, to_date: today, note: 'x' }], doctor_sessions: [{ id: 1, doctor_id: 2, weekday: 1, start_time: '10:00:00', end_time: '12:00:00' }],")
t = rep(t, "for (const role of ['admin', 'reception', 'doctor', 'billing', 'pending']) {", "for (const role of ['admin', 'reception', 'doctor', 'billing', 'marketing', 'pending']) {")
t = rep(t, "'staff', 'activity'];", "'staff', 'activity', 'setup', 'marketing'];")
t = rep(t, ": null })", ": n === 'marketing_summary' ? [{ source: 'website', heard_from: 'google', bookings: 4, visits: 3, cancelled: 1 }] : n === 'clinical_notes' ? [{ appointment_id: 1, reason: 'fever', notes: null }] : null })")
t = rep(t, "const mkAppt = (id, status, bill) => ({ id,", "const mkAppt = (id, status, bill) => ({ id, priority: id === 3 ? 1 : 0,")
open(p, 'w').write(t)
print("patched")
