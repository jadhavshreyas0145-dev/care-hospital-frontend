def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)
def cut(s, start, end, new):
    i = s.index(start); j = s.index(end, i); return s[:i] + new + s[j:]

p = 'site/app.html'; s = open(p, encoding='utf-8').read()

# nav + titles
s = rep(s, 'admin: ["today", "new", "patients", "bills", "setup", "staff", "activity", "marketing"],', 'admin: ["today", "new", "patients", "bills", "team", "setup", "staff", "activity", "marketing"],')
s = rep(s, 'reception: ["today", "new", "patients", "bills"],', 'reception: ["today", "new", "patients", "bills", "team"],')
s = rep(s, 'doctor: ["today"],', 'doctor: ["today", "team"],')
s = rep(s, 'billing: ["today", "bills"],', 'billing: ["today", "bills", "team"],')
s = rep(s, 'marketing: ["marketing"],', 'marketing: ["marketing", "team"],')
s = rep(s, 'setup: "Doctors & prices",', 'team: "My day & team", setup: "Doctors & prices",')
s = rep(s, 'const APPT = "id,patient_id,doctor_id,appt_date,appt_time,source,', 'const APPT = "id,patient_id,doctor_id,appt_date,appt_time,slot_time,source,')
s = rep(s, "setup: viewSetup, marketing: viewMarketing })[view]();", "setup: viewSetup, marketing: viewMarketing, team: viewTeam })[view]();")

# friendlier error for a slot taken a moment ago
s = rep(s, 'function fail(e) { setFlash((e && e.message) || "Something went wrong. Please try again.", "err"); }',
        'function fail(e) { const m = (e && e.message) || ""; setFlash(/appt_slot_uniq/.test(m) ? "That time slot was just taken. Please pick another time." : m || "Something went wrong. Please try again.", "err"); }')

# reschedule dialog with slots
old = s[s.index("function rescheduleDialog(a) {"):s.index("async function setStatus(a, to, btn, extra) {")]
new = '''function rescheduleDialog(a) {
  const date = h("input", { type: "date", value: a.appt_date, min: istDate() });
  const doc = h("select", {}, doctors.filter(d => d.active || d.id === a.doctor_id).map(d => h("option", { value: d.id, selected: d.id === a.doctor_id }, d.name)));
  const time = h("input", { type: "text", maxlength: 20, value: a.slot_time ? "" : (a.appt_time || ""), placeholder: "e.g. 6:30 pm" });
  const tf = slotField(() => doc.value, () => date.value, time, a.slot_time);
  date.addEventListener("change", tf.load); doc.addEventListener("change", tf.load); tf.load();
  dialog("Reschedule: " + ((a.patients || {}).full_name || ""), h("div", {}, h("label", { style: "margin-bottom:10px" }, "Date", date), h("label", { style: "margin-bottom:10px" }, "Doctor", doc), h("label", {}, "Time", tf.el)),
    async () => { const { error } = await sb.from("appointments").update({ appt_date: date.value, doctor_id: Number(doc.value), ...tf.get() }).eq("id", a.id);
      if (error) fail(error); else { setFlash("Appointment moved to " + fmtDay(date.value) + "."); board.date = date.value; } viewToday(); });
}
'''
s = s.replace(old, new)

# new appointment with slots
s = rep(s, '''  const source = h("select", {}, h("option", { value: "walk_in" }, "Walk-in"), h("option", { value: "phone" }, "Phone call"));''',
        '''  const source = h("select", {}, h("option", { value: "walk_in" }, "Walk-in"), h("option", { value: "phone" }, "Phone call"));
  const tf = slotField(() => doc.value, () => date.value, time);
  doc.addEventListener("change", tf.load); date.addEventListener("change", tf.load);''')
s = rep(s, 'appt_date: date.value, appt_time: time.value.trim() || null, reason: reason.value.trim() || null, source: source.value,', 'appt_date: date.value, ...tf.get(), reason: reason.value.trim() || null, source: source.value,')
s = rep(s, 'h("label", {}, "Date", date), h("label", {}, "Time", time)),\n      h("label", { style: "margin-bottom:12px" }, "Reason for visit", reason),', 'h("label", {}, "Date", date), h("label", {}, "Time", tf.el)),\n      h("label", { style: "margin-bottom:12px" }, "Reason for visit", reason),')

# setup: slot length
s = rep(s, 'sFrom = h("input", { type: "time", required: true }), sTo = h("input", { type: "time", required: true });',
        'sFrom = h("input", { type: "time", required: true }), sTo = h("input", { type: "time", required: true }), sLen = h("input", { type: "number", min: 5, max: 120, step: 5, value: 15, required: true, style: "width:90px" });')
