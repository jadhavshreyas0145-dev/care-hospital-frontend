import { useEffect, useRef, useState } from "react";
import { animate, motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Magnetic, PressLink, Words, stagger } from "../lib/motion.jsx";
import { TEL, WA } from "../lib/config.js";

/* Wide screens that are not saving data get the video layout; phones keep the light photo layout. */
function wantsVideo() {
  const c = navigator.connection || {};
  return Boolean(window.matchMedia && window.matchMedia("(min-width: 900px)").matches && !c.saveData && !/(^|-)2g$/.test(c.effectiveType || ""));
}

const item = { hidden: { opacity: 0, y: 34, filter: "blur(8px)" }, show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { type: "spring", bounce: 0.2, visualDuration: 0.7 } } };

/** A number that counts up from zero the first time it is shown, and follows later changes. */
function CountUp({ value }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reduce) { setShown(value); return undefined; }
    const run = animate(from.current, value, { duration: 1.5, delay: from.current ? 0 : 0.5, ease: [0.16, 1, 0.3, 1], onUpdate: v => setShown(Math.round(v)) });
    from.current = value;
    return () => run.stop();
  }, [value, reduce]);
  return <>{shown}</>;
}

export default function Hero({ specCount, docCount }) {
  const { t, lang } = useLang();
  const reduce = useReducedMotion();
  const [vmode] = useState(wantsVideo);
  const [playing, setPlaying] = useState(false);
  const heroRef = useRef(null), videoRef = useRef(null), cardRef = useRef(null);
  /* the video card tilts a little towards the mouse */
  const onTilt = e => {
    if (reduce || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    cardRef.current.style.setProperty("--ry", (x * 9).toFixed(2) + "deg");
    cardRef.current.style.setProperty("--rx", (-y * 7).toFixed(2) + "deg");
  };
  const onLeave = () => { if (cardRef.current) { cardRef.current.style.setProperty("--ry", "0deg"); cardRef.current.style.setProperty("--rx", "0deg"); } };
  /* as the hero scrolls away, its text drifts down, shrinks a little and fades */
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const calm = useSpring(scrollYProgress, { stiffness: 90, damping: 26, mass: 0.6 });   // smoothed, so mouse-wheel steps do not make the hero jerk
  const drift = useTransform(calm, [0, 1], [0, 70]), fade = useTransform(calm, [0, 0.75], [1, 0.1]);

  /* Background video: silent, looped, paused when off screen; if anything fails the poster photo simply stays. */
  useEffect(() => {
    const hero = heroRef.current, v = videoRef.current;
    if (!vmode || reduce || !v || !v.canPlayType) return undefined;
    v.muted = true; v.defaultMuted = true; v.volume = 0;
    const add = (src, type) => { const s = document.createElement("source"); s.src = src; s.type = type; v.appendChild(s); return s; };
    add("video/hero.webm", "video/webm");
    const last = add("video/hero.mp4", "video/mp4");
    const giveUp = () => { setPlaying(false); v.pause(); v.replaceChildren(); };
    const onPlaying = () => setPlaying(true);
    last.addEventListener("error", giveUp); v.addEventListener("error", giveUp); v.addEventListener("playing", onPlaying, { once: true });
    const start = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    v.preload = "auto"; v.load(); start();
    let inView = true;
    const io = "IntersectionObserver" in window
      ? new IntersectionObserver(es => { inView = es[0].isIntersecting; if (inView && !document.hidden) start(); else v.pause(); }, { threshold: 0.05 }) : null;
    if (io) io.observe(hero);
    const onVis = () => { if (document.hidden) v.pause(); else if (inView) start(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      v.removeEventListener("error", giveUp); v.removeEventListener("playing", onPlaying); v.pause(); v.replaceChildren();
    };
  }, [vmode, reduce]);

  return (
    <div className={"hero" + (vmode ? " vmode" : "") + (playing ? " vplay" : "")} id="hero" ref={heroRef}>
      <div className="wrap hero-grid">
        <motion.div variants={stagger(0.07, 0.1)} initial="hidden" animate="show" style={reduce ? undefined : { y: drift, opacity: fade }}>
          <motion.span className="pill" variants={item}><span className="dot" aria-hidden="true" />{t("Open 24 hours · emergency service")}</motion.span>
          <Words key={lang} text={t("Specialist doctors for your whole family, close to home in Ghatkopar.")} />
          <motion.p variants={item}>{t("From a child's fever to heart, kidney and bone care, see the right specialist under one roof. Call us and we will book your consultation.")}</motion.p>
          <div className="cta">
            <Magnetic><PressLink className="btn btn-light" href={TEL} variants={item}>{t("Call to book: 80979 96418")}</PressLink></Magnetic>
            <Magnetic><PressLink className="btn btn-wa" href={WA} target="_blank" rel="noopener" variants={item}>{t("WhatsApp us")}</PressLink></Magnetic>
            <Magnetic><PressLink className="btn btn-ghost" href="#doctors" variants={item}>{t("See doctors & OPD timings")}</PressLink></Magnetic>
          </div>
          <div className="stats">
            <motion.div className="stat" variants={item}><b><CountUp value={specCount} /></b><span>{t("Specialities")}</span></motion.div>
            <motion.div className="stat" variants={item}><b><CountUp value={docCount} /></b><span>{t("Consultants")}</span></motion.div>
            <motion.div className="stat" variants={item}><b>{t("24 hrs")}</b><span>{t("Open every day")}</span></motion.div>
            <motion.div className="stat" variants={item}><b>{t("Mon–Sat")}</b><span>{t("Daily OPD")}</span></motion.div>
          </div>
        </motion.div>
        {vmode && (
          <motion.div className="hero-card" ref={cardRef} onMouseMove={onTilt} onMouseLeave={onLeave}
            initial={reduce ? false : { opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", bounce: 0.15, visualDuration: 0.9, delay: 0.25 }}>
            <div className="hero-media" aria-hidden="true">
              <video ref={videoRef} muted loop playsInline preload="none" tabIndex={-1} disablePictureInPicture disableRemotePlayback />
            </div>
            <a className="chip-float c1" href={TEL}><i className="sos-dot" aria-hidden="true" /><span><b>{t("Open 24 hours")}</b><small>80979 96418</small></span></a>
            <a className="chip-float c2" href="#doctors"><span><b>{t("Mon–Sat")}</b><small>{t("Daily OPD")}</small></span></a>
          </motion.div>
        )}
        <img className="hero-pic" src="img/building.jpg" width="1184" height="794" alt="Care Multispeciality Hospital building in Chirag Nagar, Ghatkopar West, with the 24x7 emergency service sign" />
      </div>
    </div>
  );
}
