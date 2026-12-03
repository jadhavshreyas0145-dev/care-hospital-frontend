/* Website chat helper. Talks to the hospital's own server function, which answers only from
   approved hospital facts. Shown only when the site is connected (config.js) and chat is on. */
(function () {
  "use strict";
  var CFG = window.CARE_CONFIG || {};
  if (!CFG.url || !CFG.key || CFG.chat === false) return;
  var L = {
    en: { open: "Ask a question", title: "Care Hospital assistant", hello: "Hello. I am an AI assistant for Care Multispeciality Hospital. I can tell you about doctors, timings, facilities and how to book. I cannot give medical advice.",
          ph: "Type your question", send: "Send", note: "AI assistant, not a doctor. Emergency: call 80979 96418 or 108.", wait: "Typing…", close: "Close chat",
          err: "Sorry, the chat is not working right now. Please call 80979 96418." },
    hi: { open: "सवाल पूछें", title: "केयर हॉस्पिटल सहायक", hello: "नमस्ते। मैं केयर मल्टीस्पेशलिटी हॉस्पिटल का AI सहायक हूँ। मैं डॉक्टर, समय, सुविधाओं और बुकिंग के बारे में बता सकता हूँ। मैं चिकित्सा सलाह नहीं दे सकता।",
          ph: "अपना सवाल लिखें", send: "भेजें", note: "AI सहायक, डॉक्टर नहीं। इमरजेंसी: 80979 96418 या 108 पर कॉल करें।", wait: "लिख रहा है…", close: "चैट बंद करें",
          err: "माफ़ कीजिए, चैट अभी काम नहीं कर रही। कृपया 80979 96418 पर कॉल करें।" },
    mr: { open: "प्रश्न विचारा", title: "केअर हॉस्पिटल सहाय्यक", hello: "नमस्कार. मी केअर मल्टीस्पेशालिटी हॉस्पिटलचा AI सहाय्यक आहे. मी डॉक्टर, वेळा, सुविधा आणि बुकिंगबद्दल सांगू शकतो. मी वैद्यकीय सल्ला देऊ शकत नाही.",
          ph: "तुमचा प्रश्न लिहा", send: "पाठवा", note: "AI सहाय्यक, डॉक्टर नाही. इमर्जन्सी: 80979 96418 किंवा 108 वर कॉल करा.", wait: "लिहित आहे…", close: "चॅट बंद करा",
          err: "माफ करा, चॅट सध्या चालू नाही. कृपया 80979 96418 वर कॉल करा." }
  };
  var lang = function () { var l = window.CARE_I18N && window.CARE_I18N.lang; return L[l] ? l : "en"; };
  var t = function (k) { return L[lang()][k]; };
  var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

  var css = el("style");
  css.textContent =
    ".ai-chat-slot .cbot{position:relative;right:auto;bottom:auto;z-index:1;width:100%;height:420px;max-height:none;background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 30px rgba(16,40,61,.08)}" +
    ".ai-chat-slot .cbot header{background:var(--navy);padding:14px 16px}.ai-chat-slot .cbot header button{display:none}" +
    ".ai-chat-slot .cbot-log{background:var(--surface-soft)}.ai-chat-slot .cbot-msg.bot{background:var(--surface);border-color:var(--line)}" +
    ".ai-chat-slot .cbot-msg.me{background:var(--teal)}.ai-chat-slot .cbot form{border-top:1px solid var(--line);background:var(--surface)}" +
    ".ai-chat-slot .cbot input{border-color:var(--line);background:var(--input);color:var(--ink)}.ai-chat-slot .cbot form button{background:var(--teal)}" +
    ".ai-chat-slot .cbot-note{background:var(--surface);color:var(--muted)}" +
    ".cbot-btn{position:fixed;right:16px;bottom:84px;z-index:40;border:0;border-radius:999px;background:#12344d;color:#fff;padding:12px 18px;font:600 15px/1 inherit;cursor:pointer;box-shadow:0 6px 20px rgba(12,38,56,.3)}" +
    ".cbot{position:fixed;right:16px;bottom:84px;z-index:41;width:min(360px,calc(100vw - 24px));height:min(520px,calc(100vh - 120px));background:#fff;border:1px solid #dbe5ea;border-radius:14px;display:flex;flex-direction:column;box-shadow:0 14px 40px rgba(12,38,56,.28);overflow:hidden}" +
    ".cbot[hidden]{display:none}.cbot header{position:static;background:#12344d;color:#fff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;border:0;font-weight:600}" +
    ".cbot header button{border:0;background:none;color:#fff;font-size:22px;line-height:1;cursor:pointer;padding:4px 8px}" +
    ".cbot-log{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#f6f9fa}" +
    ".cbot-msg{max-width:86%;padding:9px 12px;border-radius:12px;font-size:14.5px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}" +
    ".cbot-msg.bot{background:#fff;border:1px solid #dbe5ea;color:#1d2b36;align-self:flex-start}.cbot-msg.me{background:#0f8a8a;color:#fff;align-self:flex-end}" +
    ".cbot-msg.urgent{background:#fdecea;border:1px solid #e0a39c;color:#7a1c13}" +
    ".cbot form{display:flex;gap:8px;padding:10px;border-top:1px solid #dbe5ea}.cbot input{flex:1;min-width:0;border:1px solid #c5d3da;border-radius:10px;padding:10px;font:inherit;font-size:15px;background:#fff;color:#1d2b36;color-scheme:light}.cbot input::placeholder{color:#687984;opacity:1}" +
    ".cbot form button{border:0;border-radius:10px;background:#0f8a8a;color:#fff;padding:0 14px;font:600 14px inherit;cursor:pointer}.cbot form button:disabled{opacity:.6}" +
    ".cbot-note{font-size:12px;color:#5b6b78;padding:0 12px 10px;margin:0}" +
    ".cbot-btn:focus-visible,.cbot button:focus-visible,.cbot input:focus-visible{outline:2px solid #f2b441;outline-offset:2px}";
  document.head.appendChild(css);

  var slot = document.querySelector(".ai-chat-slot");
  var btn = el("button", "cbot-btn"); btn.type = "button"; btn.setAttribute("data-no-i18n", "");
  var box = el("section", "cbot"); box.setAttribute("data-no-i18n", ""); box.setAttribute("aria-label", "Chat");
  if (slot) box.hidden = false; else box.hidden = true;
  var head = el("header"), title = el("span"), x = el("button", "", "×"); x.type = "button";
  head.append(title, x);
  var log = el("div", "cbot-log"); log.setAttribute("aria-live", "polite");
  var form = el("form"), input = el("input"), send = el("button"); input.type = "text"; input.maxLength = 500; input.autocomplete = "off"; send.type = "submit";
  form.append(input, send);
  var note = el("p", "cbot-note");
  box.append(head, log, form, note);
  if (slot) slot.appendChild(box); else document.body.append(btn, box);

  var history = [], greeted = false;
  function labels() { btn.textContent = t("open"); title.textContent = t("title"); input.placeholder = t("ph"); input.setAttribute("aria-label", t("ph")); send.textContent = t("send"); note.textContent = t("note"); x.setAttribute("aria-label", t("close")); }
  function add(text, cls) { var m = el("div", "cbot-msg " + cls, text); log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
  labels();
  if (slot) { add(t("hello"), "bot"); greeted = true; }
  document.addEventListener("care:lang", labels);
  btn.addEventListener("click", function () { box.hidden = false; btn.hidden = true; if (!greeted) { add(t("hello"), "bot"); greeted = true; } input.focus(); });
  x.addEventListener("click", function () { box.hidden = true; btn.hidden = false; btn.focus(); });
  box.addEventListener("keydown", function (e) { if (e.key === "Escape") x.click(); });

  form.addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var q = input.value.trim();
    if (!q || send.disabled) return;
    input.value = ""; add(q, "me");
    send.disabled = true;
    var wait = add(t("wait"), "bot");
    try {
      var res = await fetch(CFG.url.replace(/\/$/, "") + "/functions/v1/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: "Bearer " + CFG.key },
        body: JSON.stringify({ message: q, lang: lang(), history: history.slice(-6) })
      });
      var j = await res.json().catch(function () { return null; });
      if (!j || !j.success) { wait.textContent = (j && res.status === 429 && j.message) || t("err"); }
      else {
        wait.textContent = j.data.reply;
        if (j.data.emergency) wait.classList.add("urgent");
        history.push({ role: "user", content: q }, { role: "assistant", content: j.data.reply });
      }
    } catch (e) { wait.textContent = t("err"); }
    send.disabled = false; log.scrollTop = log.scrollHeight; input.focus();
  });
})();