s = rep(s, 'weekday: Number(sDay.value), start_time: sFrom.value, end_time: sTo.value })) },', 'weekday: Number(sDay.value), start_time: sFrom.value, end_time: sTo.value, slot_minutes: Number(sLen.value || 15) })) },')
s = rep(s, 'h("label", {}, "From", sFrom), h("label", {}, "To", sTo), h("button", { class: "btn sec" }, "Add sitting")),', 'h("label", {}, "From", sFrom), h("label", {}, "To", sTo), h("label", {}, "Minutes per patient", sLen), h("button", { class: "btn sec" }, "Add sitting")),')
s = rep(s, 'h("td", {}, x.start_time.slice(0, 5) + " – " + x.end_time.slice(0, 5)),', 'h("td", {}, x.start_time.slice(0, 5) + " – " + x.end_time.slice(0, 5) + " · " + (x.slot_minutes || 15) + " min per patient"),')
s = rep(s, "If a doctor has sitting days here, bookings on other days are refused. Leave it empty to allow any day.", "If a doctor has sitting days here, patients pick a fixed time slot and bookings on other days are refused. Leave it empty to allow any day and any time.")

# staff: shift
s = rep(s, '["Name", "Email", "Role", "Linked doctor", "Access"].map(t => h("th", {}, t))', '["Name", "Email", "Role", "Linked doctor", "Shift", "Access"].map(t => h("th", {}, t))')
s = rep(s, '''        h("td", {}, h("button", { class: "btn sm " + (s.active ? "danger" : ""), onclick: () => save(s, { active: !s.active }) }, s.active ? "Turn off" : "Turn on"))''',
        '''        h("td", {}, (() => { const sh = h("input", { type: "text", maxlength: 40, value: s.shift || "", placeholder: "e.g. 8 am – 4 pm" });
          return h("div", { class: "acts" }, sh, h("button", { class: "btn sm sec", onclick: () => save(s, { shift: sh.value.trim() || null }) }, "Save")); })()),
        h("td", {}, h("button", { class: "btn sm " + (s.active ? "danger" : ""), onclick: () => save(s, { active: !s.active }) }, s.active ? "Turn off" : "Turn on"))''')

# replace the old marketing view, add team view + slot helper
s = cut(s, "/* ---------- marketing numbers: totals only, no patient details ---------- */", "boot();\n</script>", open('test/views2.js', encoding='utf-8').read() + "\n")
open(p, 'w', encoding='utf-8').write(s)

# ---------- public website: time slot ----------
p = 'site/index.html'; s = open(p, encoding='utf-8').read()
s = rep(s, '''      <label>Preferred date<input name="date" type="date" required></label>''', '''      <label>Preferred date<input name="date" type="date" required></label>
      <label id="slotWrap" hidden>Time<select name="slot"></select></label>''')
s = rep(s, '''    specSel.addEventListener("change", fill); fill();''', '''    const slotWrap = document.getElementById("slotWrap"), slotSel = form.elements.slot;
    const fmtSlot = t => { const [hh, mm] = t.split(":").map(Number); return ((hh % 12) || 12) + ":" + String(mm).padStart(2, "0") + (hh < 12 ? " am" : " pm"); };
    async function loadSlots() {
      slotWrap.hidden = true; slotSel.required = false; slotSel.replaceChildren();
      if (!docSel.value || !form.elements.date.value) return;
      const r = await sb.rpc("doctor_slots", { p_doctor: Number(docSel.value), p_date: form.elements.date.value });
      const free = (r.data || []).filter(x => x.free);
      if (!(r.data || []).length) return;                       // this doctor has no fixed slots
      slotSel.replaceChildren(opt("", free.length ? "Choose time" : "No free time on this day"), ...free.map(x => opt(x.slot, fmtSlot(x.slot))));
      slotSel.required = true; slotWrap.hidden = false;
    }
    specSel.addEventListener("change", () => { fill(); loadSlots(); }); fill();
    docSel.addEventListener("change", loadSlots); form.elements.date.addEventListener("change", loadSlots);''')
s = rep(s, "p_consent: f.consent.checked, p_heard: f.heard.value || null });", "p_consent: f.consent.checked, p_heard: f.heard.value || null, p_slot: f.slot.value || null });")
open(p, 'w', encoding='utf-8').write(s)

# ---------- ui test stub ----------
p = 'test/ui.mjs'; t = open(p, encoding='utf-8').read()
t = rep(t, "  patients: [pat],", "  patients: [pat], attendance: [{ id: 1, staff_id: 'u', work_date: today, in_at: now, out_at: null }], tasks: [{ id: 1, title: 'Call back requests', details: 'd', assigned_to: 'u', due_date: today, status: 'open' }], campaigns: [{ id: 1, name: 'Google Nov', channel: 'google', spend: 6000, from_date: today, to_date: today }],")
t = rep(t, "'staff', 'activity', 'setup', 'marketing'];", "'staff', 'activity', 'setup', 'marketing', 'team'];")
t = rep(t, "n === 'clinical_notes' ?", "n === 'marketing_channels' ? [{ channel: 'google', bookings: 4, visits: 3, spend: 6000, cost_per_visit: 2000 }] : n === 'doctor_slots' ? [{ slot: '10:00:00', free: true }, { slot: '10:20:00', free: false }] : n === 'clinical_notes' ?")
open(p, 'w', encoding='utf-8').write(t)
print('ui patched')
