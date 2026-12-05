import { useEffect, useState } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { LangSwitch, useLang } from "../lib/i18n.jsx";
import { PressLink } from "../lib/motion.jsx";
import { PHONE, TEL } from "../lib/config.js";

/** Thin gradient line at the very top that fills as the visitor reads down the page. */
export function ProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  return <motion.div className="fx-bar" aria-hidden="true" style={{ scaleX }} />;
}

export function TopBar() {
  const { t } = useLang();
  return (
    <div className="top"><div className="wrap">
      <span><b>{t("Open 24 hours")}</b>{t(" · 24×7 emergency service")}</span>
      <span>{t("Chirag Nagar, Ghatkopar (West), Mumbai 400086")}</span>
      <LangSwitch />
    </div></div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.getAttribute("data-theme") === "dark");
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("care-theme", next); } catch (e) { /* private mode */ }
    setDark(!dark);
  };
  return (
    <button className="theme-toggle" type="button" aria-label={label} title={label} onClick={flip}>
      <motion.span key={dark ? "sun" : "moon"} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} style={{ display: "inline-block" }}>
        {dark ? "☀" : "☾"}
      </motion.span>
    </button>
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
          <img src="/img/logo-mark.png" width="34" height="34" alt="Care Multispeciality Hospital logo" />
        </motion.span>
        <span><strong><em>Care</em> Multispeciality Hospital</strong><span>{t("Ghatkopar (West), Mumbai")}</span></span>
      </a>
      <nav aria-label="Main" id="mainNav" onClick={close}>
        <Item id="doctors">{t("Doctors & timings")}</Item>
        {live ? <Item id="book">{t("Book online")}</Item> : null}
        {live ? <Item href="/patient.html">{t("Patient login")}</Item> : null}
        <Item id="facilities">{t("Facilities")}</Item>
        <Item id="why">{t("Why Care")}</Item>
        <Item id="contact">{t("Contact")}</Item>
      </nav>
      <div className="header-actions">
        <button className="menu-toggle" type="button" aria-label="Menu" aria-expanded={open} aria-controls="mainNav" onClick={() => setOpen(!open)}><i /></button>
        <ThemeToggle />
        <PressLink className="btn btn-primary" href={TEL}>{t("Call 80979 96418")}</PressLink>
      </div>
    </div></header>
  );
}
export { PHONE };
