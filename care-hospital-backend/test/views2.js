/* ---------- time slot field: a list of free slots when the doctor has fixed slots, free text otherwise ---------- */
const fmtSlot = t => { const [hh, mm] = t.split(":").map(Number); return ((hh % 12) || 12) + ":" + String(mm).padStart(2, "0") + (hh < 12 ? " am" : " pm"); };
function slotField(getDoc, getDate, textInput, current) {
  const sel = h("select", { required: true }), wrap = h("span", {}, textInput);
  let mode = "text";
  async function load() {
    const d = Number(getDoc()), dt = getDate();
    let data = null;
    if (d && dt) data = (await sb.rpc("doctor_slots", { p_doctor: d, p_date: dt })).data;
    if (data && data.length) {
      mode = "slot";
      sel.replaceChildren(h("option", { value: "" }, "Choose time"), ...data.map(x => {
        const mineNow = current && x.slot === current;
        return h("option", { value: x.slot, disabled: !x.free && !mineNow, selected: mineNow }, fmtSlot(x.slot) + (x.free || mineNow ? "" : " (taken)"));
      }));
      wrap.replaceChildren(sel);
    } else { mode = "text"; wrap.replaceChildren(textInput); }
  }
  return { el: wrap, load, get: () => mode === "slot" ? { slot_time: sel.value || null, appt_time: null } : { slot_time: null, appt_time: textInput.value.trim() || null } };
}

