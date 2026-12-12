import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Heading, PressButton, SPRING, VIEW, rise, stagger } from "../lib/motion.jsx";
import { SPEC_INFO } from "../data/specialities.js";
import { TEL, WA, sb } from "../lib/config.js";
import Deco from "./Deco.jsx";

const ist = d => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const fmtSlot = s => { const [hh, mm] = s.split(":").map(Number); return ((hh % 12) || 12) + ":" + String(mm).padStart(2, "0") + (hh < 12 ? " am" : " pm"); };
const field = rise({ y: 18 });
const DONE = {
  en: ["Request received. Your reference is:", "Please keep it. Our front desk will call you to confirm the time."],
  hi: ["अनुरोध मिल गया। आपका रेफरेंस है:", "इसे संभाल कर रखें। समय पक्का करने के लिए हमारा फ्रंट डेस्क आपको कॉल करेगा।"],
  mr: ["विनंती मिळाली. तुमचा रेफरन्स आहे:", "तो जपून ठेवा. वेळ निश्चित करण्यासाठी आमचा फ्रंट डेस्क तुम्हाला कॉल करेल."],
};

/** The booking reference shown large after a request goes through, with a copy button and where to look it up. */
function RefBox({ code, words, payOnline }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch (e) {
      /* older browsers and pages without clipboard permission: copy through a hidden field */
      const ta = document.createElement("textarea"); ta.value = code; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
      document.body.appendChild(ta); ta.select(); try { ok = document.execCommand("copy"); } catch (e2) { ok = false; } ta.remove();
    }
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2200); }
  };
  return (
    <div className="refbox">
      <p>{words[0]}</p>
      <div className="ref-row">
        <motion.strong className="ref-code" initial={{ scale: 0.9 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5, visualDuration: 0.5 }}>{code}</motion.strong>
        <PressButton type="button" className={"ref-copy" + (copied ? " done" : "")} onClick={copy} aria-label={t("Copy reference")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {copied ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>}
          </svg>
          <span aria-live="polite">{copied ? t("Copied") : t("Copy")}</span>
        </PressButton>
      </div>
      <p>{words[1]}</p>
      <p className="ref-find">{t("You can check this booking any time in")} <a href="/patient.html">{t("Find booking")} {"\u2192"}</a></p>
      {payOnline ? <p><a href="/patient.html#pay">{t("Pay the fee online")}</a></p> : null}
    </div>
  );
}

/** Small spray of dots from the submit button when a request goes through. */
function Burst({ onDone }) {
  const dots = useMemo(() => Array.from({ length: 18 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.4, dist = 70 + Math.random() * 90;
    return { x: Math.cos(a) * dist, y: Math.sin(a) * dist + 40, size: 6 + Math.random() * 6, time: 0.9 + Math.random() * 0.4, color: ["#2563eb", "#0ea5e9", "#06b6d4", "#22c55e", "#f59e0b"][i % 5] };
  }), []);
  return dots.map((d, i) => (
    <motion.span key={i} aria-hidden="true"
      style={{ position: "absolute", left: "50%", top: "50%", width: d.size, height: d.size, marginLeft: -d.size / 2, marginTop: -d.size / 2, borderRadius: "50%", background: d.color, pointerEvents: "none", zIndex: 5 }}
      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x: d.x, y: d.y, opacity: 0, scale: 0.3 }} transition={{ duration: d.time, ease: [0.16, 1, 0.3, 1] }}
      onAnimationComplete={i === 0 ? onDone : undefined} />
  ));
}

/** Mobile number field with a live hint: how many digits so far, and a tick once it is a full 10-digit number.
    It only guides; the database still does the real check when the form is sent. */
