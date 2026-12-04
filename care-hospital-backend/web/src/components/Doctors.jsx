import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import gsap from "gsap";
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
function SpecShowcase({ names, doctors, index, setIndex: setIndexRaw, onFind, onBook, canBook }) {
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

const AUTOPLAY_SPEED = 36;          // slow, steady horizontal scroll speed in px/sec
const RESUME_DELAY_MS = 1800;       // brief pause after arrow click or swipe before autoplay resumes

/** The doctor card opens in this detail sheet. Esc, the backdrop or the close button shut it. */
function DoctorSheet({ doctor, onClose, canBook, onBook }) {
  const { t } = useLang();
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div className="sheet-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="doc sheet" role="dialog" aria-modal="true" aria-label={doctor.name} onClick={e => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}>
        <button className="sheet-x" type="button" aria-label="Close" onClick={onClose} autoFocus>×</button>
        <span className="spec">{t(doctor.speciality)}</span>
        <h3>{doctor.name}</h3>
        {doctor.qualification ? <span className="deg">{doctor.qualification}</span> : null}
        <span className="time">{doctor.timing}</span>
        <motion.div className="sheet-more" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.12 } }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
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

/** Seamless GSAP horizontal carousel of doctor cards with hover-pause, arrows, and swipe support. */
function DoctorsCarousel({ list, active, onSelect }) {
  const { t } = useLang();
  const reduce = Boolean(useReducedMotion());
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const [canLoop, setCanLoop] = useState(list.length > 1);
  const [isDragging, setIsDragging] = useState(false);

  const stateRef = useRef({
    x: 0,
    loopWidth: 0,
    stepWidth: 280,
    hovered: false,
    focused: false,
    dragging: false,
    manualActive: false,
    reducedMotion: reduce,
    canLoop: list.length > 1,
  });
  const setXRef = useRef(null);
  const wrapRef = useRef(null);
  const manualTweenRef = useRef(null);
  const resumeTimerRef = useRef(null);
  const dragRef = useRef({ active: false, pointerId: null, startX: 0, startY: 0, startTrackX: 0, axis: null, lastX: 0, lastTime: 0, velocity: 0 });
  const justDraggedRef = useRef(false);

  useEffect(() => {
    stateRef.current.reducedMotion = reduce;
  }, [reduce]);

  const applyX = useCallback(rawX => {
    const setX = setXRef.current;
    if (!setX) return;
    const { loopWidth, canLoop: looping } = stateRef.current;
    if (looping && loopWidth > 0 && wrapRef.current) {
      setX(wrapRef.current(rawX));
    } else {
      setX(0);
    }
  }, []);

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const scheduleResume = useCallback((delay = RESUME_DELAY_MS) => {
    clearResumeTimer();
    resumeTimerRef.current = setTimeout(() => {
      stateRef.current.manualActive = false;
      resumeTimerRef.current = null;
    }, delay);
  }, [clearResumeTimer]);

  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track || !track.children.length) return;

    const firstCard = track.children[0];
    const cardW = firstCard.getBoundingClientRect().width;
    const styles = getComputedStyle(track);
    const gap = parseFloat(styles.columnGap || styles.gap) || 18;
    const step = cardW + gap;
    const singleSetWidth = list.length * cardW + Math.max(0, list.length - 1) * gap;
    const nextCanLoop = list.length > 1 && singleSetWidth > viewport.clientWidth + 2;

    if (nextCanLoop !== canLoop) {
      setCanLoop(nextCanLoop);
      return;
    }

    stateRef.current.canLoop = nextCanLoop;
    stateRef.current.stepWidth = step || 280;

    if (nextCanLoop && track.children.length > list.length) {
      const cloneFirst = track.children[list.length];
      const exactLoopWidth = cloneFirst ? cloneFirst.offsetLeft - firstCard.offsetLeft : list.length * step;
      stateRef.current.loopWidth = exactLoopWidth;
      wrapRef.current = exactLoopWidth > 0 ? gsap.utils.wrap(-exactLoopWidth, 0) : null;
      if (wrapRef.current) {
        stateRef.current.x = wrapRef.current(stateRef.current.x);
      }
    } else {
      stateRef.current.loopWidth = 0;
      stateRef.current.x = 0;
      wrapRef.current = null;
    }
    applyX(stateRef.current.x);
  }, [applyX, canLoop, list.length]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    setXRef.current = gsap.quickSetter(track, "x", "px");
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => measure()) : null;
    if (ro && viewportRef.current) ro.observe(viewportRef.current);
    return () => {
      ro?.disconnect();
      manualTweenRef.current?.kill();
    };
  }, [measure]);

  useEffect(() => {
    manualTweenRef.current?.kill();
    clearResumeTimer();
    stateRef.current.x = 0;
    stateRef.current.manualActive = false;
    stateRef.current.hovered = false;
    applyX(0);
    const frame = requestAnimationFrame(() => measure());
    return () => cancelAnimationFrame(frame);
  }, [active, list, applyX, clearResumeTimer, measure]);

  useEffect(() => {
    const tick = (_time, deltaTime) => {
      const s = stateRef.current;
      if (!s.canLoop || s.reducedMotion || s.hovered || s.focused || s.dragging || s.manualActive || s.loopWidth <= 0) return;
      const dt = Math.min(deltaTime, 50) / 1000;
      s.x -= AUTOPLAY_SPEED * dt;
      if (wrapRef.current && s.x <= -s.loopWidth) {
        s.x = wrapRef.current(s.x);
      }
      applyX(s.x);
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      clearResumeTimer();
      manualTweenRef.current?.kill();
    };
  }, [applyX, clearResumeTimer]);

  const stepBy = useCallback(direction => {
    const s = stateRef.current;
    if (!s.canLoop || s.loopWidth <= 0) return;
    manualTweenRef.current?.kill();
    clearResumeTimer();
    s.manualActive = true;

    const step = s.stepWidth || 280;
    const rawTarget = direction > 0
      ? Math.floor(s.x / step - 0.15) * step
      : Math.ceil(s.x / step + 0.15) * step;

    if (s.reducedMotion) {
      s.x = wrapRef.current ? wrapRef.current(rawTarget) : rawTarget;
      applyX(s.x);
      scheduleResume(RESUME_DELAY_MS);
      return;
    }

    manualTweenRef.current = gsap.to(s, {
      x: rawTarget,
      duration: 0.55,
      ease: "power3.out",
      onUpdate: () => applyX(s.x),
      onComplete: () => {
        if (wrapRef.current) s.x = wrapRef.current(s.x);
        scheduleResume(RESUME_DELAY_MS);
      },
    });
  }, [applyX, clearResumeTimer, scheduleResume]);

  const onPointerDown = e => {
    if (!stateRef.current.canLoop) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    manualTweenRef.current?.kill();
    clearResumeTimer();
    const now = performance.now();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTrackX: stateRef.current.x,
      axis: null,
      lastX: e.clientX,
      lastTime: now,
      velocity: 0,
    };
  };

  const onPointerMove = e => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;

    if (!d.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        d.axis = "y";
        d.active = false;
        return;
      }
      d.axis = "x";
      stateRef.current.dragging = true;
      stateRef.current.manualActive = true;
      justDraggedRef.current = true;
      setIsDragging(true);
      try { viewportRef.current?.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    }

    if (d.axis === "x") {
      const now = performance.now();
      const dt = Math.max(1, now - d.lastTime);
      d.velocity = (e.clientX - d.lastX) / dt;
      d.lastX = e.clientX;
      d.lastTime = now;
      stateRef.current.x = d.startTrackX + dx;
      applyX(stateRef.current.x);
    }
  };

  const endDrag = e => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;

    if (d.axis !== "x") return;
    stateRef.current.dragging = false;
    setIsDragging(false);
    try {
      if (viewportRef.current?.hasPointerCapture(e.pointerId)) {
        viewportRef.current.releasePointerCapture(e.pointerId);
      }
    } catch (_) { /* ignore */ }

    const s = stateRef.current;
    const step = s.stepWidth || 280;
    const momentum = Math.max(-step * 0.9, Math.min(step * 0.9, d.velocity * 220));
    const projected = s.x + momentum;
    const targetX = Math.round(projected / step) * step;

    if (s.reducedMotion) {
      s.x = wrapRef.current ? wrapRef.current(targetX) : targetX;
      applyX(s.x);
      scheduleResume(RESUME_DELAY_MS);
    } else {
      manualTweenRef.current = gsap.to(s, {
        x: targetX,
        duration: 0.48,
        ease: "power3.out",
        onUpdate: () => applyX(s.x),
        onComplete: () => {
          if (wrapRef.current) s.x = wrapRef.current(s.x);
          scheduleResume(RESUME_DELAY_MS);
        },
      });
    }
    setTimeout(() => { justDraggedRef.current = false; }, 60);
  };

  const renderCard = (d, idx, isClone = false) => (
    <article
      className="doc doc-open"
      key={(isClone ? "clone-" : "main-") + d.name + "-" + idx}
      aria-hidden={isClone || undefined}
      role={isClone ? undefined : "button"}
      tabIndex={isClone ? -1 : 0}
      aria-haspopup={isClone ? undefined : "dialog"}
      onPointerEnter={e => { if (e.pointerType !== "touch") stateRef.current.hovered = true; }}
      onPointerLeave={e => { if (e.pointerType !== "touch") stateRef.current.hovered = false; }}
      onClick={e => {
        if (justDraggedRef.current) { e.preventDefault(); e.stopPropagation(); return; }
        if (!e.target.closest("a")) onSelect(d);
      }}
      onKeyDown={e => {
        if (!isClone && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
          e.preventDefault();
          onSelect(d);
        }
      }}
    >
      <span className="spec">{t(d.speciality)}</span>
      <h3>{d.name}</h3>
      {d.qualification ? <span className="deg">{d.qualification}</span> : null}
      <span className="time">{d.timing}</span>
      <a href={TEL} tabIndex={isClone ? -1 : undefined}>{t("Call to book")}</a>
    </article>
  );

  return (
    <div
      className={"doc-carousel" + (canLoop ? " is-looping" : " is-static") + (isDragging ? " is-dragging" : "")}
      id="grid"
      role="region"
      aria-roledescription="carousel"
      aria-label={t("Find your doctor")}
      aria-live="polite"
      onFocusCapture={e => { if (e.target.matches?.(":focus-visible")) stateRef.current.focused = true; }}
      onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) stateRef.current.focused = false; }}
    >
      <div
        className="doc-viewport"
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={e => {
          if (justDraggedRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <div className="doc-track" ref={trackRef}>
          {list.map((d, i) => renderCard(d, i, false))}
          {canLoop ? list.map((d, i) => renderCard(d, i, true)) : null}
        </div>
      </div>
      {canLoop ? (
        <>
          <button
            className="doc-nav doc-prev"
            type="button"
            aria-label="Previous doctors"
            onPointerEnter={e => { if (e.pointerType !== "touch") stateRef.current.hovered = true; }}
            onPointerLeave={e => { if (e.pointerType !== "touch") stateRef.current.hovered = false; }}
            onClick={() => stepBy(-1)}
          >
            {"←"}
          </button>
          <button
            className="doc-nav doc-next"
            type="button"
            aria-label="Next doctors"
            onPointerEnter={e => { if (e.pointerType !== "touch") stateRef.current.hovered = true; }}
            onPointerLeave={e => { if (e.pointerType !== "touch") stateRef.current.hovered = false; }}
            onClick={() => stepBy(1)}
          >
            {"→"}
          </button>
        </>
      ) : null}
    </div>
  );
}

export default function Doctors({ doctors, specs, active, setActive, canBook, onBook }) {
  const { t } = useLang();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(null);                      // doctor whose detail sheet is showing
  const find = name => { setActive(name); jump("chips"); };
  const list = doctors.filter(d => active === "All" || d.speciality === active);
  return (
    <section id="doctors" className="has-deco"><Deco layout={0} id="doctors" /><div className="wrap">
      <Heading title={t("Find your doctor")} lead={t("Choose a speciality to see the consultants and their OPD timings.")} />
      <SpecShowcase names={specs} doctors={doctors} index={index} setIndex={setIndex} onFind={find} onBook={onBook} canBook={canBook} />
      <div className="chips" id="chips" role="group" aria-label="Filter by speciality">
        {["All", ...specs].map(s => (
          <PressButton key={s} className="chip" type="button" aria-pressed={s === active} onClick={() => setActive(s)}>
            {s === active ? <motion.span className="chip-pill" layoutId="chip-pill" transition={{ type: "spring", stiffness: 420, damping: 32 }} /> : null}
            <span className="chip-t">{t(s)}</span>
          </PressButton>
        ))}
      </div>
      <DoctorsCarousel list={list} active={active} onSelect={setOpen} />
      <AnimatePresence>{open ? <DoctorSheet key="sheet" doctor={open} onClose={() => setOpen(null)} canBook={canBook} onBook={onBook} /> : null}</AnimatePresence>
      <p className="note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
    </div></section>
  );
}