/* ---------- my day & team: attendance, shift, tasks ---------- */
const teamState = { date: istDate() };
async function viewTeam() {
  loading("team");
  const today = istDate(), admin = me.role === "admin", none = Promise.resolve({ data: [] });
  const [mine, tasksQ, attQ, staffQ] = await Promise.all([
    sb.from("attendance").select("*").eq("staff_id", me.id).eq("work_date", today).maybeSingle(),
    sb.from("tasks").select("*").order("status", { ascending: false }).order("id", { ascending: false }).limit(200),
    admin ? sb.from("attendance").select("*").eq("work_date", teamState.date) : none,
    admin ? sb.from("staff").select("id,full_name,email,role,shift,active").order("full_name") : none]);
  const att = mine.data, tasks = tasksQ.data || [], staff = (staffQ.data || []).filter(s => s.active && s.role !== "pending");
  const who = id => { const s = (staffQ.data || []).find(x => x.id === id); return s ? (s.full_name || s.email) : "Me"; };
  const call = async fn => { const { error } = await fn(); if (error) fail(error); viewTeam(); };
  const hours = a => a && a.out_at ? ((new Date(a.out_at) - new Date(a.in_at)) / 36e5).toFixed(1) + " h" : "";
  const taskRow = t => h("tr", {}, h("td", {}, h("b", {}, t.title), t.details && h("small", {}, t.details)),
    admin && h("td", {}, who(t.assigned_to)), h("td", {}, t.due_date ? fmtDay(t.due_date) : "—"),
    h("td", {}, h("span", { class: "badge " + (t.status === "done" ? "s-paid" : "s-unpaid") }, t.status === "done" ? "Done" : "Open"), t.done_at && h("small", {}, fmtDT(t.done_at))),
    h("td", {}, (t.assigned_to === me.id || admin) && h("button", { class: "btn sm sec", onclick: () => call(() => sb.from("tasks").update({ status: t.status === "done" ? "open" : "done" }).eq("id", t.id)) }, t.status === "done" ? "Reopen" : "Mark done")));
  const myTasks = tasks.filter(t => t.assigned_to === me.id);

  const tTitle = h("input", { type: "text", required: true, maxlength: 160, style: "min-width:260px" }), tDue = h("input", { type: "date", min: today });
  const tWho = h("select", { required: true }, h("option", { value: "" }, "Choose person"), staff.map(s => h("option", { value: s.id }, (s.full_name || s.email) + " · " + s.role)));
  const tDet = h("input", { type: "text", maxlength: 600, style: "min-width:260px" });
  const byStaff = new Map((attQ.data || []).map(a => [a.staff_id, a]));

  shell("team", h("div", {}, h("h1", {}, "My day"),
    h("div", { class: "card row", style: "align-items:center" },
      h("span", {}, "Attendance today: ", h("b", {}, !att ? "Not marked" : att.out_at ? "In " + fmtTime(att.in_at) + " – Out " + fmtTime(att.out_at) + " (" + hours(att) + ")" : "In since " + fmtTime(att.in_at))),
      !att && h("button", { class: "btn", onclick: () => call(() => sb.rpc("clock_in")) }, "Mark me in"),
      att && !att.out_at && h("button", { class: "btn sec", onclick: () => call(() => sb.rpc("clock_out")) }, "Mark me out"),
      me.shift && h("span", { style: "margin-left:auto;color:var(--muted)" }, "Shift: " + me.shift)),
    h("h2", {}, "My tasks"),
    myTasks.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" }, h("tbody", {}, myTasks.map(taskRow)))) : h("div", { class: "card empty" }, "No tasks for you."),

    admin && h("div", {},
      h("h1", { style: "margin-top:28px" }, "Team"),
      h("div", { class: "row" }, h("label", {}, "Attendance for", h("input", { type: "date", value: teamState.date, max: today, onchange: e => { teamState.date = e.target.value || today; viewTeam(); } })),
        h("button", { class: "btn sec", onclick: () => downloadCsv("attendance-" + teamState.date + ".csv", ["Name", "Role", "Shift", "In", "Out", "Hours"],
          staff.map(s => { const a = byStaff.get(s.id); return [s.full_name || s.email, s.role, s.shift, a ? fmtTime(a.in_at) : "", a && a.out_at ? fmtTime(a.out_at) : "", hours(a)]; })) }, "Download CSV")),
      h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
        h("thead", {}, h("tr", {}, ["Name", "Shift", "In", "Out", "Hours"].map(t => h("th", {}, t)))),
        h("tbody", {}, staff.map(s => { const a = byStaff.get(s.id); return h("tr", {}, h("td", {}, h("b", {}, s.full_name || s.email), h("small", {}, s.role)), h("td", {}, s.shift || "—"),
          h("td", {}, a ? fmtTime(a.in_at) : h("span", { class: "late" }, "Not marked")), h("td", {}, a && a.out_at ? fmtTime(a.out_at) : "—"), h("td", {}, hours(a) || "—")); })))),
      h("h2", {}, "All tasks"),
      tasks.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
        h("thead", {}, h("tr", {}, ["Task", "Given to", "Due", "Status", ""].map(t => h("th", {}, t)))), h("tbody", {}, tasks.map(taskRow)))) : h("div", { class: "card empty" }, "No tasks yet."),
      h("form", { class: "row", style: "margin-top:12px", onsubmit: ev => { ev.preventDefault(); call(() => sb.from("tasks").insert({ title: tTitle.value.trim(), details: tDet.value.trim() || null, assigned_to: tWho.value, due_date: tDue.value || null })); } },
        h("label", {}, "New task", tTitle), h("label", {}, "Give to", tWho), h("label", {}, "Due", tDue), h("label", {}, "Details", tDet), h("button", { class: "btn" }, "Give task")))));
}

