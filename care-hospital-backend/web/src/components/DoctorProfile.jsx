import { useEffect } from "react";
import { motion } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { PressButton, PressLink } from "../lib/motion.jsx";
import { PHONE, TEL, WA } from "../lib/config.js";
import { SPEC_INFO } from "../data/specialities.js";
import { cutStyle, doctorPhoto } from "../data/doctorPhotos.js";
import { goHome, profileHref, slugOf } from "../lib/route.js";
import AvailBadge from "./AvailBadge.jsx";

const HOSPITAL = "Care Multispeciality Hospital, Ghatkopar (West), Mumbai";

/** One doctor's own page: photo, speciality, degrees, OPD timing, booking, and the other doctors of the same speciality. */
export default function DoctorProfile({ doctor, doctors, canBook, onBook }) {
  const { t } = useLang();
  const photo = doctorPhoto(doctor.name);
  const info = SPEC_INFO[doctor.speciality] || ["stetho", "", []];
  const others = doctors.filter(d => d.speciality === doctor.speciality && d.name !== doctor.name);
  useEffect(() => {
    const old = document.title;
    document.title = `${doctor.name} – ${doctor.speciality} | ${HOSPITAL}`;
    const ld = document.createElement("script"); ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Physician", name: doctor.name, medicalSpecialty: doctor.speciality,
      worksFor: { "@type": "Hospital", name: "Care Multispeciality Hospital", telephone: "+918097996418", address: { "@type": "PostalAddress", streetAddress: "Chirag Nagar", addressLocality: "Ghatkopar West, Mumbai", postalCode: "400086", addressCountry: "IN" } } });
    document.head.appendChild(ld); window.scrollTo(0, 0);
    return () => { document.title = old; ld.remove(); };
  }, [doctor.name, doctor.speciality]);
  const msg = encodeURIComponent(`Hello, I want to book an appointment with ${doctor.name} (${doctor.speciality}) at Care Multispeciality Hospital.`);
  return (
    <section className="dp"><div className="wrap">
      <a className="dp-back" href="#doctors" onClick={e => { e.preventDefault(); goHome("doctors"); }}>{"← " + t("All doctors")}</a>
      <div className="dp-grid">
        <motion.div className="dp-info" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <span className="od-spec">{t(doctor.speciality)}</span>
          <h1>{doctor.name}</h1>
          {doctor.qualification ? <p className="dp-deg">{doctor.qualification}</p> : null}
          <div className="dp-time"><b>{t("OPD timing")}</b><span>{doctor.timing}</span><AvailBadge timing={doctor.timing} /></div>
          <p className="dp-note">{t("Please call and confirm the consultant's availability and timing before you visit.")}</p>
          <div className="dp-actions">
            {canBook ? <PressButton className="btn btn-primary" type="button" onClick={() => onBook(doctor.name)}>{t("Book appointment")}</PressButton> : null}
            <PressLink className={"btn " + (canBook ? "btn-ghost" : "btn-primary")} href={TEL}>{t("Call") + " " + PHONE}</PressLink>
            <PressLink className="btn btn-ghost" href={WA.split("?")[0] + "?text=" + msg}>WhatsApp</PressLink>
          </div>
          {info[1] ? <div className="dp-about"><h2>{t(doctor.speciality)}</h2><p>{t(info[1])}</p>
            {info[2].length ? <div className="spec-tags">{info[2].map(tag => <span key={tag}>{t(tag)}</span>)}</div> : null}</div> : null}
        </motion.div>
        <motion.div className="dp-photo" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
          {photo ? <img src={photo.cut} alt={doctor.name} style={cutStyle(photo, 1.1, 0.46, 0.17)} /> : <span className="dp-initials" aria-hidden="true">{doctor.name.replace(/^Dr\.?\s*/, "").split(/\s+/).slice(0, 2).map(w => w[0]).join("")}</span>}
        </motion.div>
      </div>
      {others.length ? (
        <div className="dp-others"><h2>{t("Other") + " " + t(doctor.speciality) + " " + t("doctors")}</h2>
          <div className="dp-list">{others.map(o => (
            <a key={o.name} className="dp-mini" href={profileHref(o.name)} onClick={() => window.scrollTo(0, 0)}>
              {doctorPhoto(o.name) ? <img src={doctorPhoto(o.name).src} alt="" style={{ objectPosition: doctorPhoto(o.name).focus }} /> : <i aria-hidden="true" />}
              <span><b>{o.name}</b><small>{o.timing}</small></span>
            </a>))}</div>
        </div>) : null}
    </div></section>
  );
}
export { slugOf };
