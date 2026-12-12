import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "framer-motion";
import { LangSwitch, useLang } from "../lib/i18n.jsx";
import { PressLink } from "../lib/motion.jsx";
import { PHONE, TEL, TEL2 } from "../lib/config.js";

/** Thin gradient line at the very top that fills as the visitor reads down the page. */
export function ProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  return <motion.div className="fx-bar" aria-hidden="true" style={{ scaleX }} />;
}

/** Round button that appears after scrolling; the ring fills with the page progress, a click glides back to the top. */
export function ToTop() {
  const { t } = useLang();
  const { scrollY, scrollYProgress } = useScroll();
  const [show, setShow] = useState(false);
  useMotionValueEvent(scrollY, "change", y => setShow(y > 700));
  return (
    <AnimatePresence>
      {show ? (
        <motion.button key="top" className="to-top" type="button" aria-label={t("Back to top")} title={t("Back to top")}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          initial={{ opacity: 0, scale: 0.6, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.6, y: 20 }}
          whileHover={{ y: -4 }} whileTap={{ scale: 0.9 }} transition={{ type: "spring", stiffness: 320, damping: 22 }}>
          <svg viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r="19" fill="none" stroke="var(--line)" strokeWidth="3" />
            <motion.circle cx="22" cy="22" r="19" fill="none" stroke="url(#toTopGrad)" strokeWidth="3" strokeLinecap="round" style={{ pathLength: scrollYProgress, rotate: -90, transformOrigin: "22px 22px" }} />
            <defs><linearGradient id="toTopGrad" x1="0" x2="1"><stop offset="0" stopColor="#2563eb" /><stop offset="1" stopColor="#06b6d4" /></linearGradient></defs>
            <path d="M22 28V17M17 21.5l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}

export function TopBar() {
  const { t } = useLang();
  return (
    <div className="top"><div className="wrap">
      <span className="top-sos"><i className="sos-dot" aria-hidden="true" /><b>{t("Open 24 hours")}</b>{t(" · 24×7 emergency service")}</span>
      <span className="top-phones">
        <a href={TEL}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1 1 .4 1.900.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.3 1.800.6 2.800.7a2 2 0 0 1 1.700 2z" /></svg>80979 96418</a>
        <a href={TEL2}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1 1 .4 1.900.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.3 1.800.6 2.800.7a2 2 0 0 1 1.700 2z" /></svg>82658 97786</a>
      </span>
      <LangSwitch />
    </div></div>
  );
}

/** Sticky header. "Book online" and "Patient login" appear only when the live booking system is connected. */
export default function Header({ live }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const close = e => { if (e.target.closest("a")) setOpen(false); };
  const [spot, setSpot] = useState("");                        // id of the section currently on screen
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const seen = new Map();
    const io = new IntersectionObserver(es => {
      es.forEach(e => seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
      let best = "", top = 0; seen.forEach((v, k) => { if (v > top) { top = v; best = k; } });
      setSpot(best);
    }, { rootMargin: "-35% 0px -45% 0px", threshold: [0, 0.01, 0.2, 0.5] });
    ["doctors", "book", "facilities", "why", "contact"].forEach(id => { const n = document.getElementById(id); if (n) io.observe(n); });
    return () => io.disconnect();
  }, [live]);
  const Item = ({ id, href, children }) => (
    <a href={href || "#" + id} className={spot === id ? "on" : undefined}>
      {children}
      {id && spot === id ? <motion.span className="nav-ind" layoutId="nav-ind" transition={{ type: "spring", stiffness: 380, damping: 30 }} /> : null}
    </a>
  );
  return (
    <header className={"site-header" + (open ? " open" : "")}><div className="wrap">
      <a className="brand" href="#top" aria-label="Care Multispeciality Hospital home">
        <motion.span className="logo-badge" whileHover={{ scale: 1.08, rotate: -4 }} transition={{ type: "spring", stiffness: 300, damping: 14 }}>
          <img src="img/logo-mark.png" width="34" height="34" alt="Care Multispeciality Hospital logo" />
        </motion.span>
        <span><strong><em>Care</em> Multispeciality Hospital</strong><span>{t("Ghatkopar (West), Mumbai")}</span></span>
      </a>
      <nav aria-label="Main" id="mainNav" onClick={close}>
        <Item id="doctors">{t("Doctors & timings")}</Item>
        {live ? <Item id="book">{t("Appointment")}</Item> : null}
        {live ? <Item href="/patient.html">{t("My booking")}</Item> : null}
        <Item id="facilities">{t("Facilities")}</Item>
        <Item id="why">{t("Why Care")}</Item>
        <Item id="contact">{t("Contact")}</Item>
      </nav>
      <div className="header-actions">
        <button className="menu-toggle" type="button" aria-label="Menu" aria-expanded={open} aria-controls="mainNav" onClick={() => setOpen(!open)}><i /></button>
        {live ? <PressLink className="btn btn-primary btn-cta" href="#book">{t("Book appointment")}</PressLink> : <PressLink className="btn btn-primary btn-cta" href={TEL}>{t("Call 80979 96418")}</PressLink>}
      </div>
    </div></header>
  );
}
export { PHONE };
