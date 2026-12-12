import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { Heading, PressButton, PressLink, SPRING, VIEW } from "../lib/motion.jsx";
import { TEL } from "../lib/config.js";
import { cutStyle, doctorPhoto } from "../data/doctorPhotos.js";
import { profileHref } from "../lib/route.js";
import AvailBadge from "./AvailBadge.jsx";
import Deco from "./Deco.jsx";

const rise = { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 220, damping: 24 } } };

/** One doctor card: it rises into place, the photo glides up behind it, then the card tilts towards the pointer
    and the photo drifts the other way (parallax); a light sweep crosses it on hover. */
function DoctorCard({ d, i, canBook, onBook }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const p = doctorPhoto(d.name);
  const mx = useSpring(useMotionValue(0), { stiffness: 140, damping: 16 }), my = useSpring(useMotionValue(0), { stiffness: 140, damping: 16 });
  const rotY = useTransform(mx, [-0.5, 0.5], [-6, 6]), rotX = useTransform(my, [-0.5, 0.5], [5, -5]);
  const px = useTransform(mx, [-0.5, 0.5], [12, -12]), py = useTransform(my, [-0.5, 0.5], [6, -6]);
  const move = e => { if (reduce || e.pointerType === "touch") return; const r = e.currentTarget.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5); };
  const rest = () => { mx.set(0); my.set(0); };
  return (
    <motion.article className="od-card" style={reduce ? undefined : { rotateX: rotX, rotateY: rotY, transformPerspective: 900 }}
      initial="hidden" whileInView="show" viewport={VIEW} transition={{ staggerChildren: 0.07, delayChildren: (i % 4) * 0.09 }}
      variants={{ hidden: { opacity: 0, y: 44, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 170, damping: 22, delay: (i % 4) * 0.09, staggerChildren: 0.06, delayChildren: 0.12 + (i % 4) * 0.09 } } }}
      whileHover={reduce ? undefined : { y: -8 }} onPointerMove={move} onPointerLeave={rest}>
      <a className="od-photo" href={profileHref(d.name)} aria-label={d.name}>
        <motion.div className="od-img" style={reduce ? undefined : { x: px, y: py, scale: 1.06 }}
          variants={{ hidden: { y: 56, opacity: 0 }, show: { y: 0, opacity: 1, transition: { type: "spring", stiffness: 120, damping: 20 } } }}>
          <img src={p.cut} alt={d.name} loading="lazy" decoding="async" draggable="false" style={cutStyle(p, 0.95)} />
        </motion.div>
        <span className="od-shine" aria-hidden="true" />
      </a>
      <div className="od-body">
        <motion.span className="od-spec" variants={rise}>{t(d.speciality)}</motion.span>
        <motion.h3 variants={rise}><a href={profileHref(d.name)}>{d.name}</a></motion.h3>
        {d.qualification ? <motion.span className="od-deg" variants={rise}>{d.qualification}</motion.span> : null}
        <motion.div variants={rise}><AvailBadge timing={d.timing} /></motion.div>
        <motion.div className="od-actions" variants={rise}>
          <PressLink className="btn btn-primary" href={profileHref(d.name)}>{t("View profile")}</PressLink>
          {canBook
            ? <PressButton className="btn btn-ghost" type="button" onClick={() => onBook(d.name)}>{t("Book")}</PressButton>
            : <PressLink className="btn btn-ghost" href={TEL}>{t("Call")}</PressLink>}
        </motion.div>
      </div>
    </motion.article>
  );
}

/** "Meet our doctors": every doctor the hospital has a photo for, as a card that opens that doctor's own page. */
export default function OurDoctors({ doctors, canBook, onBook }) {
  const { t } = useLang();
  const list = doctors.filter(d => doctorPhoto(d.name));
  if (!list.length) return null;
  return (
    <section id="our-doctors" className="alt has-deco"><Deco layout={1} id="our-doctors" /><div className="wrap">
      <Heading title={t("Meet our doctors")} lead={t("Tap a doctor to see their timing and book.")} />
      <div className="od-grid">{list.map((d, i) => <DoctorCard key={d.name} d={d} i={i} canBook={canBook} onBook={onBook} />)}</div>
    </div></section>
  );
}
