import { useEffect, useRef } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

/* Shared Framer Motion settings, so every section moves with the same feel. */
export const SPRING = { type: "spring", bounce: 0.22, visualDuration: 0.55 };
export const VIEW = { once: true, amount: 0.2 };

/** A parent that reveals its children one after another when it scrolls into view. */
export const stagger = (gap = 0.08, delay = 0) => ({
  hidden: {},
  show: { transition: { staggerChildren: gap, delayChildren: delay } },
});
/** A child of `stagger`: fades in while moving from an offset to its place. */
export const rise = (from = { y: 26 }) => ({
  hidden: { opacity: 0, ...from },
  show: { opacity: 1, x: 0, y: 0, scale: 1, rotateX: 0, filter: "blur(0px)", transition: SPRING },
});

/** Section heading and intro line, revealed one after the other. */
export function Heading({ title, lead }) {
  const from = { opacity: 0, y: 26 }, to = { opacity: 1, y: 0 };
  return (
    <>
      <motion.h2 initial={from} whileInView={to} viewport={VIEW} transition={SPRING}>{title}</motion.h2>
      {lead ? <motion.p className="lead" initial={from} whileInView={to} viewport={VIEW} transition={{ ...SPRING, delay: 0.08 }}>{lead}</motion.p> : null}
    </>
  );
}

/** Link or button with the springy press used across the site. */
const TAP = { whileTap: { scale: 0.95 }, transition: { type: "spring", stiffness: 500, damping: 22 } };
export const PressLink = props => <motion.a {...TAP} {...props} />;
export const PressButton = props => <motion.button {...TAP} {...props} />;

const finePointer = () => typeof window !== "undefined" && (!window.matchMedia || window.matchMedia("(hover: hover) and (pointer: fine)").matches);

/** Wraps a button so it leans towards the pointer and springs back (desktop pointers only). */
export function Magnetic({ children, strength = 0.28 }) {
  const reduce = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.6 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.6 });
  if (reduce || !finePointer()) return children;
  const move = e => {
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength); y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  return <motion.span style={{ x, y, display: "inline-flex" }} onPointerMove={move} onPointerLeave={() => { x.set(0); y.set(0); }}>{children}</motion.span>;
}

/** Card that tilts in 3D towards the pointer, with a soft light that follows it. */
export function Tilt({ children, className, max = 9, ...rest }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const rx = useSpring(useMotionValue(0), { stiffness: 200, damping: 18 }), ry = useSpring(useMotionValue(0), { stiffness: 200, damping: 18 });
  const gx = useMotionValue(50), gy = useMotionValue(50), glow = useSpring(useMotionValue(0), { stiffness: 200, damping: 24 });
  const light = useMotionTemplate`radial-gradient(260px circle at ${gx}% ${gy}%, rgba(96,165,250,.28), transparent 70%)`;
  const on = !reduce && finePointer();
  const move = e => {
    const r = ref.current.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * max * 2); rx.set(-(py - 0.5) * max * 2); gx.set(px * 100); gy.set(py * 100); glow.set(1);
  };
  const rest0 = () => { rx.set(0); ry.set(0); glow.set(0); };
  return (
    <motion.div ref={ref} className={className} {...rest} style={{ ...(rest.style || {}), rotateX: rx, rotateY: ry, transformStyle: "preserve-3d", position: "relative" }}
      onPointerMove={on ? move : undefined} onPointerLeave={on ? rest0 : undefined}>
      {on ? <motion.span aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: "inherit", pointerEvents: "none", background: light, opacity: glow }} /> : null}
      {children}
    </motion.div>
  );
}

/** Headline that arrives one word at a time. Screen readers get the whole sentence once. */
export function Words({ text, as = "h1", gap = 0.045, delay = 0, ...rest }) {
  const Tag = motion[as];
  const word = { hidden: { opacity: 0, y: "0.7em", rotateX: -70, filter: "blur(6px)" }, show: { opacity: 1, y: 0, rotateX: 0, filter: "blur(0px)", transition: { type: "spring", bounce: 0.25, visualDuration: 0.6 } } };
  return (
    <Tag aria-label={text} {...rest} variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }} style={{ perspective: 600 }}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden="true" style={{ display: "inline-block", whiteSpace: "pre" }}>
          <motion.span variants={word} style={{ display: "inline-block", transformOrigin: "50% 100%" }}>{w}</motion.span>{" "}
        </span>
      ))}
    </Tag>
  );
}

/** While a pop-up is open: stop the page behind it from scrolling, and hand focus back to where it was on close. */
export function usePopup() {
  useEffect(() => {
    const opener = document.activeElement, was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = was; if (opener && opener.focus) opener.focus({ preventScroll: true }); };
  }, []);
}
