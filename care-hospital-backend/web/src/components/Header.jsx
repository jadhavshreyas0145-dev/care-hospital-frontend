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
  return (
    <header className={"site-header" + (open ? " open" : "")}><div className="wrap">
      <a className="brand" href="#top" aria-label="Care Multispeciality Hospital home">
        <img className="logo" src="/img/logo.png" width="44" height="55" alt="Care Multispeciality Hospital logo" />
        <span><strong>CARE MULTISPECIALITY HOSPITAL</strong><span>{t("Ghatkopar (West), Mumbai")}</span></span>
      </a>
      <nav aria-label="Main" id="mainNav" onClick={close}>
        <a href="#doctors">{t("Doctors & timings")}</a>
        {live ? <a href="#book">{t("Book online")}</a> : null}
        {live ? <a href="/patient.html">{t("Patient login")}</a> : null}
        <a href="#facilities">{t("Facilities")}</a>
        <a href="#why">{t("Why Care")}</a>
        <a href="#contact">{t("Contact")}</a>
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
