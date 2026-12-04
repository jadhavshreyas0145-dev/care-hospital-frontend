import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLang } from "../lib/i18n.jsx";
import { localizeDigits } from "../lib/numbers.js";
import { CFG, connected } from "../lib/config.js";
import { CHAT_TEXT } from "../data/chatText.js";

/* Website chat helper. Talks to the hospital's own server function, which answers only from approved
   hospital facts. Shown only when the site is connected and chat is switched on in config.js. */
export default function Chat() {
  const { lang } = useLang();
  const L = CHAT_TEXT[lang] || CHAT_TEXT.en;
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]), [text, setText] = useState("");
  const history = useRef([]), logRef = useRef(null), inputRef = useRef(null), btnRef = useRef(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [log]);
  if (!connected || CFG.chat === false) return null;

  const show = () => { setOpen(true); if (!log.length) setLog([{ cls: "bot", text: L.hello }]); setTimeout(() => inputRef.current && inputRef.current.focus(), 60); };
  const hide = () => { setOpen(false); setTimeout(() => btnRef.current && btnRef.current.focus(), 60); };
  const send = async ev => {
    ev.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText(""); setBusy(true);
    setLog(l => [...l, { cls: "me", text: q }, { cls: "bot", text: L.wait, wait: true }]);
    const answer = msg => setLog(l => l.map(m => (m.wait ? msg : m)));
    try {
      const res = await fetch(CFG.url.replace(/\/$/, "") + "/functions/v1/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: "Bearer " + CFG.key },
        body: JSON.stringify({ message: q, lang, history: history.current.slice(-6) }),
      });
      const j = await res.json().catch(() => null);
      if (!j || !j.success) answer({ cls: "bot", text: (j && res.status === 429 && j.message) || L.err });
      else {
        answer({ cls: "bot" + (j.data.emergency ? " urgent" : ""), text: j.data.reply });
        history.current.push({ role: "user", content: q }, { role: "assistant", content: j.data.reply });
      }
    } catch (e) { answer({ cls: "bot", text: L.err }); }
    setBusy(false); if (inputRef.current) inputRef.current.focus();
  };

  return (
    <>
      {open ? null : <motion.button className="cbot-btn" type="button" ref={btnRef} onClick={show} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.94 }}
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", bounce: 0.4, delay: 0.2 }}>{L.open}</motion.button>}
      <AnimatePresence>
        {open ? (
          <motion.section className="cbot" aria-label={L.title} onKeyDown={e => { if (e.key === "Escape") hide(); }} style={{ transformOrigin: "100% 100%" }}
            initial={{ opacity: 0, scale: 0.8, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.85, y: 16 }} transition={{ type: "spring", bounce: 0.3, visualDuration: 0.35 }}>
            <header><span>{L.title}</span><button type="button" aria-label={L.close} onClick={hide}>×</button></header>
            <div className="cbot-log" aria-live="polite" ref={logRef}>
              {log.map((m, i) => (
                <motion.div key={i} className={"cbot-msg " + m.cls} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{m.cls === "me" ? m.text : localizeDigits(m.text, lang)}</motion.div>
              ))}
            </div>
            <form onSubmit={send}>
              <input type="text" maxLength={500} autoComplete="off" ref={inputRef} value={text} onChange={e => setText(e.target.value)} placeholder={L.ph} aria-label={L.ph} />
              <button type="submit" disabled={busy}>{L.send}</button>
            </form>
            <p className="cbot-note">{L.note}</p>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </>
  );
}
