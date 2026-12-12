import { useEffect, useState } from "react";
/* The doctor pages live at  /#/doctor/<name>  so they work on any host with no server set-up. */
export const slugOf = name => String(name || "").toLowerCase().replace(/^dr\.?\s*/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export const profileHref = name => "#/doctor/" + slugOf(name);
const read = () => { const m = /^#\/doctor\/([a-z0-9-]+)/.exec(window.location.hash); return m ? m[1] : null; };
/** The slug of the doctor page being shown, or null on the home page. */
export function useDoctorSlug() {
  const [slug, setSlug] = useState(read);
  useEffect(() => { const f = () => setSlug(read()); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return slug;
}
/** Back to the home page, then scroll to a section (id without #). */
export function goHome(sectionId) {
  window.location.hash = "";
  history.replaceState(null, "", window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  if (sectionId) setTimeout(() => { const n = document.getElementById(sectionId); if (n) n.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);
  else window.scrollTo(0, 0);
}