function PhoneField({ label }) {
  const { t } = useLang();
  const ref = useRef(null);
  const [digits, setDigits] = useState(0);
  useEffect(() => {                                           // clear the hint when the form is reset after sending
    const form = ref.current && ref.current.form; if (!form) return undefined;
    const clear = () => setDigits(0);
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);
  const count = v => v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").length;
  const ok = digits === 10;
  return (
    <motion.label variants={field} className="phone-field">{label}
      <span className="phone-wrap">
        <input ref={ref} name="phone" type="tel" inputMode="numeric" maxLength={16} required autoComplete="tel" placeholder={t("10 digit number")}
          onInput={e => setDigits(count(e.currentTarget.value))} />
        <AnimatePresence>
          {ok ? <motion.span key="ok" className="phone-ok" aria-hidden="true" initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", bounce: 0.5, visualDuration: 0.35 }}>✓</motion.span> : null}
        </AnimatePresence>
      </span>
      <span className={"phone-hint" + (ok ? " ok" : "")} aria-live="polite">
        {digits === 0 ? "\u00a0" : ok ? t("Looks good") : digits + " / 10"}
      </span>
    </motion.label>
  );
}

/** Shared form behaviour: fields lean in on focus, controls bounce on change, the form shakes on a problem. */
function useFormMotion() {
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate();
  const lab = e => (e.target.closest ? e.target.closest("label") : null);
  return {
    scope,
    shake: () => { if (!reduce && scope.current) animate(scope.current, { x: [0, -10, 10, -7, 7, -3, 0] }, { duration: 0.5, ease: "easeInOut" }); },
    handlers: reduce ? {} : {
      onFocus: e => { const l = lab(e); if (l && e.target.type !== "checkbox") { animate(l, { x: 4 }, { type: "spring", stiffness: 420, damping: 24 }); animate(e.target, { scale: [0.985, 1] }, { type: "spring", stiffness: 380, damping: 16 }); } },
      onBlur: e => { const l = lab(e); if (l && e.target.type !== "checkbox") animate(l, { x: 0 }, { type: "spring", stiffness: 300, damping: 22 }); },
      onChange: e => {
        const el = e.target;
        if (el.type === "checkbox") animate(el, { scale: [0.6, 1.25, 1], rotate: [0, el.checked ? 12 : -12, 0] }, { duration: 0.45, ease: "easeOut" });
        else if (el.tagName === "SELECT" || el.type === "date") animate(el, { scale: [1.03, 1] }, { type: "spring", stiffness: 360, damping: 14 });
      },
    },
  };
}

function Result({ result }) {
  return (
    <AnimatePresence mode="wait">
      {result ? (
        <motion.div key={result.key} className={"res " + result.cls} initial={{ opacity: 0, y: 14, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
          transition={{ type: "spring", bounce: 0.4, visualDuration: 0.45 }}>{result.body}</motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Dark panel beside the appointment form: the three steps, a phone number and the emergency note. */
function HowItWorks() {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const steps = [
    ["Fill the form", "Choose the speciality, doctor and a date that suits you."],
    ["We call you", "Our front desk calls to confirm the time."],
    ["Visit the hospital", "Come at the confirmed time and meet your doctor."],
  ];
  const blob = i => (reduce ? undefined : { x: [0, i ? 40 : -30, 0], y: [0, i ? -30 : 36, 0], scale: [1, 1.18, 1] });
  return (
    <aside className="book-side">
      <motion.span className="bs-blob b1" aria-hidden="true" animate={blob(0)} transition={{ duration: 9, ease: "easeInOut", repeat: Infinity }} />
      <motion.span className="bs-blob b2" aria-hidden="true" animate={blob(1)} transition={{ duration: 12, ease: "easeInOut", repeat: Infinity }} />
      <span className="bs-tag">{t("How it works")}</span>
      <motion.ol className="bs-steps" variants={stagger(0.22, 0.25)} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}>
        {steps.map(([title, text], i) => (
          <motion.li key={title} variants={{ hidden: { opacity: 0, x: -22 }, show: { opacity: 1, x: 0, transition: { type: "spring", bounce: 0.25, visualDuration: 0.5 } } }}>
            <motion.span className="n" aria-hidden="true" variants={{ hidden: { scale: 0 }, show: { scale: 1, transition: { type: "spring", bounce: 0.55, visualDuration: 0.5 } } }}>{i + 1}</motion.span>
            <div><b>{t(title)}</b><p>{t(text)}</p></div>
          </motion.li>
        ))}
      </motion.ol>
      <div className="bs-talk">
        <span>{t("Prefer to talk?")}</span>
        <a className="bs-phone" href={TEL}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>
          <span>80979 96418</span>
        </a>
        <a className="bs-wa" href={WA} target="_blank" rel="noopener">{t("WhatsApp us")}</a>
      </div>
      <p className="bs-em"><span className="dot" aria-hidden="true" />{t("Emergency? Do not wait for a call back. Call now, we are open 24 hours.")}</p>
    </aside>
  );
}

/** Online appointment request. Sends the same request to the database as the HTML version did. */
function BookForm({ doctors, preset }) {
  const { t, lang } = useLang();
  const { scope, shake, handlers } = useFormMotion();
  const today = useMemo(() => ist(new Date()), []), max = useMemo(() => ist(new Date(Date.now() + 30 * 864e5)), []);
  const [spec, setSpec] = useState(""), [doctorId, setDoctorId] = useState(""), [date, setDate] = useState(today);
  const [slots, setSlots] = useState(null), [slot, setSlot] = useState("");
  const [busy, setBusy] = useState(false), [result, setResult] = useState(null), [burst, setBurst] = useState(0);
  const specs = useMemo(() => [...new Set(doctors.map(d => d.speciality))], [doctors]);

  useEffect(() => {
    if (!preset || !preset.name) return;
    const one = doctors.find(d => d.name === preset.name);                       // a single doctor was chosen (doctor page / Meet our doctors)
    if (one) { setSpec(one.speciality); setDoctorId(one.id !== undefined ? String(one.id) : ""); }
    else if (specs.includes(preset.name)) { setSpec(preset.name); setDoctorId(""); }
  }, [preset, specs, doctors]);
  useEffect(() => {                                           // time slots for the chosen doctor and day, when that doctor has fixed slots
    let live = true; setSlots(null); setSlot("");
    if (!doctorId || !date) return undefined;
    sb().rpc("doctor_slots", { p_doctor: Number(doctorId), p_date: date }).then(r => {
      if (!live || !(r.data || []).length) return;
      setSlots(r.data.filter(x => x.free));
    });
    return () => { live = false; };
  }, [doctorId, date]);

  const say = (body, cls) => setResult({ key: Date.now(), cls, body });
  const submit = async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, f = form.elements;
    if (f.website.value) return;                              // bots fill hidden fields
    if (!form.reportValidity()) { shake(); return; }
    setBusy(true); say(t("Sending your request…"), "ok");
    const { data, error } = await sb().rpc("book_appointment_v2", {
      p_name: f.name.value, p_phone: f.phone.value, p_age: f.age.value === "" ? null : Number(f.age.value),
      p_gender: f.gender.value || null, p_doctor_id: Number(doctorId), p_date: date, p_reason: f.reason.value, p_consent: f.consent.checked,
      p_heard: f.heard.value || null, p_slot: slot || null, p_lang: lang });
    setBusy(false);
    if (error) { say((error.message || "Could not send the request") + " You can also call 80979 96418.", "err"); shake(); return; }
    const words = DONE[lang] || DONE.en;
    try { sessionStorage.setItem("care_ref", data.ref); sessionStorage.setItem("care_phone", f.phone.value); } catch (e) { /* private mode */ }   // pre-fills "Find booking"
    say(<RefBox code={data.ref} words={words} payOnline={data.pay_online} />, "ok");
    setBurst(Date.now());
    form.reset(); setSpec(""); setDoctorId(""); setDate(today);
  };

  return (
    <motion.form className="book" id="bookForm" noValidate ref={scope} onSubmit={submit} {...handlers}
      variants={stagger(0.055, 0.2)} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}>
      <div className="f">
        <motion.label variants={field}>{t("Patient name")}<input name="name" type="text" maxLength={80} required autoComplete="name" /></motion.label>
        <PhoneField label={t("Mobile number")} />
        <motion.label variants={field}>{t("Age")}<input name="age" type="number" min="0" max="120" /></motion.label>
        <motion.label variants={field}>{t("Gender")}
          <select name="gender" defaultValue=""><option value="">{t("Prefer not to say")}</option><option value="M">{t("Male")}</option><option value="F">{t("Female")}</option><option value="O">{t("Other")}</option></select>
        </motion.label>
        <motion.label variants={field}>{t("Speciality")}
          <select name="spec" required value={spec} onChange={e => { setSpec(e.target.value); setDoctorId(""); }}>
            <option value="">{t("Choose speciality")}</option>{specs.map(s => <option key={s} value={s}>{t(s)}</option>)}
          </select>
        </motion.label>
        <motion.label variants={field}>{t("Doctor")}
          <select name="doctor" required value={doctorId} onChange={e => setDoctorId(e.target.value)}>
            <option value="">{t("Choose doctor")}</option>
            {doctors.filter(d => d.speciality === spec).map(d => <option key={d.id} value={d.id}>{d.name + " (" + d.timing + ")"}</option>)}
          </select>
        </motion.label>
        <motion.label variants={field}>{t("Preferred date")}<input name="date" type="date" required min={today} max={max} value={date} onChange={e => setDate(e.target.value)} /></motion.label>
        <AnimatePresence>
          {slots ? (
            <motion.label key="slot" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING}>{t("Time")}
              <select name="slot" required value={slot} onChange={e => setSlot(e.target.value)}>
                <option value="">{t(slots.length ? "Choose time" : "No free time on this day")}</option>
                {slots.map(x => <option key={x.slot} value={x.slot}>{fmtSlot(x.slot)}</option>)}
              </select>
            </motion.label>
          ) : null}
        </AnimatePresence>
        <motion.label variants={field}>{t("What is the problem? (optional)")}<input name="reason" type="text" maxLength={300} /></motion.label>
        <motion.label variants={field}>{t("How did you hear about us?")}
          <select name="heard" defaultValue=""><option value="">{t("Choose")}</option><option value="google">Google</option><option value="meta">Facebook / Instagram</option><option value="referral">{t("Doctor or friend")}</option><option value="camp">{t("Health camp")}</option><option value="walk_by">{t("Saw the hospital")}</option><option value="other">{t("Other")}</option></select>
        </motion.label>
        <motion.label variants={field} className="wide" style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, fontWeight: 400 }}>
          <input name="consent" type="checkbox" style={{ marginTop: 4 }} /> <span>{t("The hospital may call or WhatsApp me about this appointment.")}</span>
        </motion.label>
        <label className="hp" aria-hidden="true">Leave this empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
        <motion.div className="wide" variants={field} style={{ position: "relative" }}>
          <PressButton className="btn btn-primary" type="submit" disabled={busy}>{t("Request appointment")}</PressButton>
          {burst ? <Burst key={burst} onDone={() => setBurst(0)} /> : null}
        </motion.div>
      </div>
      <div id="bookRes" role="status" aria-live="polite"><Result result={result} /></div>
    </motion.form>
  );
}

/** "Not sure which doctor": tap a common problem to see who usually treats it; it is also written into the call-back form. */
function Helper({ doctors, onPick }) {
  const { t } = useLang();
  const [picked, setPicked] = useState(null);
  const pairs = useMemo(() => {
    const used = new Set(), out = [];                         // one reason per speciality, never the same reason twice
    [...new Set(doctors.map(d => d.speciality))].forEach(name => {
      const tag = ((SPEC_INFO[name] || [])[2] || []).find(x => !used.has(x));
      if (tag) { used.add(tag); out.push([tag, name]); }
    });
    return out;
  }, [doctors]);
  if (pairs.length < 3) return null;
  const pick = p => { setPicked(p); onPick((p[0] + " (" + p[1] + ")").slice(0, 200)); };
  return (
    <div className="helper" id="helper">
      <div className="helper-q">{t("Tap what is troubling you")}</div>
      <motion.div className="helper-chips" id="helperChips" role="group" aria-label="Common problems" variants={stagger(0.04)} initial="hidden" whileInView="show" viewport={VIEW}>
        {pairs.map(p => (
          <motion.button key={p[0]} className="hchip" type="button" aria-pressed={picked === p} onClick={() => pick(p)} whileTap={{ scale: 0.92 }}
            variants={{ hidden: { opacity: 0, scale: 0.6, y: 10 }, show: { opacity: 1, scale: 1, y: 0, transition: { type: "spring", bounce: 0.4, visualDuration: 0.4 } } }}>{t(p[0])}</motion.button>
        ))}
      </motion.div>
      <div role="status" aria-live="polite">
        <AnimatePresence mode="wait">
          {picked ? (
            <motion.div className="helper-out" id="helperOut" key={picked[0]} initial={{ opacity: 0, scale: 0.85, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", bounce: 0.45, visualDuration: 0.45 }}>
              <small>{t("Usually seen by")}</small><b>{t(picked[1])}</b>
              <span className="who">{doctors.filter(d => d.speciality === picked[1]).map(d => d.name).join(", ")}</span>
              <span className="hnote">{t("Our front desk will confirm the right doctor when they call.")}</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CallBack({ doctors }) {
  const { t } = useLang();
  const { scope, shake, handlers } = useFormMotion();
  const [interest, setInterest] = useState(""), [pulse, setPulse] = useState(0);
  const [busy, setBusy] = useState(false), [result, setResult] = useState(null), [burst, setBurst] = useState(0);
  const submit = async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, f = form.elements;
    if (f.website.value) return;
    if (!form.reportValidity()) { shake(); return; }
    setBusy(true);
    const { error } = await sb().rpc("submit_enquiry", { p_name: f.name.value, p_phone: f.phone.value, p_interest: interest, p_consent: f.consent.checked });
    setBusy(false);
    setResult({ key: Date.now(), cls: error ? "err" : "ok", body: error ? (error.message || "Could not send") + " You can also call 80979 96418." : t("Thank you. We will call you soon.") });
    if (error) { shake(); return; }
    setBurst(Date.now()); form.reset(); setInterest("");
  };
  return (
    <div className="call-split">
      <motion.div className="call-copy" variants={stagger()} initial="hidden" whileInView="show" viewport={VIEW}>
        <motion.span className="call-ico" aria-hidden="true" variants={rise({ x: -24 })}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M8 9h8M8 13h5" /></svg>
        </motion.span>
        <motion.h2 variants={rise({ x: -24 })}>{t("Not sure which doctor? We will call you")}</motion.h2>
        <motion.p className="lead" variants={rise({ x: -24 })}>{t("Leave your number and tell us the problem. Our front desk will call and guide you.")}</motion.p>
        <Helper doctors={doctors} onPick={text => { setInterest(text); setPulse(Date.now()); }} />
      </motion.div>
      <motion.form className="book" id="callForm" noValidate ref={scope} onSubmit={submit} {...handlers}
        variants={stagger(0.055, 0.2)} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.15 }}>
        <div className="f">
          <motion.label variants={field}>{t("Your name")}<input name="name" type="text" maxLength={80} required autoComplete="name" /></motion.label>
          <PhoneField label={t("Mobile number")} />
          <motion.label variants={field} className="wide">{t("What is the problem? (optional)")}
            <motion.input name="interest" type="text" maxLength={200} value={interest} onChange={e => setInterest(e.target.value)}
              key={pulse} initial={pulse ? { boxShadow: "0 0 0 0px rgba(37,99,235,.55)" } : false} animate={{ boxShadow: "0 0 0 8px rgba(37,99,235,0)" }} transition={{ duration: 0.9 }} />
          </motion.label>
          <motion.label variants={field} className="wide" style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, fontWeight: 400 }}>
            <input name="consent" type="checkbox" required style={{ marginTop: 4 }} /> <span>{t("Yes, the hospital may call or WhatsApp me on this number.")}</span>
          </motion.label>
          <label className="hp" aria-hidden="true">Leave this empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
          <motion.div className="wide" variants={field} style={{ position: "relative" }}>
            <PressButton className="btn btn-primary" type="submit" disabled={busy}>{t("Call me back")}</PressButton>
            {burst ? <Burst key={burst} onDone={() => setBurst(0)} /> : null}
          </motion.div>
        </div>
        <div id="callRes" role="status" aria-live="polite"><Result result={result} /></div>
      </motion.form>
    </div>
  );
}

/** Shown only when the live doctor list has arrived from the database (same rule as the HTML version). */
export default function Booking({ doctors, preset }) {
  const { t } = useLang();
  return (
    <section id="book" className="has-deco"><Deco layout={0} id="book" /><div className="wrap">
      <Heading title={t("Request an appointment online")} lead={t("Fill this short form. Our front desk will call you to confirm the time.")} />
      <motion.div className="book-split" initial={{ opacity: 0, y: 36, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true, amount: 0.1 }} transition={SPRING}>
        <HowItWorks />
        <BookForm doctors={doctors} preset={preset} />
      </motion.div>
      <CallBack doctors={doctors} />
    </div></section>
  );
}
