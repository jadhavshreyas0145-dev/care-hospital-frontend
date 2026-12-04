import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { gsap } from "gsap";
import { useLang } from "../lib/i18n.jsx";
import { formatNumber } from "../lib/numbers.js";
import { Heading, PressButton, PressLink, SPRING, VIEW } from "../lib/motion.jsx";
import { DOC_ILL, SPEC_ICON, SPEC_INFO } from "../data/specialities.js";
import { TEL } from "../lib/config.js";
import Deco from "./Deco.jsx";

const SPEC_PHOTO = "/img/doctor.jpg";   // general photo for the speciality card; set to "" to use the drawing instead
const jump = id => { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: "smooth", block: "start" }); };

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
function SpecShowcase({ names, doctors, index, setIndex: setIndexRaw, onFind, onBook, canBook }) {
  const { t, lang } = useLang();
  const reduce = useReducedMotion();
  const touchX = useRef(null);
  const [paused, setPaused] = useState(false);
  const [dir, setDir] = useState(1);                          // which way the card is travelling: 1 forward, -1 back
  const setIndex = next => { setDir(next >= index ? 1 : -1); setIndexRaw(next); };
  useEffect(() => {
    if (reduce || paused || !names.length) return undefined;
    let visible = !document.hidden;
    const onVisibility = () => { visible = !document.hidden; };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => {
      if (visible) {
        setDir(1);
        setIndexRaw(prev => ((prev + 1) % names.length));
      }
    }, 4500);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [names.length, paused, reduce, setIndexRaw]);
  if (!names.length) return null;
  const i = ((index % names.length) + names.length) % names.length;
  const name = names[i], info = SPEC_INFO[name] || ["stetho", "", []];
  const who = doctors.filter(d => d.speciality === name).map(d => t(d.name)).join(", ");
  const kids = { hidden: d => ({ opacity: 0, x: 44 * d }), show: { opacity: 1, x: 0, transition: { type: "spring", bounce: 0.15, visualDuration: 0.4 } } };
  return (
    <motion.div className="spec-show" id="specShow" aria-roledescription="carousel" aria-label={t("Specialities")}
      initial={{ opacity: 0, y: 40, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={VIEW} transition={SPRING}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false); }}
      onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (touchX.current === null) return; const dx = e.changedTouches[0].clientX - touchX.current; touchX.current = null;
        if (Math.abs(dx) > 50) setIndex(i + (dx < 0 ? 1 : -1));
      }}>
      <div className="spec-card">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div className="spec-body" key={name} custom={dir} initial="hidden" animate="show" exit="leave"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.045 } }, leave: d => ({ opacity: 0, x: -36 * d, transition: { duration: 0.16 } }) }}>
            <motion.span className="spec-count" variants={kids}>{formatNumber(i + 1, lang, { minimumIntegerDigits: 2 }) + " / " + formatNumber(names.length, lang, { minimumIntegerDigits: 2 })}</motion.span>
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
      <button className="spec-nav spec-prev" type="button" aria-label={t("Previous speciality")} onClick={() => setIndex(i - 1)}>{"←"}</button>
      <button className="spec-nav spec-next" type="button" aria-label={t("Next speciality")} onClick={() => setIndex(i + 1)}>{"→"}</button>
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
  gone: { opacity: 0, scale: 0.85, transition: { duration: 0.18 } },
};

