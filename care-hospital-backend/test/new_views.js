/* ---------- doctors, timings, leave, price list (admin) ---------- */
async function viewSetup() {
  loading("setup");
  const [d, lv, ss, sv] = await Promise.all([sb.from("doctors").select("*").order("sort").order("id"), sb.from("doctor_leave").select("*").order("from_date"),
    sb.from("doctor_sessions").select("*").order("doctor_id").order("weekday").order("start_time"), sb.from("services").select("*").order("name")]);
  doctors = d.data || doctors;
  const dn = id => (doctors.find(x => x.id === id) || {}).name || "";
  const run = async q => { const { error } = await q; if (error) fail(error); else setFlash("Saved."); viewSetup(); };
  const docSel = () => h("select", { required: true }, h("option", { value: "" }, "Choose doctor"), doctors.map(x => h("option", { value: x.id }, x.name)));
  const num = v => v === "" ? null : Number(v);

  const docRows = doctors.map(x => {
    const timing = h("input", { type: "text", value: x.timing || "", maxlength: 80 }), fee = h("input", { type: "number", min: 0, step: "1", value: Number(x.fee || 0) });
    const cap = h("input", { type: "number", min: 1, step: "1", value: x.daily_capacity ?? "", placeholder: "no limit" });
    const onc = h("input", { type: "checkbox", checked: !!x.on_call }), act = h("input", { type: "checkbox", checked: !!x.active });
    return h("tr", {}, h("td", {}, h("b", {}, x.name), h("small", {}, x.speciality)), h("td", {}, timing), h("td", {}, fee), h("td", {}, cap), h("td", {}, onc), h("td", {}, act),
      h("td", {}, h("button", { class: "btn sm", onclick: () => run(sb.from("doctors").update({ timing: timing.value.trim(), fee: Number(fee.value || 0), daily_capacity: num(cap.value), on_call: onc.checked, active: act.checked }).eq("id", x.id)) }, "Save")));
  });
  const nName = h("input", { type: "text", required: true, maxlength: 80, placeholder: "Dr. Name" }), nSpec = h("input", { type: "text", required: true, maxlength: 60, placeholder: "Speciality" });
  const lDoc = docSel(), lFrom = h("input", { type: "date", required: true, min: istDate() }), lTo = h("input", { type: "date", required: true, min: istDate() }), lNote = h("input", { type: "text", maxlength: 120 });
  const sDoc = docSel(), sDay = h("select", {}, DAYS.map((t, i) => h("option", { value: i }, t))), sFrom = h("input", { type: "time", required: true }), sTo = h("input", { type: "time", required: true });
  const vName = h("input", { type: "text", required: true, maxlength: 120, placeholder: "Service name" }), vRate = h("input", { type: "number", min: 0, step: "1", required: true, style: "width:110px" });
  const sub = fn => ev => { ev.preventDefault(); run(fn()); };

  shell("setup", h("div", {}, h("h1", {}, "Doctors & prices"),
    h("h2", {}, "Doctors"),
    h("p", { style: "color:var(--muted)" }, "Fee is added to every new bill for that doctor. Daily limit stops bookings once the day is full. Switch off Active to hide a doctor from the website."),
    h("div", { class: "tablewrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Doctor", "Timing shown on website", "Fee (₹)", "Daily limit", "On call", "Active", ""].map(t => h("th", {}, t)))), h("tbody", {}, docRows))),
    h("form", { class: "row", style: "margin-top:12px", onsubmit: sub(() => sb.from("doctors").insert({ name: nName.value.trim(), speciality: nSpec.value.trim(), sort: 999 })) },
      h("label", {}, "Add a doctor", nName), h("label", {}, "Speciality", nSpec), h("button", { class: "btn sec" }, "Add doctor")),

    h("h2", {}, "Sitting days"),
    h("p", { style: "color:var(--muted)" }, "If a doctor has sitting days here, bookings on other days are refused. Leave it empty to allow any day."),
    (ss.data || []).length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("tbody", {}, ss.data.map(x => h("tr", {}, h("td", {}, dn(x.doctor_id)), h("td", {}, DAYS[x.weekday]), h("td", {}, x.start_time.slice(0, 5) + " – " + x.end_time.slice(0, 5)),
      h("td", {}, h("button", { class: "btn sm danger", onclick: () => run(sb.from("doctor_sessions").delete().eq("id", x.id)) }, "Remove"))))))) : null,
    h("form", { class: "row", style: "margin-top:12px", onsubmit: sub(() => sb.from("doctor_sessions").insert({ doctor_id: Number(sDoc.value), weekday: Number(sDay.value), start_time: sFrom.value, end_time: sTo.value })) },
      h("label", {}, "Doctor", sDoc), h("label", {}, "Day", sDay), h("label", {}, "From", sFrom), h("label", {}, "To", sTo), h("button", { class: "btn sec" }, "Add sitting")),

    h("h2", {}, "Leave"),
    (lv.data || []).length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("tbody", {}, lv.data.map(x => h("tr", {}, h("td", {}, dn(x.doctor_id)), h("td", {}, fmtDay(x.from_date) + " – " + fmtDay(x.to_date)), h("td", {}, x.note || ""),
      h("td", {}, h("button", { class: "btn sm danger", onclick: () => run(sb.from("doctor_leave").delete().eq("id", x.id)) }, "Remove"))))))) : null,
    h("form", { class: "row", style: "margin-top:12px", onsubmit: sub(() => sb.from("doctor_leave").insert({ doctor_id: Number(lDoc.value), from_date: lFrom.value, to_date: lTo.value, note: lNote.value.trim() || null })) },
      h("label", {}, "Doctor", lDoc), h("label", {}, "From", lFrom), h("label", {}, "To", lTo), h("label", {}, "Note", lNote), h("button", { class: "btn sec" }, "Add leave")),

    h("h2", {}, "Price list"),
    h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("thead", {}, h("tr", {}, ["Service", "Rate (₹)", "Active", ""].map(t => h("th", {}, t)))),
      h("tbody", {}, (sv.data || []).map(x => { const r = h("input", { type: "number", min: 0, step: "1", value: Number(x.rate) }), a = h("input", { type: "checkbox", checked: !!x.active });
        return h("tr", {}, h("td", {}, x.name), h("td", {}, r), h("td", {}, a), h("td", {}, h("button", { class: "btn sm", onclick: () => run(sb.from("services").update({ rate: Number(r.value || 0), active: a.checked }).eq("id", x.id)) }, "Save"))); })))),
    h("form", { class: "row", style: "margin-top:12px", onsubmit: sub(() => sb.from("services").insert({ name: vName.value.trim(), rate: Number(vRate.value || 0) })) },
      h("label", {}, "Add a service", vName), h("label", {}, "Rate", vRate), h("button", { class: "btn sec" }, "Add service"))));
}