/* ---------- marketing: numbers only, plus campaign spend and cost per visit ---------- */
const mkState = { from: istDate(new Date(Date.now() - 29 * 864e5)), to: istDate() };
async function viewMarketing() {
  loading("marketing");
  const [chQ, srcQ, campQ] = await Promise.all([sb.rpc("marketing_channels", { p_from: mkState.from, p_to: mkState.to }),
    sb.rpc("marketing_summary", { p_from: mkState.from, p_to: mkState.to }), sb.from("campaigns").select("*").order("from_date", { ascending: false })]);
  if (chQ.error || srcQ.error) fail(chQ.error || srcQ.error);
  const ch = (chQ.data || []).sort((a, b) => b.bookings - a.bookings), src = srcQ.data || [], camps = campQ.data || [];
  const tot = k => ch.reduce((t, r) => t + Number(r[k] || 0), 0);
  const bySrc = {}; src.forEach(r => { const s = bySrc[r.source] || (bySrc[r.source] = { b: 0, v: 0, c: 0 }); s.b += Number(r.bookings); s.v += Number(r.visits); s.c += Number(r.cancelled); });
  const SRC = { website: "Website form", phone: "Phone call", walk_in: "Walk-in" };
  const visits = tot("visits"), spend = tot("spend");
  const run = async fn => { const { error } = await fn(); if (error) fail(error); else setFlash("Saved."); viewMarketing(); };
  const dIn = key => h("input", { type: "date", value: mkState[key], onchange: e => { mkState[key] = e.target.value || istDate(); viewMarketing(); } });
  const cName = h("input", { type: "text", required: true, maxlength: 80, placeholder: "e.g. Google search ads" }), cSpend = h("input", { type: "number", min: 0, step: "1", required: true, style: "width:120px" });
  const cCh = h("select", { required: true }, Object.entries(HEARD).map(([v, t]) => h("option", { value: v }, t)));
  const cFrom = h("input", { type: "date", required: true }), cTo = h("input", { type: "date", required: true });

  shell("marketing", h("div", {}, h("h1", {}, "Marketing numbers"),
    h("div", { class: "row" }, h("label", {}, "From", dIn("from")), h("label", {}, "To", dIn("to")),
      h("button", { class: "btn sec", disabled: !ch.length, onclick: () => downloadCsv("marketing-" + mkState.from + "-to-" + mkState.to + ".csv", ["Channel", "Bookings", "Came to hospital", "Spend", "Cost per visit"],
        ch.map(r => [HEARD[r.channel] || "Not asked", r.bookings, r.visits, r.spend, r.cost_per_visit])) }, "Download CSV")),
    h("div", { class: "stats" }, [["Bookings", tot("bookings")], ["Came to hospital", visits], ["Spend", rs(spend)], ["Cost per visit", visits && spend ? rs(spend / visits) : "—"]].map(([l, v]) => h("div", { class: "stat" }, h("b", {}, v), h("span", {}, l)))),
    h("h2", {}, "Where patients heard about us"),
    ch.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Channel", "Bookings", "Came to hospital", "Spend", "Cost per visit"].map((t, i) => h("th", { class: i ? "num" : "" }, t)))),
      h("tbody", {}, ch.map(r => h("tr", {}, h("td", {}, HEARD[r.channel] || "Not asked"), h("td", { class: "num" }, r.bookings), h("td", { class: "num" }, r.visits),
        h("td", { class: "num" }, Number(r.spend) ? rs(r.spend) : "—"), h("td", { class: "num" }, r.cost_per_visit != null ? rs(r.cost_per_visit) : "—")))))) : h("div", { class: "card empty" }, "No bookings in this period."),
    h("h2", {}, "How they booked"),
    h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Booked by", "Bookings", "Came to hospital", "Cancelled / no show"].map((t, i) => h("th", { class: i ? "num" : "" }, t)))),
      h("tbody", {}, Object.entries(bySrc).map(([k, v]) => h("tr", {}, h("td", {}, SRC[k] || k), h("td", { class: "num" }, v.b), h("td", { class: "num" }, v.v), h("td", { class: "num" }, v.c)))))),
    h("h2", {}, "Campaign spend"),
    h("p", { style: "color:var(--muted)" }, "Enter what was spent on each campaign. The spend is spread evenly over its dates, and cost per visit is worked out from it."),
    camps.length ? h("div", { class: "tablewrap" }, h("table", { style: "min-width:0" },
      h("thead", {}, h("tr", {}, ["Campaign", "Channel", "Dates", "Spend", ""].map(t => h("th", {}, t)))),
      h("tbody", {}, camps.map(c => h("tr", {}, h("td", {}, c.name), h("td", {}, HEARD[c.channel] || c.channel), h("td", {}, fmtDay(c.from_date) + " – " + fmtDay(c.to_date)), h("td", {}, rs(c.spend)),
        h("td", {}, h("button", { class: "btn sm danger", onclick: () => run(() => sb.from("campaigns").delete().eq("id", c.id)) }, "Remove"))))))) : null,
    h("form", { class: "row", style: "margin-top:12px", onsubmit: ev => { ev.preventDefault(); run(() => sb.from("campaigns").insert({ name: cName.value.trim(), channel: cCh.value, spend: Number(cSpend.value || 0), from_date: cFrom.value, to_date: cTo.value })); } },
      h("label", {}, "Campaign", cName), h("label", {}, "Channel", cCh), h("label", {}, "Spend (₹)", cSpend), h("label", {}, "From", cFrom), h("label", {}, "To", cTo), h("button", { class: "btn" }, "Add campaign"))));
}
