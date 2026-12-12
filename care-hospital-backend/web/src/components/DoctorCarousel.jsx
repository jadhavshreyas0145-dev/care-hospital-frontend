import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { useLang } from "../lib/i18n.jsx";
import { TEL } from "../lib/config.js";
import { doctorPhoto } from "../data/doctorPhotos.js";

/* Doctor cards as a slow, endless carousel.
   GSAP moves one element only (the track); Framer Motion keeps the card hover and the card-to-sheet animation,
   which live on the cards themselves, so the two libraries never touch the same element.
   The loop is seamless because the cards are rendered twice and the track position wraps by exactly one set. */
const GAP = 18;            // px between cards (same as the old grid)
const SPEED = 38;          // px per second: slow and steady
const RESUME_AFTER = 2600; // ms of quiet after arrows / swipe / keyboard before autoplay returns

/* how many cards fit: about 4 on desktop, 3 or 2 on tablets, 1 plus a peek of the next on phones */
const perView = w => (w >= 1040 ? 4 : w >= 800 ? 3 : w >= 560 ? 2 : 1.18);

export default function DoctorCarousel({ doctors, onOpen, hold }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const view = useRef(null), track = useRef(null);
  const S = useRef({ pos: 0, step: 0, setW: 0, loop: false, why: new Set(), tween: null, timer: 0, drag: null, moved: false }).current;
  const [cardW, setCardW] = useState(0);
  const [loop, setLoop] = useState(false);
  const n = doctors.length;

  /* ---- layout: card width from the space available ---- */
  useLayoutEffect(() => {
    const el = view.current; if (!el) return undefined;
    const measure = () => {
      const w = el.clientWidth, pv = perView(w), cw = Math.floor((w - GAP * Math.floor(pv)) / pv);
      S.step = cw + GAP; S.setW = n * S.step; S.loop = n * S.step - GAP > w + 1;
      setCardW(cw); setLoop(S.loop);
      if (!S.loop) S.pos = 0;
      place();
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    return () => ro.disconnect();
  }, [n]);

  /* ---- position: wrap by one full set so the loop never shows a seam ---- */
  const place = () => {
    if (!track.current) return;
    if (S.loop && S.setW) S.pos = gsap.utils.wrap(-S.setW, 0, S.pos);
    gsap.set(track.current, { x: S.pos });
  };
  const still = (why, on) => { if (on) S.why.add(why); else S.why.delete(why); };
  const rest = () => {                                         // autoplay comes back a little after the last manual action
    still("manual", true); clearTimeout(S.timer);
    S.timer = setTimeout(() => still("manual", false), RESUME_AFTER);
  };
  const glide = (target, time = 0.7) => {                      // manual move, snapped to a card edge
    if (S.tween) S.tween.kill();
    const snapped = Math.round(target / S.step) * S.step;
    const limit = S.loop ? snapped : Math.max(Math.min(0, view.current.clientWidth - (S.setW - GAP)), Math.min(0, snapped));
    const state = { v: S.pos };
    S.tween = gsap.to(state, { v: limit, duration: reduce ? 0 : time, ease: "power3.out", onUpdate: () => { S.pos = state.v; place(); } });
    rest();
  };
  const go = dir => glide(Math.round(S.pos / S.step) * S.step - dir * S.step);

  /* ---- autoplay on GSAP's ticker ---- */
  useEffect(() => {
    still("reduced", Boolean(reduce));
    const tick = (time, delta) => {
      if (!S.loop || S.why.size || document.hidden) return;
      S.pos -= (SPEED * Math.min(delta, 64)) / 1000; place();
    };
    gsap.ticker.add(tick);
    const io = "IntersectionObserver" in window ? new IntersectionObserver(es => still("offscreen", !es[0].isIntersecting), { threshold: 0.05 }) : null;
    if (io) io.observe(view.current);
    return () => { gsap.ticker.remove(tick); if (io) io.disconnect(); clearTimeout(S.timer); if (S.tween) S.tween.kill(); };
  }, [reduce]);
  useEffect(() => { still("hold", Boolean(hold)); }, [hold]);   // e.g. while a doctor's detail sheet is open
  useEffect(() => { S.pos = 0; if (S.tween) S.tween.kill(); place(); }, [doctors]);   // new filter or search: start from the first card

  /* ---- swipe / drag (mouse, touch, pen) ---- */
  const down = e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (S.tween) S.tween.kill();
    S.drag = { x: e.clientX, pos: S.pos, t: performance.now(), lastX: e.clientX, v: 0, id: e.pointerId }; S.moved = false;
  };
  const move = e => {
    const d = S.drag; if (!d) return;
    const dx = e.clientX - d.x;
    if (!S.moved && Math.abs(dx) < 7) return;
    if (!S.moved) { S.moved = true; still("drag", true); view.current.setPointerCapture?.(d.id); view.current.classList.add("dragging"); }
    const now = performance.now(); d.v = (e.clientX - d.lastX) / Math.max(1, now - d.t); d.lastX = e.clientX; d.t = now;
    S.pos = d.pos + dx;
    if (!S.loop) { const min = Math.min(0, view.current.clientWidth - (S.setW - GAP)); if (S.pos > 0) S.pos *= 0.35; else if (S.pos < min) S.pos = min + (S.pos - min) * 0.35; gsap.set(track.current, { x: S.pos }); }
    else place();
  };
  const up = () => {
    const d = S.drag; if (!d) return; S.drag = null;
    view.current.classList.remove("dragging");
    if (!S.moved) return;
    still("drag", false);
    glide(S.pos + gsap.utils.clamp(-S.step, S.step, d.v * 260), 0.6);                              // carry a little of the swipe speed, then settle on a card
    setTimeout(() => { S.moved = false; }, 0);
  };
  const stopClickAfterDrag = e => { if (S.moved) { e.preventDefault(); e.stopPropagation(); } };

  const key = e => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  };
  const focusIn = e => {                                        // keyboard users: stop, and bring the focused card fully into view
    still("focus", true);
    const cardEl = e.target.closest(".doc"); if (!cardEl || !view.current) return;
    const v = view.current.getBoundingClientRect(), c = cardEl.getBoundingClientRect();
    if (c.left < v.left || c.right > v.right) glide(S.pos - (c.left - v.left), 0.5);
  };

  const sets = loop ? [0, 1] : [0];
  return (
    <div className="doc-carousel" role="group" aria-roledescription="carousel" aria-label={t("Doctors & timings")}>
      {loop ? (
        <div className="doc-nav">
          <button type="button" className="doc-arrow" aria-label="Previous doctors" onClick={() => go(-1)}>{"←"}</button>
          <button type="button" className="doc-arrow" aria-label="Next doctors" onClick={() => go(1)}>{"→"}</button>
        </div>
      ) : null}
      <div className={"doc-view" + (loop ? " looping" : "")} id="grid" ref={view}
        onPointerEnter={e => { if (e.pointerType === "mouse") still("hover", true); }} onPointerLeave={() => { still("hover", false); up(); }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={stopClickAfterDrag}
        onKeyDown={key} onFocus={focusIn} onBlur={() => still("focus", false)}
        onScroll={e => { e.currentTarget.scrollLeft = 0; }}>{/* the browser must never scroll this box itself; GSAP owns the movement */}
        <div className="doc-track" ref={track} style={{ gap: GAP }}>
          {sets.map(copy => doctors.map(d => {
            const id = "doc-" + copy + "-" + d.name, clone = copy > 0, face = doctorPhoto(d.name);
            return (
              <motion.article className="doc doc-open" key={id} layoutId={id} style={{ width: cardW || undefined }}
                whileHover={{ y: -7, scale: 1.015, transition: { type: "spring", stiffness: 380, damping: 22 } }}
                role="button" tabIndex={clone ? -1 : 0} aria-hidden={clone || undefined} aria-haspopup="dialog" draggable={false}
                onClick={e => { if (!e.target.closest("a")) onOpen(d, id); }}
                onKeyDown={e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onOpen(d, id); } }}>
                {face ? <img className="doc-face" src={face.src} alt={clone ? "" : d.name} loading="lazy" draggable={false} style={{ objectPosition: face.focus }} /> : null}
                <span className="spec">{t(d.speciality)}</span>
                <h3>{d.name}</h3>
                {d.qualification ? <span className="deg">{d.qualification}</span> : null}
                <span className="time">{d.timing}</span>
                <a href={TEL} tabIndex={clone ? -1 : undefined} draggable={false}>{t("Call to book")}</a>
              </motion.article>
            );
          }))}
        </div>
      </div>
    </div>
  );
}
