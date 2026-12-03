import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Heading, PressLink, SPRING, Tilt, VIEW, rise, stagger } from "../lib/motion.jsx";
import { MAPS, TEL, TEL2, WA } from "../lib/config.js";
import Deco from "./Deco.jsx";

const PHOTOS = [
  ["reception.jpg", "Reception and waiting area on the ground floor", "Reception", "50% 72%"],
  ["opd-room.jpg", "OPD consulting room with an examination couch and the doctor's desk", "OPD consulting room"],
  ["ot.jpg", "Operation theatre with surgical lights and operating table", "Operation theatre", "50% 80%"],
  ["ward.jpg", "General ward with several beds and curtains", "General ward"],
  ["deluxe.jpg", "Deluxe room with a single bed, air conditioner and curtains", "Deluxe room"],
  ["lab.jpg", "Laboratory bench with testing machines and sample tubes", "Laboratory"],
];
const FACILITIES = [
  ["24×7 emergency service", ""], ["OPD consulting rooms", " on the ground floor"], ["Operation theatre", " for surgeries"],
  ["General ward and deluxe room", " for admission"], ["Laboratory", " for tests inside the hospital"], ["Sonography", " available in the hospital"],
  ["Pharmacy", " inside the hospital"], ["Waiting areas", " on the ground and first floor"],
];

/** Full-screen photo. It grows out of the thumbnail; drag it down, press Esc or tap outside to close; arrows move between photos. */
function Lightbox({ index, setIndex }) {
  const { t } = useLang();
  const [file, alt, caption] = PHOTOS[index];
  const go = step => setIndex((index + step + PHOTOS.length) % PHOTOS.length);
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") setIndex(null); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
  return (
    <motion.div className="lightbox" role="dialog" aria-modal="true" aria-label={caption} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIndex(null)}>
      <motion.img key={file} layoutId={"ph-" + file} src={"/img/" + file} alt={alt} onClick={e => e.stopPropagation()}
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.7} onDragEnd={(e, info) => { if (Math.abs(info.offset.y) > 110) setIndex(null); }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }} />
      <motion.p className="lightbox-cap" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.15 } }}>{t(caption)} <span>{index + 1} / {PHOTOS.length}</span></motion.p>
      <button className="lightbox-nav prev" type="button" aria-label="Previous photo" onClick={e => { e.stopPropagation(); go(-1); }}>{"\u2190"}</button>
      <button className="lightbox-nav next" type="button" aria-label="Next photo" onClick={e => { e.stopPropagation(); go(1); }}>{"\u2192"}</button>
      <button className="lightbox-x" type="button" aria-label="Close" autoFocus onClick={() => setIndex(null)}>×</button>
    </motion.div>
  );
}

export function Facilities() {
  const { t } = useLang();
  const [shown, setShown] = useState(null);                    // index of the photo open in the lightbox
  return (
    <section id="facilities" className="alt has-deco"><Deco layout={1} id="facilities" /><div className="wrap">
      <Heading title={t("Inside the hospital")} lead={t("Consultation, tests, medicines, surgery and admission in one building.")} />
      <motion.div className="gal" variants={stagger(0.09)} initial="hidden" whileInView="show" viewport={VIEW}>
        {PHOTOS.map(([file, alt, caption, focus], i) => (
          <motion.figure key={file} variants={rise({ y: 40, scale: 0.92 })} whileHover="zoom" className="gal-open" role="button" tabIndex={0} aria-haspopup="dialog"
            onClick={() => setShown(i)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setShown(i); } }}>
            <motion.img layoutId={"ph-" + file} src={"/img/" + file} alt={alt} loading="lazy" style={focus ? { objectPosition: focus } : undefined}
              variants={{ zoom: { scale: 1.09 } }} transition={{ type: "spring", stiffness: 200, damping: 20 }} />
            <figcaption>{t(caption)}</figcaption>
          </motion.figure>
        ))}
      </motion.div>
      <AnimatePresence>{shown !== null ? <Lightbox key="lb" index={shown} setIndex={setShown} /> : null}</AnimatePresence>
      <motion.ul className="faclist" variants={stagger(0.05)} initial="hidden" whileInView="show" viewport={VIEW}>
        {FACILITIES.map(([bold, rest]) => <motion.li key={bold} variants={rise({ x: -18 })}><b>{t(bold)}</b>{rest ? t(rest) : null}</motion.li>)}
      </motion.ul>
    </div></section>
  );
}

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", viewBox: "0 0 24 24" };
const REASONS = [
  [<svg {...ICON}><path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" /><circle cx="10" cy="8" r="3.5" /><path d="M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.7a3.5 3.5 0 0 1 0 6.6" /></svg>,
    "Many specialists, one address", "Physician, surgery, gynecology, pediatrics, orthopedics, cardiology, nephrology, urology and more, without travelling across the city."],
  [<svg {...ICON}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
    "Open 24 hours", "The hospital is open day and night, all seven days. Evening OPD slots suit people who work during the day."],
  [<svg {...ICON}><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>,
    "Easy to reach", "On the ground floor, near Chirag Nagar Police Station and opposite Naval Park, just off LBS Marg."],
];

