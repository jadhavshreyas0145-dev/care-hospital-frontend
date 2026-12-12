import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, MotionConfig, motion, useAnimate, useReducedMotion } from "framer-motion";
/* Fonts, served from the site itself: Outfit for headings, Plus Jakarta Sans for reading text,
   Noto Sans Devanagari for Hindi and Marathi. */
import "@fontsource-variable/outfit";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/playfair-display";       // hospital name in the header
import "./styles/landing.css";
import { LangProvider, LangSwitch, useLang } from "./lib/i18n.jsx";
import { PressButton, PressLink, SPRING, VIEW, rise, stagger } from "./lib/motion.jsx";
import { MAPS, TEL, WA, sb } from "./lib/config.js";

/* Landing page for ads and reels: one job only, getting the visitor to ask for a call back or to call.
   appointment.html?src=instagram records which ad sent the visitor; ?spec=Cardiology opens with that speciality chosen. */
const SPECS = ["Physician", "General Surgery", "Gynecology", "Dermatology", "Orthopedic Surgery", "Chest Physician", "ENT", "Pediatrics", "Pediatric Surgery", "Cardiology", "Nephrology", "Physiotherapy", "Psychiatry", "Urology", "Gastroenterology", "Neuro & Spine Surgery", "Oncology"];
const query = new URLSearchParams(location.search);
const SRC = ((query.get("src") || query.get("utm_source") || "").toLowerCase().match(/^[a-z0-9_-]{1,20}$/) || [""])[0];
const WANT = query.get("spec");
const item = rise({ y: 30 });
const WHY = [
  ["Many specialists, one address", "Physician, surgery, gynecology, pediatrics, orthopedics, cardiology, nephrology, urology and more, without travelling across the city."],
  ["Open 24 hours", "The hospital is open day and night, all seven days. Evening OPD slots suit people who work during the day."],
  ["Easy to reach", "On the ground floor, near Chirag Nagar Police Station and opposite Naval Park, just off LBS Marg."],
];

