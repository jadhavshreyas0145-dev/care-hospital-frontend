/* Motion effects for the public pages (Motion, the plain-JS build of Framer Motion: vendor/motion.js).
   Everything here is decoration: if this file or the library does not load, or the visitor prefers
   reduced motion, the page shows exactly as before with nothing hidden. */
(function () {
  "use strict";
  var root = document.documentElement, M = window.Motion;
  var done = function () { root.classList.remove("fx-pre"); };
  if (!M || !M.animate || !M.inView || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) { done(); return; }
  var animate = M.animate, inView = M.inView, stagger = M.stagger, scroll = M.scroll, hover = M.hover, press = M.press;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SPRING = { type: "spring", bounce: 0.22, visualDuration: 0.55 };
  var fine = !window.matchMedia || window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var css = document.createElement("style");
  css.textContent =
    /* Motion drives transform on these, so CSS must not also transition it */
    "html.fx .doc,html.fx .card,html.fx .why,html.fx .btn,html.fx .gal img{transition-property:box-shadow,border-color,background-color,color,filter}" +
    ".fx-bar{position:fixed;left:0;top:0;right:0;height:3px;z-index:200;transform-origin:0 50%;transform:scaleX(0);pointer-events:none;" +
    "background:var(--grad,linear-gradient(90deg,#2563eb,#06b6d4))}" +
    ".fx-tick{overflow:hidden;background:var(--panel-grad,#0b1730);color:#fff;white-space:nowrap;padding:15px 0;" +
    "-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}" +
    ".fx-tick-track{display:inline-flex;will-change:transform}" +
    ".fx-tick span{display:inline-flex;align-items:center;font-weight:700;font-size:15px;letter-spacing:.02em;padding:0 22px}" +
    ".fx-tick span::after{content:'';width:7px;height:7px;border-radius:50%;margin-left:44px;background:linear-gradient(135deg,#60a5fa,#22d3ee)}" +
    "html.fx .spec-art{perspective:900px}html.fx .spec-photo{will-change:transform}";
  document.head.appendChild(css);
  root.classList.add("fx");

  /* ---- 1. reading progress bar ---- */
  var bar = document.createElement("div"); bar.className = "fx-bar"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  scroll(animate(bar, { scaleX: [0, 1] }, { ease: "linear" }));

  /* ---- 2. hero entrance ---- */
  var heroBits = $$(".hero .pill, .hero h1, .hero h1 + p, .hero .cta .btn, .hero .stat, .hero .ticks li, .hero .card, .hero .hero-shot");
  if (heroBits.length) {
    animate(heroBits, { opacity: [0, 1], y: [34, 0], filter: ["blur(8px)", "blur(0px)"] },
      { type: "spring", bounce: 0.2, visualDuration: 0.7, delay: stagger(0.07, { startDelay: 0.1 }) });
  }
  done();

  /* ---- 3. numbers count up ---- */
  $$(".hero .stat b").forEach(function (b) {
    var target = parseInt(b.textContent, 10);
    if (!target || String(target) !== b.textContent.trim()) return;
    var mine = b.textContent;
    new MutationObserver(function () {                 // the page may set the real count while we are still counting
      if (b.textContent !== mine) { var n = parseInt(b.textContent, 10); if (n) target = n; }
    }).observe(b, { childList: true, characterData: true, subtree: true });
    animate(0, 1, { duration: 1.5, delay: 0.5, ease: [0.16, 1, 0.3, 1],
      onUpdate: function (p) { mine = String(Math.round(target * p)); b.textContent = mine; },
      onComplete: function () { mine = String(target); b.textContent = mine; } });
  });

  /* ---- 4. speciality ticker under the hero (names come from the doctor list on the page) ---- */
  (function () {
    var hero = $("#hero"), names = [];
    try { names = Array.from(new Set(DOCTORS.map(function (d) { return d[0]; }))); } catch (e) { return; }
    if (!hero || names.length < 4) return;
    var band = document.createElement("div"); band.className = "fx-tick"; band.setAttribute("aria-hidden", "true");
    var track = document.createElement("div"); track.className = "fx-tick-track";
    for (var k = 0; k < 2; k++) names.forEach(function (n) { var s = document.createElement("span"); s.textContent = n; track.appendChild(s); });
    band.appendChild(track); hero.insertAdjacentElement("afterend", band);
    var run = animate(track, { x: ["0%", "-50%"] }, { duration: names.length * 2.6, ease: "linear", repeat: Infinity });
    band.addEventListener("pointerenter", function () { run.speed = 0.25; });
    band.addEventListener("pointerleave", function () { run.speed = 1; });
    inView(band, function () { run.play(); return function () { run.pause(); }; });
  })();

  /* ---- 5. reveal on scroll ---- */
  var reveal = function (els, from, opts) {
    els = els.filter(Boolean); if (!els.length) return;
    els.forEach(function (e) { e.style.opacity = "0"; });
    inView(els[0], function () {                       // the first item is the trigger: a tall parent may never be 15% on screen on a phone
      animate(els, Object.assign({ opacity: [0, 1] }, from), Object.assign({ delay: stagger(0.08) }, SPRING, opts || {}));
    }, { amount: 0.2 });
  };
  $$("section").forEach(function (sec) {
    reveal($$("h2, .lead", sec).filter(function (e) { return !e.closest(".book, .spec-show"); }), { y: [26, 0] });
  });
  reveal($$(".gal figure"), { y: [40, 0], scale: [0.92, 1] }, { delay: stagger(0.09) });
  reveal($$(".faclist li"), { x: [-18, 0] }, { delay: stagger(0.05) });
  reveal($$("#why .card, .three .why"), { y: [36, 0], rotateX: [12, 0] }, { delay: stagger(0.12) });
  $$(".book-split, .call-split .book").forEach(function (b) { reveal([b], { y: [36, 0], scale: [0.97, 1] }); });
  reveal($$(".call-copy > *").filter(function (e) { return e.id !== "helper"; }), { x: [-24, 0] });
  (function () {                                        // symptom helper: chips cascade in, the answer bubble pops
    var chipsBox = $("#helperChips"), out = $("#helperOut"); if (!chipsBox || !out) return;
    var shown = false, cascade = function () {
      var c = $$(".hchip", chipsBox); if (c.length) animate(c, { opacity: [0, 1], scale: [0.6, 1], y: [10, 0] }, { type: "spring", bounce: 0.4, visualDuration: 0.4, delay: stagger(0.04) });
    };
    inView(chipsBox, function () { shown = true; cascade(); }, { amount: 0.2 });
    new MutationObserver(function () { if (shown) cascade(); }).observe(chipsBox, { childList: true });
    new MutationObserver(function () {
      if (!out.firstChild) return;
      animate(out, { opacity: [0, 1], scale: [0.85, 1], y: [14, 0] }, { type: "spring", bounce: 0.45, visualDuration: 0.45 });
      animate($$(":scope > *", out), { opacity: [0, 1], x: [-10, 0] }, { duration: 0.3, delay: stagger(0.06, { startDelay: 0.1 }) });
      var f = $("#callForm input[name=interest]"); if (f) animate(f, { boxShadow: ["0 0 0 0px rgba(37,99,235,.55)", "0 0 0 8px rgba(37,99,235,0)"] }, { duration: 0.9 });
    }).observe(out, { childList: true });
  })();
  (function () {                                        // "how it works" panel: steps arrive one by one, the glow drifts
    var side = $(".book-side"); if (!side) return;
    var steps = $$(".bs-steps li", side), nums = $$(".bs-steps .n", side);
    steps.forEach(function (e) { e.style.opacity = "0"; });
    inView(side, function () {
      animate(steps, { opacity: [0, 1], x: [-22, 0] }, { type: "spring", bounce: 0.25, visualDuration: 0.5, delay: stagger(0.22, { startDelay: 0.25 }) });
      animate(nums, { scale: [0, 1] }, { type: "spring", bounce: 0.55, visualDuration: 0.5, delay: stagger(0.22, { startDelay: 0.3 }) });
    }, { amount: 0.3 });
    $$(".bs-blob", side).forEach(function (b, i) {
      animate(b, { x: [0, i ? 40 : -30, 0], y: [0, i ? -30 : 36, 0], scale: [1, 1.18, 1] }, { duration: 9 + i * 3, ease: "easeInOut", repeat: Infinity });
    });
  })();
  reveal($$(".contact .phones a, .contact .info, .contact .cta .btn, .where .wrap > *"), { y: [22, 0] }, { delay: stagger(0.06) });

  /* ---- 5b. forms: fields arrive one by one, react to focus, shake on a problem, celebrate on success ---- */
  $$("form").forEach(function (form) {
    var fields = $$("label, button[type=submit]", form).filter(function (e) { return !e.classList.contains("hp") && !e.hidden; });
    if (!fields.length) return;
    fields.forEach(function (e) { e.style.opacity = "0"; });
    inView(form, function () {
      animate(fields, { opacity: [0, 1], y: [18, 0] }, { type: "spring", bounce: 0.2, visualDuration: 0.45, delay: stagger(0.055, { startDelay: 0.2 }) });
    }, { amount: 0.15 });
    new MutationObserver(function () {                  // a field that was hidden at first (the time slot) must not stay invisible
      $$("label", form).forEach(function (l) { if (!l.hidden && l.style.opacity === "0" && fields.indexOf(l) < 0) { fields.push(l); animate(l, { opacity: [0, 1], y: [12, 0] }, SPRING); } });
    }).observe(form, { attributes: true, attributeFilter: ["hidden"], subtree: true });
    $$("label", form).forEach(function (l) { if (l.hidden && !l.classList.contains("hp")) l.style.opacity = "0"; });

    form.addEventListener("focusin", function (e) {
      var lab = e.target.closest && e.target.closest("label"); if (!lab || e.target.type === "checkbox") return;
      animate(lab, { x: 4 }, { type: "spring", stiffness: 420, damping: 24 });
      animate(e.target, { scale: [0.985, 1] }, { type: "spring", stiffness: 380, damping: 16 });
    });
    form.addEventListener("focusout", function (e) {
      var lab = e.target.closest && e.target.closest("label"); if (lab && e.target.type !== "checkbox") animate(lab, { x: 0 }, { type: "spring", stiffness: 300, damping: 22 });
    });
    form.addEventListener("change", function (e) {
      var t = e.target;
      if (t.type === "checkbox") animate(t, { scale: [0.6, 1.25, 1], rotate: [0, t.checked ? 12 : -12, 0] }, { duration: 0.45, ease: "easeOut" });
      else if (t.tagName === "SELECT" || t.type === "date") animate(t, { scale: [1.03, 1] }, { type: "spring", stiffness: 360, damping: 14 });
    });

    var res = $("[role=status]", form), btn = $("button[type=submit]", form);
    if (res) new MutationObserver(function () {
      var box = res.firstElementChild; if (!box) return;
      var ok = /\bok\b/.test(box.className), err = /\berr\b/.test(box.className);
      animate(box, { opacity: [0, 1], y: [14, 0], scale: [0.92, 1] }, { type: "spring", bounce: 0.4, visualDuration: 0.45 });
      if (err) animate(form, { x: [0, -10, 10, -7, 7, -3, 0] }, { duration: 0.5, ease: "easeInOut" });
      if (ok && btn && box.textContent.indexOf("\u2026") < 0) burst(btn);     // not for the "Sending…" line
    }).observe(res, { childList: true });
  });
  function burst(at) {                                    // a small spray of dots from the button when a request goes through
    var r = at.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var colors = ["#2563eb", "#0ea5e9", "#06b6d4", "#22c55e", "#f59e0b"];
    for (var i = 0; i < 18; i++) (function (i) {
      var d = document.createElement("span"), a = (Math.PI * 2 * i) / 18 + Math.random() * 0.4, dist = 70 + Math.random() * 90, sz = 6 + Math.random() * 6;
      d.setAttribute("aria-hidden", "true");
      d.style.cssText = "position:fixed;z-index:300;pointer-events:none;border-radius:50%;left:" + (cx - sz / 2) + "px;top:" + (cy - sz / 2) + "px;width:" + sz + "px;height:" + sz + "px;background:" + colors[i % colors.length];
      document.body.appendChild(d);
      animate(d, { x: [0, Math.cos(a) * dist], y: [0, Math.sin(a) * dist + 40], opacity: [1, 0], scale: [1, 0.3] }, { duration: 0.9 + Math.random() * 0.4, ease: [0.16, 1, 0.3, 1] })
        .then(function () { d.remove(); });
    })(i);
    animate(at, { scale: [1, 1.05, 1] }, { duration: 0.4 });
  }

  /* ---- 6. doctor cards: cascade in whenever the list is drawn or filtered ---- */
  var grid = $("#grid");
  if (grid) {
    var seen = false, fresh = true;
    var pop = function () {
      fresh = false;
      var cards = $$(".doc", grid); if (!cards.length) return;
      animate(cards, { opacity: [0, 1], y: [26, 0], scale: [0.95, 1] },
        { type: "spring", bounce: 0.25, visualDuration: 0.45, delay: stagger(0.035, { ease: "easeOut" }) });
      if (fine && hover) cards.forEach(lift);
    };
    new MutationObserver(function () { fresh = true; if (seen) pop(); else $$(".doc", grid).forEach(function (c) { c.style.opacity = "0"; }); })
      .observe(grid, { childList: true });
    $$(".doc", grid).forEach(function (c) { c.style.opacity = "0"; });
    inView(grid, function () { seen = true; if (fresh) pop(); return function () { seen = false; }; }, { amount: 0.05 });
  }

  /* ---- 7. speciality card: content slides in when the speciality changes, photo tilts with the pointer ---- */
  var show = $("#specShow");
  if (show) {
    var last = "";
    var enter = function () {
      var h = $("h3", show), name = h ? h.textContent : "";
      if (!name || name === last) return; var first = !last; last = name;
      if (first) return;                                   // the first paint is handled by the section reveal
      animate($$(".spec-body > *", show), { opacity: [0, 1], x: [28, 0] }, { type: "spring", bounce: 0.15, visualDuration: 0.4, delay: stagger(0.045) });
      var art = $(".spec-photo, .doc-team", show), badge = $(".spec-badge", show);
      if (art) animate(art, { opacity: [0, 1], scale: [1.08, 1] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
      if (badge) animate(badge, { scale: [0, 1], rotate: [-40, 0] }, { type: "spring", bounce: 0.5, visualDuration: 0.5, delay: 0.15 });
    };
    new MutationObserver(enter).observe(show, { childList: true }); enter();
    show.style.opacity = "0";
    inView(show, function () { animate(show, { opacity: [0, 1], y: [40, 0], scale: [0.97, 1] }, SPRING); }, { amount: 0.2 });
    if (fine) {
      show.addEventListener("pointermove", function (e) {
        var art = $(".spec-art", show), ph = $(".spec-photo", show); if (!art || !ph) return;
        var r = art.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        if (Math.abs(px) > 0.7 || Math.abs(py) > 0.7) return;
        animate(ph, { rotateY: px * 7, rotateX: -py * 7, scale: 1.05 }, { type: "spring", stiffness: 160, damping: 18 });
      });
      show.addEventListener("pointerleave", function () {
        var ph = $(".spec-photo", show); if (ph) animate(ph, { rotateY: 0, rotateX: 0, scale: 1 }, { type: "spring", stiffness: 120, damping: 14 });
      });
    }
  }

  /* ---- 8. springy hover and press ---- */
  function lift(card) {
    if (card.fxLift) return; card.fxLift = true;
    hover(card, function () {
      animate(card, { y: -7, scale: 1.015 }, { type: "spring", stiffness: 380, damping: 22 });
      return function () { animate(card, { y: 0, scale: 1 }, { type: "spring", stiffness: 300, damping: 20 }); };
    });
  }
  if (fine && hover) {
    $$("#why .card, .three .why").forEach(lift);
    $$(".gal figure").forEach(function (f) {
      var img = $("img", f); if (!img) return;
      hover(f, function () {
        animate(img, { scale: 1.09 }, { type: "spring", stiffness: 200, damping: 20 });
        return function () { animate(img, { scale: 1 }, { type: "spring", stiffness: 200, damping: 22 }); };
      });
    });
  }
  if (press) {
    document.addEventListener("pointerdown", function (e) {
      var b = e.target.closest && e.target.closest(".btn, .chip"); if (!b || b.fxPress) return;
      if (getComputedStyle(b).transform !== "none") return;      // placed with a CSS transform: leave it alone
      b.fxPress = true;
      press(b, function () {
        animate(b, { scale: 0.95 }, { type: "spring", stiffness: 600, damping: 26 });
        return function () { animate(b, { scale: 1 }, { type: "spring", stiffness: 420, damping: 14 }); };
      });
      animate(b, { scale: [0.95, 1] }, { type: "spring", stiffness: 420, damping: 14 });
    }, true);
  }
})();
