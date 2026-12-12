import { motion } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Heading, PressButton, PressLink, SPRING, VIEW } from "../lib/motion.jsx";
import { TEL } from "../lib/config.js";
import { cutStyle, doctorPhoto } from "../data/doctorPhotos.js";
import { profileHref } from "../lib/route.js";
import AvailBadge from "./AvailBadge.jsx";
import Deco from "./Deco.jsx";

/** "Meet our doctors": every doctor the hospital has a photo for, as a card that opens that doctor's own page. */
export default function OurDoctors({ doctors, canBook, onBook }) {
  const { t } = useLang();
  const list = doctors.filter(d => doctorPhoto(d.name));
  if (!list.length) return null;
  return (
    <section id="our-doctors" className="alt has-deco"><Deco layout={1} id="our-doctors" /><div className="wrap">
      <Heading title={t("Meet our doctors")} lead={t("Tap a doctor to see their timing and book.")} />
      <div className="od-grid">
        {list.map((d, i) => {
          const p = doctorPhoto(d.name);
          return (
            <motion.article key={d.name} className="od-card" initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={VIEW} transition={{ ...SPRING, delay: (i % 4) * 0.06 }}>
              <a className="od-photo" href={profileHref(d.name)} aria-label={d.name}>
                <img src={p.cut} alt={d.name} loading="lazy" decoding="async" style={cutStyle(p, 1.05)} />
              </a>
              <div className="od-body">
                <span className="od-spec">{t(d.speciality)}</span>
                <h3><a href={profileHref(d.name)}>{d.name}</a></h3>
                {d.qualification ? <span className="od-deg">{d.qualification}</span> : null}
                <AvailBadge timing={d.timing} />
                <div className="od-actions">
                  <PressLink className="btn btn-primary" href={profileHref(d.name)}>{t("View profile")}</PressLink>
                  {canBook
                    ? <PressButton className="btn btn-ghost" type="button" onClick={() => onBook(d.name)}>{t("Book")}</PressButton>
                    : <PressLink className="btn btn-ghost" href={TEL}>{t("Call")}</PressLink>}
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </div></section>
  );
}
