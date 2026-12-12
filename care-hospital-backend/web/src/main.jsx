import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "framer-motion";
/* Fonts, served from the site itself: Outfit for headings, Plus Jakarta Sans for reading text,
   Noto Sans Devanagari for Hindi and Marathi. */
import "@fontsource-variable/outfit";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/playfair-display";       // hospital name in the header
import "./styles/site.css";
import "./styles/white.css";
import { LangProvider } from "./lib/i18n.jsx";
import { sb } from "./lib/config.js";
import { DOCTORS } from "./data/doctors.js";
import Header, { ProgressBar, ToTop, TopBar } from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import Ticker from "./components/Ticker.jsx";
import Doctors from "./components/Doctors.jsx";
import Booking from "./components/Booking.jsx";
import { Contact, Facilities, Footer, Why } from "./components/Sections.jsx";
import Chat from "./components/Chat.jsx";

const FALLBACK = DOCTORS.map(([speciality, name, qualification, timing]) => ({ speciality, name, qualification, timing }));

function App() {
  /* The page starts with the built-in doctor list; when the database answers, the live list replaces it
     and online booking is switched on. If the database cannot be reached, phone booking is all that shows. */
  const [doctors, setDoctors] = useState(FALLBACK);
  const [live, setLive] = useState(false);
  const [active, setActive] = useState("All");
  const [preset, setPreset] = useState(null);
  useEffect(() => {
    const db = sb(); if (!db) return undefined;
    let on = true;
    db.from("doctors").select("id,name,speciality,timing,qualification").order("sort").then(({ data, error }) => {
      if (!on || error || !data || !data.length) return;
      setDoctors(data.map(d => ({ id: d.id, speciality: d.speciality, name: d.name, qualification: d.qualification || "", timing: d.timing })));
      setLive(true);
    });
    return () => { on = false; };
  }, []);
  const specs = useMemo(() => [...new Set(doctors.map(d => d.speciality))], [doctors]);
  useEffect(() => { if (active !== "All" && !specs.includes(active)) setActive("All"); }, [specs, active]);
  const book = name => {
    setPreset({ name, at: Date.now() });
    const n = document.getElementById("book"); if (n) n.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <>
      <ProgressBar />
      <TopBar />
      <Header live={live} />
      <main id="top">
        <Hero specCount={specs.length} docCount={doctors.length} />
        <Ticker names={specs} />
        <Doctors doctors={doctors} specs={specs} active={active} setActive={setActive} canBook={live} onBook={book} />
        <Facilities />
        {live ? <Booking doctors={doctors} preset={preset} /> : null}
        <Why />
        <Contact />
      </main>
      <Footer />
      <ToTop />
      <Chat />
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LangProvider><App /></LangProvider>
    </MotionConfig>
  </StrictMode>
);
