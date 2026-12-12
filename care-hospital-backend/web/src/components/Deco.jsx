import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/* Background decoration behind a section: soft glows, a dot grid, medical plus signs, rings and (in the
   second layout) a heartbeat line that draws itself. Purely decorative, hidden from screen readers. */
const LAYOUTS = [
  { orbs: [{ width: 420, height: 420, right: -140, top: 130, background: "#22d3ee" }, { width: 380, height: 380, left: -150, bottom: 130, background: "#6366f1" }],
    dots: { right: "4%", bottom: 46 },
    plus: [{ width: 34, height: 34, right: "9%", top: 70 }, { width: 18, height: 18, right: "15%", top: 150, m: true }, { width: 22, height: 22, left: "3%", top: "42%", m: true }],
    rings: [{ width: 120, height: 120, left: -40, top: 60, dash: true }, { width: 54, height: 54, right: "22%", bottom: 60, m: true }] },
  { orbs: [{ width: 400, height: 400, left: -150, top: 130, background: "#3b82f6" }, { width: 360, height: 360, right: -130, bottom: 130, background: "#a78bfa" }],
    dots: { left: "3%", top: 50 },
    plus: [{ width: 30, height: 30, left: "46%", top: 54, m: true }, { width: 20, height: 20, right: "5%", top: "38%" }, { width: 16, height: 16, left: "6%", bottom: 80, m: true }],
    rings: [{ width: 150, height: 150, right: -50, top: 90, dash: true }, { width: 46, height: 46, left: "12%", bottom: 52, m: true }],
    ecg: true },
];
const loop = (duration, extra) => ({ duration, ease: "easeInOut", repeat: Infinity, ...extra });
const pos = ({ m, dash, ...css }) => css;

export default function Deco({ layout = 0, id }) {
  const reduce = useReducedMotion();
  const L = LAYOUTS[layout % 2];
  const box = useRef(null);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start end", "end start"] });
  const dotsY = useTransform(scrollYProgress, [0, 1], [60, -60]);
  return (
    <div className="deco" aria-hidden="true" ref={box}>
      {L.orbs.map((o, i) => (
        <motion.span key={"o" + i} className="deco-orb" style={o}
          animate={reduce ? undefined : { x: [0, i ? 60 : -50, 0], y: [0, i ? -30 : 30, 0], scale: [1, 1.1, 1] }} transition={loop(14 + i * 5 + layout * 2)} />
      ))}
      <motion.span className="deco-dots" style={{ ...L.dots, y: reduce ? 0 : dotsY }} />
      {L.plus.map((p, i) => (
        <motion.span key={"p" + i} className={"deco-plus" + (p.m ? " hide-m" : "")} style={pos(p)}
          animate={reduce ? undefined : { y: [0, -16, 0], rotate: [0, i % 2 ? -90 : 90] }} transition={loop(7 + i * 2, { repeatType: "mirror" })}>
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" /></svg>
        </motion.span>
      ))}
      {L.rings.map((r, i) => (
        <motion.span key={"r" + i} className={"deco-ring" + (r.dash ? " dash" : "") + (r.m ? " hide-m" : "")} style={pos(r)}
          animate={reduce ? undefined : { rotate: [0, 360], scale: [1, 1.12, 1] }}
          transition={{ rotate: { duration: 40 + i * 20, ease: "linear", repeat: Infinity }, scale: loop(6 + i * 3) }} />
      ))}
      {L.ecg ? (
        <span className="deco-ecg" style={{ bottom: 6 }}>
          <svg viewBox="0 0 1200 90" preserveAspectRatio="none" fill="none">
            <defs><linearGradient id={"ecg-" + id} x1="0" x2="1">
              <stop offset="0" stopColor="#2563eb" stopOpacity="0" /><stop offset=".25" stopColor="#2563eb" />
              <stop offset=".75" stopColor="#06b6d4" /><stop offset="1" stopColor="#06b6d4" stopOpacity="0" />
            </linearGradient></defs>
            <motion.path stroke={"url(#ecg-" + id + ")"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
              d="M0 50H300l18-8 16 8h26l12-34 16 62 14-40 10 12h200l18-8 16 8h26l12-34 16 62 14-40 10 12H1200"
              initial={reduce ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 2.4, ease: [0.4, 0, 0.2, 1] }} />
          </svg>
        </span>
      ) : null}
    </div>
  );
}