/** The doctor card grows into this sheet (shared-element animation). Esc, the backdrop or the close button shut it. */
function DoctorSheet({ doctor, onClose, canBook, onBook }) {
  const { t } = useLang();
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div className="sheet-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="doc sheet" layoutId={"doc-" + doctor.name} role="dialog" aria-modal="true" aria-label={t(doctor.name)} onClick={e => e.stopPropagation()}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}>
        <button className="sheet-x" type="button" aria-label={t("Close")} onClick={onClose} autoFocus>×</button>
        <motion.span layout="position" className="spec">{t(doctor.speciality)}</motion.span>
        <motion.h3 layout="position">{t(doctor.name)}</motion.h3>
        {doctor.qualification ? <motion.span layout="position" className="deg">{t(doctor.qualification)}</motion.span> : null}
        <motion.span layout="position" className="time">{t(doctor.timing)}</motion.span>
        <motion.div className="sheet-more" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.18 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
          {(SPEC_INFO[doctor.speciality] || [])[1] ? <p>{t(SPEC_INFO[doctor.speciality][1])}</p> : null}
          <p className="sheet-note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
          <div className="sheet-actions">
            <PressLink className="btn btn-primary" href={TEL}>{t("Call to book")}</PressLink>
            {canBook ? <PressButton className="btn btn-line" type="button" onClick={() => { onClose(); onBook(doctor.speciality); }}>{t("Book appointment")}</PressButton> : null}
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

export default function Doctors({ doctors, specs, active, setActive, canBook, onBook }) {
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(null);                      // doctor whose detail sheet is showing
  const [carouselWidth, setCarouselWidth] = useState(0);
  const reduce = useReducedMotion();
  const carouselRef = useRef(null), trackRef = useRef(null), loopRef = useRef(null);
  const manualRef = useRef(null), startLoopRef = useRef(null), resumeTimerRef = useRef(null);
  const cycleWidthRef = useRef(0), hoveredRef = useRef(false), touchXRef = useRef(null);
  const find = name => { setActive(name); jump("chips"); };
  const list = useMemo(() => doctors.filter(d => active === "All" || d.speciality === active), [doctors, active]);

  useEffect(() => {
    const viewport = carouselRef.current;
    if (!viewport) return undefined;
    const update = () => {
      const width = Math.round(viewport.clientWidth);
      setCarouselWidth(current => current === width ? current : width);
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const firstGroup = track && track.firstElementChild;
    if (!track || !firstGroup || !carouselWidth || reduce || list.length < 2) {
      if (track) gsap.set(track, { x: 0 });
      return undefined;
    }

    const measuredCycle = () => {
      const margin = parseFloat(getComputedStyle(firstGroup).marginRight) || 0;
      return firstGroup.getBoundingClientRect().width + margin;
    };
    let cycleWidth = measuredCycle();
    cycleWidthRef.current = cycleWidth;

    const wrapX = value => {
      let x = parseFloat(value) || 0;
      x %= cycleWidth;
      if (x > 0) x -= cycleWidth;
      else if (x <= -cycleWidth) x += cycleWidth;
      return x + "px";
    };
    const clearResumeTimer = () => {
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    };
    const startLoop = () => {
      if (hoveredRef.current || reduce || !track.isConnected) return;
      clearResumeTimer();
      cycleWidth = measuredCycle();
      cycleWidthRef.current = cycleWidth;
      if (!cycleWidth) return;
      if (loopRef.current) loopRef.current.kill();
      if (manualRef.current) { manualRef.current.kill(); manualRef.current = null; }
      const currentX = parseFloat(gsap.getProperty(track, "x")) || 0;
      const wrappedX = parseFloat(wrapX(currentX));
      gsap.set(track, { x: wrappedX });
      loopRef.current = gsap.to(track, {
        x: wrappedX - cycleWidth,
        duration: cycleWidth / 24,
        ease: "none",
        repeat: -1,
      });
    };
    startLoopRef.current = startLoop;
    startLoop();

    const handleResize = () => {
      const width = measuredCycle();
      if (Math.abs(width - cycleWidth) < 1) return;
      cycleWidth = width;
      cycleWidthRef.current = width;
      if (loopRef.current) loopRef.current.kill();
      if (manualRef.current) { manualRef.current.kill(); manualRef.current = null; }
      gsap.set(track, { x: 0 });
      if (!hoveredRef.current) startLoop();
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(handleResize);
    if (observer) observer.observe(firstGroup);
    else window.addEventListener("resize", handleResize);

    return () => {
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", handleResize);
      clearResumeTimer();
      if (loopRef.current) loopRef.current.kill();
      if (manualRef.current) manualRef.current.kill();
      loopRef.current = null;
      manualRef.current = null;
      startLoopRef.current = null;
      cycleWidthRef.current = 0;
      gsap.set(track, { clearProps: "transform" });
    };
  }, [active, carouselWidth, doctors, list.length, reduce]);

  const pauseCarousel = () => {
    hoveredRef.current = true;
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = null;
    if (loopRef.current) loopRef.current.pause();
    if (manualRef.current) manualRef.current.pause();
  };
  const resumeCarousel = () => {
    hoveredRef.current = false;
    if (manualRef.current) manualRef.current.resume();
    else if (loopRef.current) loopRef.current.resume();
    else if (startLoopRef.current) startLoopRef.current();
  };
  const navigateCarousel = direction => {
    const track = trackRef.current, group = track && track.firstElementChild;
    if (!track || !group || list.length < 2 || !cycleWidthRef.current) return;
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = null;
    if (loopRef.current) { loopRef.current.kill(); loopRef.current = null; }
    if (manualRef.current) manualRef.current.kill();

    const firstCard = group.firstElementChild;
    const styles = getComputedStyle(group);
    const step = firstCard.getBoundingClientRect().width + (parseFloat(styles.columnGap) || 0);
    const cycle = cycleWidthRef.current;
    const currentX = parseFloat(gsap.getProperty(track, "x")) || 0;
    const destination = currentX - direction * step;
    const wrapX = value => {
      let x = parseFloat(value) || 0;
      x %= cycle;
      if (x > 0) x -= cycle;
      else if (x <= -cycle) x += cycle;
      return x + "px";
    };
    const resumeLoop = () => {
      manualRef.current = null;
      if (!hoveredRef.current && startLoopRef.current) {
        resumeTimerRef.current = window.setTimeout(() => startLoopRef.current && startLoopRef.current(), 1200);
      }
    };
    if (reduce) {
      gsap.set(track, { x: parseFloat(wrapX(destination)) });
      return;
    }
    manualRef.current = gsap.to(track, {
      x: destination,
      duration: 0.55,
      ease: "power2.out",
      modifiers: { x: wrapX },
      onComplete: resumeLoop,
    });
  };

  const renderCards = (isDuplicate, copyIndex) => {
    const cards = list.map((d, i) => (
    <motion.article
      className="doc doc-open"
      key={copyIndex + "-" + d.name}
      layout={!isDuplicate}
      layoutId={!isDuplicate ? "doc-" + d.name : undefined}
      custom={isDuplicate ? 0 : i}
      variants={card}
      initial={isDuplicate ? false : "hidden"}
      whileInView={isDuplicate ? undefined : "show"}
      exit={isDuplicate ? undefined : "gone"}
      viewport={{ once: true, amount: 0.05 }}
      whileHover={{ y: -7, scale: 1.015, transition: { type: "spring", stiffness: 380, damping: 22 } }}
      role={isDuplicate ? undefined : "button"}
      tabIndex={isDuplicate ? -1 : 0}
      aria-hidden={isDuplicate || undefined}
      aria-haspopup={isDuplicate ? undefined : "dialog"}
      onClick={e => { if (!e.target.closest("a")) setOpen(d); }}
      onKeyDown={isDuplicate ? undefined : e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); setOpen(d); } }}
      onMouseEnter={pauseCarousel}
      onMouseLeave={resumeCarousel}
      onFocusCapture={pauseCarousel}
      onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) resumeCarousel(); }}
    >
      <motion.span layout={isDuplicate ? false : "position"} className="spec">{t(d.speciality)}</motion.span>
      <motion.h3 layout={isDuplicate ? false : "position"}>{t(d.name)}</motion.h3>
      {d.qualification ? <motion.span layout={isDuplicate ? false : "position"} className="deg">{t(d.qualification)}</motion.span> : null}
      <motion.span layout={isDuplicate ? false : "position"} className="time">{t(d.timing)}</motion.span>
      <a href={TEL} tabIndex={isDuplicate ? -1 : undefined}>{t("Call to book")}</a>
    </motion.article>
    ));
    return isDuplicate ? cards : <AnimatePresence mode="popLayout" initial={false}>{cards}</AnimatePresence>;
  };
  return (
    <section id="doctors" className="has-deco"><Deco layout={0} id="doctors" /><div className="wrap">
      <Heading title={t("Find your doctor")} lead={t("Choose a speciality to see the consultants and their OPD timings.")} />
      <SpecShowcase names={specs} doctors={doctors} index={index} setIndex={setIndex} onFind={find} onBook={onBook} canBook={canBook} />
      <div className="chips" id="chips" role="group" aria-label={t("Filter by speciality")}>
        {["All", ...specs].map(s => (
          <PressButton key={s} className="chip" type="button" aria-pressed={s === active} onClick={() => setActive(s)}>
            {s === active ? <motion.span className="chip-pill" layoutId="chip-pill" transition={{ type: "spring", stiffness: 420, damping: 32 }} /> : null}
            <span className="chip-t">{t(s)}</span>
          </PressButton>
        ))}
      </div>
      <div className="doctor-carousel-controls" aria-label={t("Doctor carousel navigation")}>
        <button type="button" aria-label={t("Previous doctors")} disabled={list.length < 2} onClick={() => navigateCarousel(-1)}>←</button>
        <button type="button" aria-label={t("Next doctors")} disabled={list.length < 2} onClick={() => navigateCarousel(1)}>→</button>
      </div>
      <div className="doctor-viewport" ref={carouselRef}
        onTouchStart={e => { touchXRef.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          if (touchXRef.current === null) return;
          const dx = e.changedTouches[0].clientX - touchXRef.current;
          touchXRef.current = null;
          if (Math.abs(dx) > 45) navigateCarousel(dx < 0 ? 1 : -1);
        }}>
        <div className="grid doctor-track" id="grid" ref={trackRef} aria-live="polite">
          {Array.from({ length: list.length > 1 ? 4 : 1 }, (_, copyIndex) => (
            <div className={"doctor-track-group" + (list.length === 1 ? " single-doctor" : "")} key={"group-" + copyIndex} aria-hidden={copyIndex > 0 || undefined}
              style={{ "--carousel-width": (carouselWidth || 1) + "px" }}>
              {renderCards(copyIndex > 0, copyIndex)}
            </div>
          ))}
        </div>
      </div>
      <AnimatePresence>{open ? <DoctorSheet key="sheet" doctor={open} onClose={() => setOpen(null)} canBook={canBook} onBook={onBook} /> : null}</AnimatePresence>
      <p className="note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
    </div></section>
  );
}
