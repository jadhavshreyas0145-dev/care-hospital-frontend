
/* ---------- online desk: change requests, online payments, patient logins, messages ---------- */
async function viewOnline() {
  loading("online");
  const front = isFront(), admin = me.role === "admin";
  const [rq, oq, nq] = await Promise.all([
    front ? sb.from("reschedule_requests").select("*").eq("status", "pending").order("id") : { data: [] },
    sb.from("online_payments").select("*").order("id", { ascending: false }).limit(100),
    front ? sb.from("notifications").select("id,type,channel,to_addr,status,attempts,last_error,created_at").order("id", { ascending: false }).limit(60) : { data: [] },
  ]);
  if (oq.error) fail(oq.error);
  const reqs = rq.data || [], pays = oq.data || [], notes = nq.data || [];
  const apptIds = [...new Set([...reqs.map(r => r.appointment_id), ...pays.map(p => p.appointment_id)])];
  const aq = apptIds.length ? await sb.from("appointments").select("id,patient_id,doctor_id,appt_date,appt_time,status,booking_ref").in("id", apptIds) : { data: [] };
  const appts = Object.fromEntries((aq.data || []).map(a => [a.id, a]));
  const pids = [...new Set((aq.data || []).map(a => a.patient_id))];
  const pq = pids.length && me.role !== "billing" ? await sb.from("patients").select("id,full_name,phone").in("id", pids) : { data: [] };
  const pats = Object.fromEntries((pq.data || []).map(p => [p.id, p]));
  const docName = id => (doctors.find(d => d.id === id) || {}).name || "";
  const who = a => a ? ((pats[a.patient_id] || {}).full_name || uhid(a.patient_id)) : "";
  const run = async fn => { const { error } = await fn(); if (error) fail(error); else setFlash("Saved."); viewOnline(); };

  async function refund(p, amount, note) {
    const { data: s } = await sb.auth.getSession();
    try {
      const r = await fetch(CFG.url.replace(/\/$/, "") + "/functions/v1/razorpay-refund", { method: "POST",
        headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: "Bearer " + s.session.access_token },
        body: JSON.stringify({ online_id: p.id, amount, note: note || undefined }) });
      const j = await r.json();
      setFlash(j.message || "Could not send the refund", j.success ? "ok" : "err");
    } catch (e) { setFlash("Could not reach the payment service. Nothing was refunded.", "err"); }
    viewOnline();
  }

  const reqCard = front && h("div", { class: "card" }, h("h2", {}, "Patients asking for another time"),
    reqs.length ? h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Patient", "Doctor", "Now", "Wants", "Note", ""].map(x => h("th", {}, x)))),
      h("tbody", {}, reqs.map(r => { const a = appts[r.appointment_id];
        return h("tr", {}, h("td", {}, who(a)), h("td", {}, a ? docName(a.doctor_id) : ""), h("td", {}, a ? fmtDay(a.appt_date) + " " + (a.appt_time || "") : ""),
          h("td", {}, fmtDay(r.new_date) + (r.new_slot ? " " + fmtSlot(r.new_slot) : "")), h("td", {}, r.note || ""),
          h("td", {}, h("button", { class: "btn sm", onclick: () => run(() => sb.rpc("decide_reschedule", { p_id: r.id, p_approve: true })) }, "Approve"), " ",
            h("button", { class: "btn sm sec", onclick: () => run(() => sb.rpc("decide_reschedule", { p_id: r.id, p_approve: false })) }, "Keep old time"))); }))))
      : h("div", { class: "empty" }, "No requests waiting."));

  const payCard = h("div", { class: "card" }, h("h2", {}, "Online payments"),
    pays.length ? h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["When", "Ref", "Patient", "Amount", "Status", "On bill", admin ? "Refund" : ""].map(x => h("th", {}, x)))),
      h("tbody", {}, pays.map(p => { const a = appts[p.appointment_id], left = Number(p.amount) - Number(p.refunded_amount);
        const amt = h("input", { type: "number", min: "1", max: String(left), step: "0.01", value: String(left), style: "width:90px", "aria-label": "Refund amount" });
        return h("tr", {}, h("td", {}, fmtDT(p.paid_at || p.created_at)), h("td", {}, a ? a.booking_ref : ""), h("td", {}, who(a)),
          h("td", {}, rs(p.amount) + (Number(p.refunded_amount) > 0 ? " (refunded " + rs(p.refunded_amount) + ")" : "")),
          h("td", {}, p.status.replace("_", " "), p.needs_refund && h("strong", { style: "color:var(--red)" }, " · needs a look: visit cancelled or paid twice")),
          h("td", {}, p.applied_payment_id ? "Yes" : p.status === "paid" ? "When the bill is made" : ""),
          h("td", {}, admin && left > 0 && ["paid", "partially_refunded"].includes(p.status) && h("span", {}, amt, " ",
            h("button", { class: "btn sm danger", onclick: ev => { if (ev.target.dataset.sure !== "1") { ev.target.dataset.sure = "1"; ev.target.textContent = "Press again to refund " + rs(amt.value); return; }
              ev.target.disabled = true; refund(p, Number(amt.value), "Refund from portal"); } }, "Refund")))); }))))
      : h("div", { class: "empty" }, "No online payments yet."));

  const em = h("input", { type: "email", placeholder: "Email the patient signs in with", required: true }), pid = h("input", { type: "number", min: "1", placeholder: "Patient record number", required: true });
  const linkCard = front && h("form", { class: "card", onsubmit: ev => { ev.preventDefault(); run(() => sb.rpc("link_patient_account", { p_patient: Number(pid.value), p_email: em.value })); } },
    h("h2", {}, "Join a website login to an existing patient record"),
    h("p", { class: "muted" }, "Do this only after checking the patient's identity at the desk. The record number is the digits of the patient ID (CMH000123 is 123)."),
    h("div", { class: "row" }, pid, em, h("button", { class: "btn", type: "submit" }, "Join")));

  const noteCard = front && h("div", { class: "card" }, h("h2", {}, "Messages to patients (latest 60)"),
    notes.length ? h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["When", "About", "By", "To", "Status"].map(x => h("th", {}, x)))),
      h("tbody", {}, notes.map(n => h("tr", {}, h("td", {}, fmtDT(n.created_at)), h("td", {}, n.type.replace("_", " ")), h("td", {}, n.channel), h("td", {}, n.to_addr),
        h("td", {}, n.status + (n.status === "failed" || n.last_error ? " · " + (n.last_error || "") : "")))))))
      : h("div", { class: "empty" }, "No messages yet."));

  shell("online", h("div", {}, h("h1", {}, "Online desk"), reqCard, payCard, linkCard, noteCard));
}

