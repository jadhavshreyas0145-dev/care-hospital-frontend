import { motion } from "framer-motion";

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
