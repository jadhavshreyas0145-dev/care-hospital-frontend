import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Heading, PressButton, PressLink, SPRING, VIEW, usePopup } from "../lib/motion.jsx";
import { DOC_ILL, SPEC_ICON, SPEC_INFO } from "../data/specialities.js";
import { TEL } from "../lib/config.js";
import { doctorPhoto, pairPhoto } from "../data/doctorPhotos.js";
import { profileHref } from "../lib/route.js";
import Deco from "./Deco.jsx";
import DoctorCarousel from "./DoctorCarousel.jsx";

const SPEC_PHOTO = "/img/doctor.jpg";   // general photo for the speciality card; set to "" to use the drawing instead
const jump = id => { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: "smooth", block: "start" }); };
const pad = n => String(n).padStart(2, "0");

/** Picture side of the speciality card: the photo tilts gently towards the pointer. */
function SpecArt({ icon, name, people = [], onPick }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(null);                        // name of the doctor under the pointer
  const seen = useRef(false);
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
  const pair = people.length > 1 ? pairPhoto(people.map(p => p.name)) : null;
  if (pair) {
    /* the hospital's own photo of these two doctors together; each half is a button for that doctor */
    return (
      <div className="spec-art has-pair" onPointerLeave={() => setHot(null)}>
        <motion.img className="spec-pair" src={pair.src} alt={pair.order.join(" and ")} decoding="async" draggable={false}
          key={"pair-" + name} initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        {pair.order.map((who, i) => {
          const p = people.find(x => x.name === who), on = hot === who, dim = hot && !on;
          return (
            <motion.button type="button" className={"spec-half " + (i ? "right" : "left")} key={who} aria-label={who + ", " + p.doctor.timing}
              animate={{ backgroundColor: dim ? "rgba(11,23,48,0.45)" : "rgba(11,23,48,0)" }} transition={{ duration: 0.25 }} whileTap={{ scale: 0.99 }}
              onPointerEnter={() => setHot(who)} onFocus={() => setHot(who)} onBlur={() => setHot(null)} onClick={() => onPick(p.doctor)}>
              <motion.span className="spec-tag" animate={{ y: on ? -8 : 0, scale: on ? 1.06 : 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
                <b>{who}</b>
                <AnimatePresence initial={false}>
                  {on ? (
                    <motion.span className="spec-more" key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
                      <span>{p.doctor.timing}</span><i>{t("View details")} {"\u2192"}</i>
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </motion.span>
            </motion.button>
          );
        })}
        {badge}
      </div>
    );
  }
  if (people.length) {
    /* this speciality's own doctors, cut out and standing on the card's background. Every doctor gets the same
       box and the same head size. Hover lifts one and shows the OPD timing; a click opens that doctor's details. */
    const shown = people.slice(0, 2);
    return (
      <div className={"spec-art has-people" + (shown.length > 1 ? " two" : "")} onPointerMove={move} onPointerLeave={() => { rest(); setHot(null); }}>
        <motion.div className="spec-people" key={"people-" + name} style={{ x: ry, y: rx }}>
          {shown.map((p, i) => {
            const on = hot === p.name, dim = hot && !on;
            return (
              <motion.figure className="spec-person" key={p.name} style={{ "--zoom": p.zoom || 1 }} role="button" tabIndex={0} aria-label={p.name + ", " + p.doctor.timing}
                initial={{ opacity: 0, y: 40 }} animate={{ opacity: dim ? 0.55 : 1, y: on ? -10 : 0, scale: on ? 1.05 : dim ? 0.97 : 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 22, delay: hot === null && !seen.current ? 0.08 + i * 0.12 : 0 }}
                whileTap={{ scale: 0.97 }} onAnimationComplete={() => { seen.current = true; }}
                onPointerEnter={() => setHot(p.name)} onFocus={() => setHot(p.name)} onBlur={() => setHot(null)}
                onClick={() => onPick(p.doctor)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p.doctor); } }}>
                <span className="spec-crop"><img src={p.cut || p.src} alt="" decoding="async" draggable={false} /></span>
                <motion.span className="spec-ring" aria-hidden="true" animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.7 }} transition={{ type: "spring", stiffness: 200, damping: 18 }} />
                <figcaption>
                  <b>{p.name}</b>
                  <AnimatePresence initial={false}>
                    {on ? (
                      <motion.span className="spec-more" key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
                        <span>{p.doctor.timing}</span>
                        <i>{t("View details")} {"→"}</i>
                      </motion.span>
                    ) : null}
                  </AnimatePresence>
                </figcaption>
              </motion.figure>
            );
          })}
        </motion.div>
        {badge}
      </div>
    );
  }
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
function SpecShowcase({ names, doctors, index, setIndex: setIndexRaw, onFind, onBook, canBook, onPerson }) {
  const { t } = useLang();
  const touchX = useRef(null);
  const [dir, setDir] = useState(1);                          // which way the card is travelling: 1 forward, -1 back
  const setIndex = next => { setDir(next >= index ? 1 : -1); setIndexRaw(next); };
  if (!names.length) return null;
  const i = ((index % names.length) + names.length) % names.length;
  const name = names[i], info = SPEC_INFO[name] || ["stetho", "", []];
  const who = doctors.filter(d => d.speciality === name).map(d => d.name).join(", ");
  const kids = { hidden: d => ({ opacity: 0, x: 44 * d }), show: { opacity: 1, x: 0, transition: { type: "spring", bounce: 0.15, visualDuration: 0.4 } } };
  return (
    <motion.div className="spec-show" id="specShow" aria-roledescription="carousel" aria-label="Specialities"
      initial={{ opacity: 0, y: 40, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={VIEW} transition={SPRING}
      onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (touchX.current === null) return; const dx = e.changedTouches[0].clientX - touchX.current; touchX.current = null;
        if (Math.abs(dx) > 50) setIndex(i + (dx < 0 ? 1 : -1));
      }}>
      <div className="spec-card">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div className="spec-body" key={name} custom={dir} initial="hidden" animate="show" exit="leave"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045 } }, leave: d => ({ opacity: 0, x: -36 * d, transition: { duration: 0.16 } }) }}>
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
                : <PressLink className="btn btn-ghost" href={TEL}>{t("Call to book")}</PressLink>}
            </motion.div>
          </motion.div>
        </AnimatePresence>
        <SpecArt icon={info[0]} name={name}
          onPick={onPerson}
          people={doctors.filter(d => d.speciality === name).map(d => { const p = doctorPhoto(d.name); return p ? { ...p, name: d.name, doctor: d } : null; }).filter(Boolean)} />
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

