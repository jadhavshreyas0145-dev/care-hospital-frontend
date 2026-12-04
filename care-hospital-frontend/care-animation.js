/* CARE HOSPITAL - ANIMATION UPGRADE */

(() => {
  "use strict";

  const CDN = "https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/";

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  async function initAnimations() {
    if (window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches) return;

    try {
      if (!window.gsap) {
        await loadScript(CDN + "gsap.min.js");
      }

      if (!window.ScrollTrigger) {
        await loadScript(CDN + "ScrollTrigger.min.js");
      }

      gsap.registerPlugin(ScrollTrigger);

      const media = gsap.matchMedia();

      media.add(
        "(prefers-reduced-motion: no-preference)",
        () => {

          // Animate sections below the hero.
          const selectors = [
            "#doctors h2",
            "#doctors .lead",
            "#facilities h2",
            "#facilities .lead",
            "#why h2",
            "#why .card"
          ];

          gsap.utils.toArray(selectors.join(","))
            .forEach(element => {

              if (element.closest(".hero, #hero")) return;

              gsap.fromTo(element,
                { y: 18, opacity: 0.85 },
                {
                  y: 0,
                  opacity: 1,
                  duration: 0.8,
                  ease: "power2.out",
                  clearProps: "transform,opacity",
                  scrollTrigger: {
                    trigger: element,
                    start: "top 90%",
                    once: true
                  }
                }
              );
            });
        }
      );

      console.log("Care Hospital GSAP animations ready");

    } catch (error) {
      console.warn("Animations unavailable", error);
    }
  }

  // Optional Spline integration.
  // Requires a published medical 3D scene.
  async function initSpline() {
    const target = document.querySelector(
      "[data-care-spline]"
    );

    if (!target) return;

    const scene = target.dataset.careSpline;

    if (!scene || !scene.startsWith(
      "https://prod.spline.design/"
    )) return;

    if (window.matchMedia(
      "(max-width: 900px), (prefers-reduced-motion: reduce)"
    ).matches) return;

    const script = document.createElement("script");

    script.type = "module";
    script.src =
      "https://unpkg.com/@splinetool/viewer@2.0.75/build/spline-viewer.js";

    script.onload = () => {
      const viewer = document.createElement("spline-viewer");
      viewer.setAttribute("url", scene);
      target.appendChild(viewer);
    };

    document.head.appendChild(script);
  }

  function start() {
    initAnimations();
    initSpline();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

})();