/* ---------- chatbot answers, message wording, online payment switch ---------- */
async function viewContent() {
  loading("content");
  const admin = me.role === "admin";
  const [fq, tq, sq] = await Promise.all([
    sb.from("chatbot_faqs").select("*").order("language").order("id"),
    sb.from("message_templates").select("*").order("type").order("lang"),
    admin ? sb.from("settings").select("*").in("key", ["online_pay_enabled"]) : { data: [] },
  ]);
  if (fq.error) fail(fq.error);
  const faqs = fq.data || [], tmpl = tq.data || [], LANGS = { en: "English", hi: "Hindi", mr: "Marathi" };
  const run = async fn => { const { error } = await fn(); if (error) fail(error); else setFlash("Saved."); viewContent(); };
  const payOn = ((sq.data || []).find(s => s.key === "online_pay_enabled") || {}).value == 1;

  const q = h("input", { type: "text", maxlength: 200, placeholder: "Question", required: true }), a = h("textarea", { maxlength: 800, rows: 2, placeholder: "Answer (facts only, no medical advice)", required: true });
  const lg = h("select", {}, Object.entries(LANGS).map(([v, t]) => h("option", { value: v }, t)));
  const addCard = h("form", { class: "card", onsubmit: ev => { ev.preventDefault(); run(() => sb.from("chatbot_faqs").insert({ question: q.value, answer: a.value, language: lg.value, reviewed: true })); } },
    h("h2", {}, "Add an answer for the website chat"),
    h("p", { class: "muted" }, "The chat assistant may only use what is written here, the doctor list and the hospital details. Never write a diagnosis or a medicine here."),
    h("div", { class: "row" }, lg, q), a, h("div", {}, h("button", { class: "btn", type: "submit" }, "Add")));

  const faqCard = h("div", { class: "card" }, h("h2", {}, "Chat answers"),
    h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Language", "Question", "Answer", "Checked", "Shown", ""].map(x => h("th", {}, x)))),
      h("tbody", {}, faqs.map(f => { const ans = h("textarea", { rows: 2, maxlength: 800, value: f.answer });
        return h("tr", {}, h("td", {}, LANGS[f.language]), h("td", {}, f.question), h("td", {}, ans),
          h("td", {}, f.reviewed ? "Yes" : h("button", { class: "btn sm sec", onclick: () => run(() => sb.from("chatbot_faqs").update({ reviewed: true }).eq("id", f.id)) }, "Mark checked")),
          h("td", {}, h("button", { class: "btn sm sec", onclick: () => run(() => sb.from("chatbot_faqs").update({ is_active: !f.is_active }).eq("id", f.id)) }, f.is_active ? "Hide" : "Show")),
          h("td", {}, h("button", { class: "btn sm", onclick: () => run(() => sb.from("chatbot_faqs").update({ answer: ans.value }).eq("id", f.id)) }, "Save"))); })))));

  const tmplCard = h("div", { class: "card" }, h("h2", {}, "Wording of appointment messages"),
    h("p", { class: "muted" }, "Keep the words in curly brackets as they are: {name} {doctor} {date} {time} {ref}."),
    h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Message", "Language", "Wording", "Checked", ""].map(x => h("th", {}, x)))),
      h("tbody", {}, tmpl.map(m => { const body = h("textarea", { rows: 3, maxlength: 600, value: m.body });
        return h("tr", {}, h("td", {}, m.type.replace("_", " ")), h("td", {}, LANGS[m.lang]), h("td", {}, body), h("td", {}, m.reviewed ? "Yes" : "Not yet"),
          h("td", {}, h("button", { class: "btn sm", onclick: () => run(() => sb.from("message_templates").update({ body: body.value, reviewed: true }).eq("type", m.type).eq("lang", m.lang)) }, "Save as checked"))); })))));

  const payCard = admin && h("div", { class: "card" }, h("h2", {}, "Online fee payment"),
    h("p", {}, "Online payment is ", h("strong", {}, payOn ? "ON" : "OFF"), ". Switch it on only after the Razorpay account is connected and a test payment has gone through."),
    h("button", { class: "btn " + (payOn ? "danger" : ""), onclick: () => run(() => sb.from("settings").update({ value: payOn ? 0 : 1 }).eq("key", "online_pay_enabled")) }, payOn ? "Switch off" : "Switch on"));

  shell("content", h("div", {}, h("h1", {}, "Website chat & messages"), payCard, addCard, faqCard, tmplCard));
}
