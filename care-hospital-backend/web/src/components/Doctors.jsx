import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Heading, PressButton, PressLink, SPRING, VIEW } from "../lib/motion.jsx";
import { DOC_ILL, SPEC_ICON, SPEC_INFO } from "../data/specialities.js";
import { TEL } from "../lib/config.js";
import Deco from "./Deco.jsx";

const SPEC_PHOTO = "/img/doctor.jpg";   // general photo for the speciality card; set to "" to use the drawing instead
const jump = id => { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: "smooth", block: "start" }); };
const pad = n => String(n).padStart(2, "0");

/** Picture side of the speciality card: the photo tilts gently towards the pointer. */
function SpecArt({ icon, name }) {
  const reduce = useReducedMotion();
  const [photoOk, setPhotoOk] = useState(Boolean(SPEC_PHOTO));
  const rx = useSpring(useMotionValue(0), { stiffness: 160, damping: 18 });
  const ry = useSpring(useMotionValue(0), { stiffness: 160, damping: 18 });
  const zoom = useSpring(useMotionValue(1), { stiffness: 160, damping: 18 });
  const move = e => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 7); rx.set(-((e.clientY - r.top) / r.height - 0.5) * 7); zoom.set(1.05);
  };
  const rest = () => { rx.set(0); ry.set(0); zoom.set(1); };
  const badge = (
    <motion.span className="spec-badge" key={"badge-" + name} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", bounce: 0.5, visualDuration: 0.5, delay: 0.15 }}>
      {/* fixed icon markup from data/specialities.js */}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: SPEC_ICON[icon] || SPEC_ICON.stetho }} />
    </motion.span>
  );
  return (
    <div className={"spec-art" + (photoOk ? " has-photo" : "")} aria-hidden="true" onPointerMove={move} onPointerLeave={rest}>
      {photoOk ? (
        <motion.img className="spec-photo" src={SPEC_PHOTO} alt="" decoding="async" onError={() => setPhotoOk(false)}
          key={"photo-" + name} initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          style={{ rotateX: rx, rotateY: ry, scale: zoom }} />
      ) : (
        <div className="doc-team" dangerouslySetInnerHTML={{ __html: DOC_ILL[1] + DOC_ILL[0] }} />
      )}
      {badge}
    </div>
  );
}

/** Large card that walks through the specialities one at a time (arrows, dots, swipe). */
function SpecShowcase({ names, doctors, index, setIndex, onFind, onBook, canBook }) {
  const { t } = useLang();
  const touchX = useRef(null);
  if (!names.length) return null;
  const i = ((index % names.length) + names.length) % names.length;
  const name = names[i], info = SPEC_INFO[name] || ["stetho", "", []];
  const who = doctors.filter(d => d.speciality === name).map(d => d.name).join(", ");
  const kids = { hidden: { opacity: 0, x: 28 }, show: { opacity: 1, x: 0, transition: { type: "spring", bounce: 0.15, visualDuration: 0.4 } } };
  return (
    <motion.div className="spec-show" id="specShow" aria-roledescription="carousel" aria-label="Specialities"
      initial={{ opacity: 0, y: 40, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={VIEW} transition={SPRING}
      onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (touchX.current === null) return; const dx = e.changedTouches[0].clientX - touchX.current; touchX.current = null;
        if (Math.abs(dx) > 50) setIndex(i + (dx < 0 ? 1 : -1));
      }}>
      <div className="spec-card">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div className="spec-body" key={name} initial="hidden" animate="show" exit={{ opacity: 0, x: -18, transition: { duration: 0.14 } }}
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045 } } }}>
            <motion.span className="spec-count" variants={kids}>{pad(i + 1) + " / " + pad(names.length)}</motion.span>
            <motion.h3 variants={kids}>{t(name)}</motion.h3>
            {info[1] ? <motion.p variants={kids}>{t(info[1])}</motion.p> : null}
            {info[2].length ? <motion.div className="spec-sub" variants={kids}>{t("Common reasons to visit")}</motion.div> : null}
            {info[2].length ? <motion.div className="spec-tags" variants={kids}>{info[2].map(tag => <span key={tag}>{t(tag)}</span>)}</motion.div> : null}
            <motion.div className="spec-docs" variants={kids}><b>{who}</b></motion.div>
            <motion.div className="spec-actions" variants={kids}>
              <PressButton className="btn btn-line" type="button" onClick={() => onFind(name)}>{t("Find doctor")}</PressButton>
              {canBook
                ? <PressButton className="btn btn-line" type="button" onClick={() => onBook(name)}>{t("Book appointment")}</PressButton>
                : <PressLink className="btn btn-line" href={TEL}>{t("Call to book")}</PressLink>}
            </motion.div>
          </motion.div>
        </AnimatePresence>
        <SpecArt icon={info[0]} name={name} />
      </div>
      <button className="spec-nav spec-prev" type="button" aria-label="Previous speciality" onClick={() => setIndex(i - 1)}>{"←"}</button>
      <button className="spec-nav spec-next" type="button" aria-label="Next speciality" onClick={() => setIndex(i + 1)}>{"→"}</button>
      <div className="spec-foot">
        <div className="spec-dots" aria-hidden="true">{names.map((n, k) => <i key={n} className={k === i ? "on" : ""} />)}</div>
        <PressButton className="btn btn-primary" type="button" onClick={() => onFind("All")}>{t("View all doctors")}</PressButton>
      </div>
    </motion.div>
  );
}

const card = {
  hidden: { opacity: 0, y: 26, scale: 0.95 },
  show: i => ({ opacity: 1, y: 0, scale: 1, transition: { type: "spring", bounce: 0.25, visualDuration: 0.45, delay: Math.min(i, 16) * 0.035 } }),
};

export default function Doctors({ doctors, specs, active, setActive, canBook, onBook }) {
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  const find = name => { setActive(name); jump("chips"); };
  const list = doctors.filter(d => active === "All" || d.speciality === active);
  return (
    <section id="doctors" className="has-deco"><Deco layout={0} id="doctors" /><div className="wrap">
      <Heading title={t("Find your doctor")} lead={t("Choose a speciality to see the consultants and their OPD timings.")} />
      <SpecShowcase names={specs} doctors={doctors} index={index} setIndex={setIndex} onFind={find} onBook={onBook} canBook={canBook} />
      <div className="chips" id="chips" role="group" aria-label="Filter by speciality">
        {["All", ...specs].map(s => (
          <PressButton key={s} className="chip" type="button" aria-pressed={s === active} onClick={() => setActive(s)}>{t(s)}</PressButton>
        ))}
      </div>
      <div className="grid" id="grid" aria-live="polite">
        {list.map((d, i) => (
          <motion.article className="doc" key={active + "|" + d.name} custom={i} variants={card} initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.05 }}
            whileHover={{ y: -7, scale: 1.015, transition: { type: "spring", stiffness: 380, damping: 22 } }}>
            <span className="spec">{t(d.speciality)}</span>
            <h3>{d.name}</h3>
            {d.qualification ? <span className="deg">{d.qualification}</span> : null}
            <span className="time">{d.timing}</span>
            <a href={TEL}>{t("Call to book")}</a>
          </motion.article>
        ))}
      </div>
      <p className="note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
    </div></section>
  );
}
