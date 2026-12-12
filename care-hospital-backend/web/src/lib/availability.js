/* Works out "Available now" / "Today 6–7 pm" / "Next: Tue 4:30 pm" from a timing line such as
   "Mon–Sat: 3–5 pm; 8–10 pm by appointment" or "Mon, Tue & Thu: 7–8 pm". Times are read in Indian time,
   whatever the visitor's own clock says. Timing lines with no clock time ("by appointment") give { kind: "appt" }. */
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parseDays(txt) {
  const s = txt.toLowerCase();
  if (/daily|every day/.test(s)) return [0, 1, 2, 3, 4, 5, 6];
  const out = new Set();
  const range = /(sun|mon|tue|wed|thu|fri|sat)[a-z]*\s*[–-]\s*(sun|mon|tue|wed|thu|fri|sat)/.exec(s);
  if (range) { let i = DAYS.indexOf(range[1]); const end = DAYS.indexOf(range[2]); for (let n = 0; n < 8; n++) { out.add(i); if (i === end) break; i = (i + 1) % 7; } }
  for (const m of s.matchAll(/(sun|mon|tue|wed|thu|fri|sat)/g)) if (!range) out.add(DAYS.indexOf(m[1]));
  return [...out];
}

const clock = (h, m, ap) => {            // "4:30" + "pm" -> minutes after midnight
  let hh = h % 12; if (ap === "pm") hh += 12; return hh * 60 + m;
};

function parseTimes(txt) {
  const out = [];
  const re = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[–-]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)/gi;
  for (const m of txt.matchAll(re)) {
    const end = clock(+m[4], +(m[5] || 0), m[6].toLowerCase());
    let start = clock(+m[1], +(m[2] || 0), (m[3] || m[6]).toLowerCase());
    if (!m[3] && start >= end) start = clock(+m[1], +(m[2] || 0), m[6].toLowerCase() === "pm" ? "am" : "pm");   // "11–1 pm"
    out.push([start, end, `${m[1]}${m[2] ? ":" + m[2] : ""}${m[3] ? " " + m[3].toLowerCase() : ""}–${m[4]}${m[5] ? ":" + m[5] : ""} ${m[6].toLowerCase()}`]);
  }
  return out;
}

/** Splits the timing line into { days: [0-6], slots: [[from, to, label]] } pieces. */
export function parseTiming(timing) {
  const pieces = []; let days = null;
  for (const seg of String(timing || "").split(";")) {
    const lead = /^\s*((?:daily|mon|tue|wed|thu|fri|sat|sun)[^:\d]*):?/i.exec(seg);   // the colon is optional: "Mon - Sat 11-1 pm"
    if (lead) days = parseDays(lead[1]);
    const slots = parseTimes(lead ? seg.slice(lead[0].length) : seg);
    if (slots.length && days) pieces.push({ days, slots });
  }
  return pieces;
}

function indiaNow(now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now).map(x => [x.type, x.value]));
  return { day: DAYS.indexOf(p.weekday.slice(0, 3).toLowerCase()), min: (+p.hour % 24) * 60 + +p.minute };
}

/** { kind: "now" | "today" | "next" | "appt", label } */
export function availability(timing, now = new Date()) {
  const pieces = parseTiming(timing);
  if (!pieces.length) return { kind: "appt", label: "By appointment" };
  const t = indiaNow(now);
  const today = pieces.filter(p => p.days.includes(t.day)).flatMap(p => p.slots).sort((a, b) => a[0] - b[0]);
  const open = today.find(s => t.min >= s[0] && t.min < s[1]);
  if (open) return { kind: "now", label: "Available now" };
  const later = today.find(s => s[0] > t.min);
  if (later) return { kind: "today", label: "Today " + later[2] };
  for (let add = 1; add <= 7; add++) {
    const d = (t.day + add) % 7;
    const slots = pieces.filter(p => p.days.includes(d)).flatMap(p => p.slots).sort((a, b) => a[0] - b[0]);
    if (slots.length) return { kind: "next", label: (add === 1 ? "Tomorrow " : SHORT[d] + " ") + slots[0][2] };
  }
  return { kind: "appt", label: "By appointment" };
}