function CallForm({ specs }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate();
  const [spec, setSpec] = useState(WANT && SPECS.includes(WANT) ? WANT : "");
  const [busy, setBusy] = useState(false), [result, setResult] = useState(null);
  useEffect(() => { if (spec && !specs.includes(spec)) setSpec(""); }, [specs, spec]);
  const shake = () => { if (!reduce) animate(scope.current, { x: [0, -10, 10, -7, 7, -3, 0] }, { duration: 0.5 }); };
  const say = (text, cls) => { setResult({ key: Date.now(), text, cls }); if (cls === "err") shake(); };
  const submit = async ev => {
    ev.preventDefault();
    const form = ev.currentTarget, f = form.elements;
    if (f.website.value) return;                              // bots fill hidden fields
    if (!form.reportValidity()) { shake(); return; }
    const db = sb();
    if (!db) return say("Could not send. You can also call 80979 96418.", "err");
    setBusy(true);
    const interest = [spec, f.interest.value.trim(), SRC ? "(from: " + SRC + ")" : ""].filter(Boolean).join(" · ").slice(0, 200);
    const { error } = await db.rpc("submit_enquiry", { p_name: f.name.value, p_phone: f.phone.value, p_interest: interest, p_consent: f.consent.checked });
    setBusy(false);
    if (error) return say((error.message || "Could not send") + " You can also call 80979 96418.", "err");
    say(t("Thank you. We will call you soon."), "ok");
    form.reset(); setSpec("");
  };
  const field = rise({ y: 16 });
  return (
    <motion.form id="callForm" noValidate ref={scope} onSubmit={submit} variants={stagger(0.06, 0.35)} initial="hidden" animate="show">
      <motion.label variants={field}>{t("Your name")}<input name="name" type="text" maxLength={80} required autoComplete="name" /></motion.label>
      <motion.label variants={field}>{t("Mobile number")}<input name="phone" type="tel" inputMode="numeric" maxLength={14} required autoComplete="tel" placeholder={t("10 digit number")} /></motion.label>
      <motion.label variants={field}>{t("Speciality")}
        <select name="spec" value={spec} onChange={e => setSpec(e.target.value)}><option value="">{t("Choose speciality")}</option>{specs.map(s => <option key={s} value={s}>{t(s)}</option>)}</select>
      </motion.label>
      <motion.label variants={field}>{t("What is the problem? (optional)")}<input name="interest" type="text" maxLength={120} /></motion.label>
      <motion.label variants={field} className="check"><input name="consent" type="checkbox" required /> <span>{t("Yes, the hospital may call or WhatsApp me on this number.")}</span></motion.label>
      <label className="hp" aria-hidden="true">Leave this empty<input name="website" type="text" tabIndex={-1} autoComplete="off" /></label>
      <motion.div variants={field}><PressButton className="btn btn-primary" type="submit" disabled={busy}>{t("Call me back")}</PressButton></motion.div>
      <div id="callRes" role="status" aria-live="polite">
        <AnimatePresence mode="wait">
          {result ? <motion.div key={result.key} className={"res " + result.cls} initial={{ opacity: 0, y: 12, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>{result.text}</motion.div> : null}
        </AnimatePresence>
      </div>
    </motion.form>
  );
}

function Landing() {
  const { t } = useLang();
  const [specs, setSpecs] = useState(SPECS), [docCount, setDocCount] = useState(27);
  useEffect(() => {
    const db = sb(); if (!db) return;
    db.from("doctors").select("speciality").order("sort").then(({ data }) => {
      if (!data || !data.length) return;
      setSpecs([...new Set(data.map(d => d.speciality))]); setDocCount(data.length);
    });
  }, []);
  const specCount = useMemo(() => specs.length, [specs]);
  return (
    <>
      <div className="top"><div className="wrap">
        <span><b>{t("Open 24 hours")}</b>{t(" · 24×7 emergency service")}</span>
        <span>{t("Chirag Nagar, Ghatkopar (West), Mumbai 400086")}</span>
        <LangSwitch />
      </div></div>
      <div className="bar"><div className="wrap">
        <a className="brand" href="/" aria-label="Care Multispeciality Hospital home">
          <span className="logo-badge"><img src="/img/logo-mark.png" width="34" height="34" alt="Care Multispeciality Hospital logo" /></span>
          <span><strong><em>Care</em> Multispeciality Hospital</strong><span>{t("Ghatkopar (West), Mumbai")}</span></span>
        </a>
        <PressLink className="btn btn-primary" href={TEL}>{t("Call 80979 96418")}</PressLink>
      </div></div>
      <main>
        <div className="hero"><div className="wrap grid">
          <motion.div variants={stagger(0.08, 0.1)} initial="hidden" animate="show">
            <motion.span className="pill" variants={item}><span className="dot" aria-hidden="true" />{t("Open 24 hours · emergency service")}</motion.span>
            <motion.h1 variants={item}>{t("Specialist doctors for your whole family, close to home in Ghatkopar.")}</motion.h1>
            <motion.p className="lead" variants={item}>{t("Leave your number and tell us the problem. Our front desk will call and guide you.")}</motion.p>
            <ul className="ticks">
              <motion.li variants={item}><span>{specCount}</span> <span>{t("Specialities")}</span>{" · "}<span>{docCount}</span> <span>{t("Consultants")}</span></motion.li>
              <motion.li variants={item}>{t("Open 24 hours, all days. OPD Monday to Saturday.")}</motion.li>
              <motion.li variants={item}>{t("On the ground floor, near Chirag Nagar Police Station and opposite Naval Park, just off LBS Marg.")}</motion.li>
            </ul>
            <div className="cta">
              <PressLink className="btn btn-primary" href={TEL} variants={item}>{t("Call to book: 80979 96418")}</PressLink>
              <PressLink className="btn btn-wa" href={WA} target="_blank" rel="noopener" variants={item}>{t("WhatsApp us")}</PressLink>
            </div>
            <motion.div className="photo" variants={item}><img src="/img/building.jpg" width="1184" height="794" alt="Care Multispeciality Hospital building in Chirag Nagar, Ghatkopar West, with the 24x7 emergency service sign" /></motion.div>
          </motion.div>
          <motion.div className="card" id="form" initial={{ opacity: 0, y: 36, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...SPRING, delay: 0.25 }}>
            <h2>{t("Not sure which doctor? We will call you")}</h2>
            <p>{t("Leave your number and tell us the problem. Our front desk will call and guide you.")}</p>
            <CallForm specs={specs} />
            <p className="small"><a href="/#doctors">{t("See doctors & OPD timings")}</a></p>
          </motion.div>
        </div></div>
        <section><motion.div className="wrap three" variants={stagger(0.12)} initial="hidden" whileInView="show" viewport={VIEW}>
          {WHY.map(([title, text]) => (
            <motion.div className="why" key={title} variants={rise({ y: 32 })} whileHover={{ y: -6 }}><b>{t(title)}</b><p>{t(text)}</p></motion.div>
          ))}
        </motion.div></section>
        <section className="where"><motion.div className="wrap" initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={VIEW} transition={SPRING}>
          <p><b>{t("Address")}</b><br />{t("Ground Floor, New Taj Building, near Chirag Nagar Police Station, Opp. Naval Park, Ghatkopar (W), Mumbai 400086")}</p>
          <PressLink className="btn btn-out" href={MAPS} target="_blank" rel="noopener">{t("Get directions")}</PressLink>
        </motion.div></section>
      </main>
      <footer><div className="wrap">{t("© Care Multispeciality Hospital, Ghatkopar (West), Mumbai. Consultant timings may change; please confirm by phone. ")}<a href="/privacy.html">{t("Privacy")}</a></div></footer>
      <div className="callbar">
        <PressLink className="btn btn-primary" href={TEL}>{t("Call now")}</PressLink>
        <PressLink className="btn btn-wa" href={WA} target="_blank" rel="noopener">{t("WhatsApp")}</PressLink>
      </div>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode><MotionConfig reducedMotion="user"><LangProvider><Landing /></LangProvider></MotionConfig></StrictMode>
);
