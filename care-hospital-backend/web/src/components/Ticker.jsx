import { useEffect } from "react";
import { useAnimate, useInView, useReducedMotion } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";

/** Endless band of speciality names under the hero. Slows down under the pointer, rests when off screen. */
export default function Ticker({ names }) {
  const { t } = useLang();
  const reduce = useReducedMotion();
  const [scope, animate] = useAnimate();
  const seen = useInView(scope);
  useEffect(() => {
    if (reduce || names.length < 4) return undefined;
    const run = animate(".fx-tick-track", { x: ["0%", "-50%"] }, { duration: names.length * 2.6, ease: "linear", repeat: Infinity });
    scope.current.fxRun = run;
    return () => run.stop();
  }, [names.length, reduce, animate, scope]);
  useEffect(() => { const run = scope.current && scope.current.fxRun; if (run) { if (seen) run.play(); else run.pause(); } }, [seen, scope]);
  if (reduce || names.length < 4) return null;
  const speed = v => () => { const run = scope.current && scope.current.fxRun; if (run) run.speed = v; };
  return (
    <div className="fx-tick" aria-hidden="true" ref={scope} onPointerEnter={speed(0.25)} onPointerLeave={speed(1)}>
      <div className="fx-tick-track">
        {[0, 1].map(copy => names.map(n => <span key={copy + n}>{t(n)}</span>))}
      </div>
    </div>
  );
}