/** The doctor card grows into this sheet (shared-element animation). Esc, the backdrop or the close button shut it. */
function DoctorSheet({ doctor, layoutId, onClose, canBook, onBook }) {
  const { t } = useLang();
  usePopup();
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div className="sheet-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="doc sheet" layoutId={layoutId} role="dialog" aria-modal="true" aria-label={doctor.name} onClick={e => e.stopPropagation()}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}>
        <button className="sheet-x" type="button" aria-label="Close" onClick={onClose} autoFocus>×</button>
        {doctorPhoto(doctor.name) ? <motion.img layout="position" className="doc-face big" src={doctorPhoto(doctor.name).src} alt={doctor.name} style={{ objectPosition: doctorPhoto(doctor.name).focus }} /> : null}
        <motion.span layout="position" className="spec">{t(doctor.speciality)}</motion.span>
        <motion.h3 layout="position">{doctor.name}</motion.h3>
        {doctor.qualification ? <motion.span layout="position" className="deg">{doctor.qualification}</motion.span> : null}
        <motion.span layout="position" className="time">{doctor.timing}</motion.span>
        <motion.div className="sheet-more" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.18 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
          {(SPEC_INFO[doctor.speciality] || [])[1] ? <p>{t(SPEC_INFO[doctor.speciality][1])}</p> : null}
          <p className="sheet-note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
          <div className="sheet-actions">
            <PressLink className="btn btn-primary" href={profileHref(doctor.name)} onClick={onClose}>{t("View profile")}</PressLink>
            <PressLink className="btn btn-ghost" href={TEL}>{t("Call to book")}</PressLink>
            {canBook ? <PressButton className="btn btn-line" type="button" onClick={() => { onClose(); onBook(doctor.speciality); }}>{t("Book appointment")}</PressButton> : null}
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

export default function Doctors({ doctors, specs, active, setActive, canBook, onBook }) {
  /* Order of the big speciality card: Gynecology first, then every speciality that has a doctor photo,
     then the rest (the filter chips below keep their own order). */
  const hasPhoto = n => doctors.some(d => d.speciality === n && doctorPhoto(d.name));
  const showOrder = [...specs.filter(n => n === "Gynecology"), ...specs.filter(n => n !== "Gynecology" && hasPhoto(n)), ...specs.filter(n => n !== "Gynecology" && !hasPhoto(n))];
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(null);                      // doctor whose detail sheet is showing
  const [query, setQuery] = useState("");                      // live search by doctor name, speciality or degree
  const find = name => { setQuery(""); setActive(name); jump("chips"); };
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = doctors.filter(d => (active === "All" || d.speciality === active)
    && words.every(w => (d.name + " " + d.speciality + " " + (d.qualification || "") + " " + t(d.speciality)).toLowerCase().includes(w)));
  return (
    <section id="doctors" className="has-deco"><Deco layout={0} id="doctors" /><div className="wrap">
      <Heading title={t("Find your doctor")} lead={t("Choose a speciality to see the consultants and their OPD timings.")} />
      <SpecShowcase names={showOrder} doctors={doctors} index={index} setIndex={setIndex} onFind={find} onBook={onBook} canBook={canBook} onPerson={doctor => setOpen({ doctor, id: undefined })} />
      <div className="doc-search" role="search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t("Search doctor or speciality")} aria-label={t("Search doctor or speciality")} autoComplete="off" enterKeyHint="search" />
        <AnimatePresence>
          {query ? <motion.button key="x" type="button" className="doc-search-x" aria-label={t("Clear search")} onClick={() => setQuery("")}
            initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}>×</motion.button> : null}
        </AnimatePresence>
        <span className="doc-count" aria-live="polite">
          <motion.b key={list.length} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>{list.length}</motion.b> {t("doctors found")}
        </span>
      </div>
      <div className="chips" id="chips" role="group" aria-label="Filter by speciality">
        {["All", ...specs].map(s => (
          <PressButton key={s} className="chip" type="button" aria-pressed={s === active} onClick={() => setActive(s)}>
            {s === active ? <motion.span className="chip-pill" layoutId="chip-pill" transition={{ type: "spring", stiffness: 420, damping: 32 }} /> : null}
            <span className="chip-t">{t(s)}</span>
          </PressButton>
        ))}
      </div>
      {list.length ? (
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={SPRING}>
          <DoctorCarousel doctors={list} onOpen={(doctor, id) => setOpen({ doctor, id })} hold={Boolean(open)} />
        </motion.div>
      ) : null}
      <AnimatePresence>{open ? <DoctorSheet key="sheet" doctor={open.doctor} layoutId={open.id} onClose={() => setOpen(null)} canBook={canBook} onBook={onBook} /> : null}</AnimatePresence>
      <AnimatePresence>
        {list.length ? null : (
          <motion.div key="none" className="doc-none" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <b>{t("No doctor matches your search.")}</b>
            <span>{t("Call either number. Tell us the problem and we will guide you to the right doctor.")}</span>
            <div>
              <PressButton className="btn btn-line" type="button" onClick={() => { setQuery(""); setActive("All"); }}>{t("Clear search")}</PressButton>
              <PressLink className="btn btn-primary" href={TEL}>{t("Call to book")}</PressLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
    </div></section>
  );
}