/* ---------- marketing numbers: totals only, no patient details ---------- */
const mkState = { from: istDate(new Date(Date.now() - 29 * 864e5)), to: istDate() };
async function viewMarketing() {
  loading("marketing");
  const { data, error } = await sb.rpc("marketing_summary", { p_from: mkState.from, p_to: mkState.to }); if (error) fail(error);
  const rows = (data || []).sort((a, b) => b.bookings - a.bookings), tot = k => rows.reduce((t, r) => t + Number(r[k]), 0);
  const SRC = { website: "Website form", phone: "Phone call", walk_in: "Walk-in" };
  const dIn = key => h("input", { type: "date", value: mkState[key], onchange: e => { mkState[key] = e.target.value || istDate(); viewMarketing(); } });
  shell("marketing", h("div", {}, h("h1", {}, "Marketing numbers"),
    h("div", { class: "row" }, h("label", {}, "From", dIn("from")), h("label", {}, "To", dIn("to"))),
    h("div", { class: "stats" }, [["Bookings", tot("bookings")], ["Came to hospital", tot("visits")], ["Cancelled / no show", tot("cancelled")]].map(([l, v]) => h("div", { class: "stat" }, h("b", {}, v), h("span", {}, l)))),
    rows.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Booked by", "Heard about us from", "Bookings", "Came to hospital", "Cancelled / no show"].map((t, i) => h("th", { class: i > 1 ? "num" : "" }, t)))),
      h("tbody", {}, rows.map(r => h("tr", {}, h("td", {}, SRC[r.source] || r.source), h("td", {}, HEARD[r.heard_from] || "Not asked"),
        h("td", { class: "num" }, r.bookings), h("td", { class: "num" }, r.visits), h("td", { class: "num" }, r.cancelled)))))) : h("div", { class: "card empty" }, "No bookings in this period.")));
}