export function Why() {
  const { t } = useLang();
  return (
    <section id="why" className="has-deco"><Deco layout={1} id="why" /><div className="wrap">
      <Heading title={t("Why families choose Care")} lead={t("One hospital in your neighbourhood for everyday illness and specialist treatment.")} />
      <motion.div className="three" variants={stagger(0.12)} initial="hidden" whileInView="show" viewport={VIEW} style={{ perspective: 900 }}>
        {REASONS.map(([icon, title, text]) => (
          <motion.div key={title} variants={rise({ y: 36 })} style={{ perspective: 900 }}>
            <Tilt className="card" whileHover={{ scale: 1.02 }}>
              <motion.span className="ico" aria-hidden="true" style={{ translateZ: 30 }} whileHover={{ rotate: [0, -12, 10, 0], transition: { duration: 0.5 } }}>{icon}</motion.span><b>{t(title)}</b><p>{t(text)}</p>
            </Tilt>
          </motion.div>
        ))}
      </motion.div>
    </div></section>
  );
}

export function Contact() {
  const { t } = useLang();
  return (
    <section id="contact" className="contact"><div className="wrap two">
      <motion.div variants={stagger(0.06)} initial="hidden" whileInView="show" viewport={VIEW}>
        <motion.h2 variants={rise({ y: 22 })}>{t("Book an appointment")}</motion.h2>
        <motion.p variants={rise({ y: 22 })} style={{ color: "#d7e2f5", margin: "0 0 18px", fontSize: 17 }}>{t("Call either number. Tell us the problem and we will guide you to the right doctor.")}</motion.p>
        <div className="phones">
          <motion.a href={TEL} variants={rise({ y: 22 })}>80979 96418</motion.a>
          <motion.a href={TEL2} variants={rise({ y: 22 })}>82658 97786</motion.a>
        </div>
        <div className="cta" style={{ marginTop: 22 }}>
          <PressLink className="btn btn-light" href={MAPS} target="_blank" rel="noopener" variants={rise({ y: 22 })}>{t("Get directions")}</PressLink>
          <PressLink className="btn btn-wa" href={WA} target="_blank" rel="noopener" variants={rise({ y: 22 })}>{t("WhatsApp 80979 96418")}</PressLink>
          <PressLink className="btn btn-ghost" href="mailto:carehospital007@gmail.com" variants={rise({ y: 22 })}>{t("Email us")}</PressLink>
        </div>
      </motion.div>
      <motion.dl className="info" initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={VIEW} transition={{ ...SPRING, delay: 0.2 }}>
        <dt>{t("Address")}</dt>
        <dd>{t("Ground Floor, New Taj Building, near Chirag Nagar Police Station, Opp. Naval Park, Ghatkopar (W), Mumbai 400086")}</dd>
        <dt>{t("Hours")}</dt>
        <dd>{t("Open 24 hours, all days. OPD Monday to Saturday.")}</dd>
        <dt>{t("Email")}</dt>
        <dd><a href="mailto:carehospital007@gmail.com">carehospital007@gmail.com</a></dd>
      </motion.dl>
    </div></section>
  );
}

export function Footer() {
  const { t } = useLang();
  const link = { color: "#d7e2f5" };
  return (
    <>
      <footer><div className="wrap">
        {t("© Care Multispeciality Hospital, Ghatkopar (West), Mumbai. Consultant timings may change; please confirm by phone. ")}
        <a href="/privacy.html" style={link}>{t("Privacy")}</a>{" · "}<a href="/app.html" style={link} rel="nofollow">{t("Staff login")}</a>
      </div></footer>
      <div className="callbar">
        <PressLink className="btn btn-primary" href={TEL}>{t("Call now")}</PressLink>
        <PressLink className="btn btn-wa" href={WA} target="_blank" rel="noopener">{t("WhatsApp")}</PressLink>
        <PressLink className="btn btn-light" style={{ borderColor: "var(--line)" }} href={MAPS} target="_blank" rel="noopener">{t("Directions")}</PressLink>
      </div>
    </>
  );
}
