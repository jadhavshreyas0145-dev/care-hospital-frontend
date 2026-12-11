import { useEffect, useRef, useState } from "react";
import { useLang } from "../lib/i18n.jsx";
import { PressLink } from "../lib/motion.jsx";

const PLACE_ID = "ChIJl6toS0_H5zsRYaGJAbgSvy8";
const MAPS = "https://www.google.com/maps/search/?api=1&query=Care%20Multispeciality%20Hospital%20Ghatkopar%20West%20Mumbai&query_place_id=" + PLACE_ID;
const WRITE = "https://search.google.com/local/writereview?placeid=" + PLACE_ID;
const ENABLED = import.meta.env.VITE_GOOGLE_REVIEWS_ENABLED === "true";
function https(value, fallback) {
  try { return new URL(value).protocol === "https:" ? value : fallback; } catch { return fallback; }
}
function Stars({ rating }) {
  const value = Math.max(0, Math.min(5, rating));
  return <span className="review-stars" aria-hidden="true"><span>★★★★★</span><span style={{ width: (value / 5 * 100) + "%" }}>★★★★★</span></span>;
}
function External({ href, children, ...props }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
}
export default function Reviews() {
  const { t, lang } = useLang();
  const [state, setState] = useState({ status: "idle", data: null });
  const pending = useRef(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function load() {
    pending.current?.abort();
    const abort = new AbortController();
    pending.current = abort;
    setState({ status: "loading", data: null });
    try {
      const res = await fetch("/api/google-reviews?lang=" + lang, { signal: abort.signal, cache: "no-store" });
      if (!res.ok) throw new Error("Unavailable");
      const data = await res.json();
      if (!data.available) throw new Error("Unavailable");
      if (!abort.signal.aborted) setState({ status: "ready", data });
    } catch {
      if (!abort.signal.aborted) setState({ status: "error", data: null });
    }
  }
  const data = state.data;
  const maps = https(data?.googleMapsLinks?.reviewsUri, MAPS);
  const write = https(data?.googleMapsLinks?.writeAReviewUri, WRITE);
  const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
  return (
    <div id="reviews" className="contact-reviews" role="region" aria-labelledby="reviews-title">
        <div className="reviews-panel">
          <div className="reviews-top">
            <div>
              <h3 id="reviews-title"><span className="reviews-g" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.61 24.46q0-2.09-.37-4.01H24v7.6h11.01a9.4 9.4 0 0 1-4.08 6.17v5h6.61c3.85-3.55 6.07-8.77 6.07-14.76Z"/><path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.61-5c-1.83 1.23-4.16 1.95-6.9 1.95-5.32 0-9.82-3.59-11.43-8.41H5.76v5.16A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.57 27.58a12 12 0 0 1 0-7.16v-5.16H5.76a20 20 0 0 0 0 17.48Z"/><path fill="#EA4335" d="M24 12.01c3 0 5.69 1.03 7.81 3.05l5.86-5.86A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.76 15.26l6.81 5.16A12.01 12.01 0 0 1 24 12.01Z"/></svg></span>{t("Google reviews")}</h3>
              {Number.isFinite(data?.rating) && <div className="reviews-summary">
                <strong>{data.rating.toFixed(1)} / 5</strong><Stars rating={data.rating} />
                {Number.isFinite(data.userRatingCount) && <span>{data.userRatingCount} {t("ratings")}</span>}
              </div>}
              {state.status === "ready" && <span className="reviews-source" translate="no">Google Maps</span>}
            </div>
            <div className="reviews-actions">
              <PressLink className="btn btn-light" href={write} target="_blank" rel="noopener noreferrer">{t("Write a review")}</PressLink>
              <PressLink className="btn review-outline" href={maps} target="_blank" rel="noopener noreferrer">{t("Read Google reviews")} <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12 12 4M5 4h7v7"/></svg></PressLink>
              {ENABLED && state.status !== "ready" && <button type="button" className="btn review-outline" onClick={load} disabled={state.status === "loading"}>{t(state.status === "loading" ? "Loading reviews…" : "Show reviews here")}</button>}
            </div>
          </div>
          {state.status === "error" && <p role="status" className="reviews-note">{t("Reviews are temporarily unavailable here. You can still read them on Google Maps.")}</p>}
          {state.status === "ready" && <>
            <p className="reviews-note">{t("Reviews selected by Google Maps, in its provided order.")}</p>
            <div className="reviews-grid">
              {reviews.map((review, i) => {
                const author = review.authorAttribution ?? {};
                const profile = https(author.uri, maps);
                return <article className="review-card" key={review.name ?? i}>
                  <External className="review-author" href={profile}>
                    {https(author.photoUri) && <img src={author.photoUri} alt="" width="42" height="42" loading="lazy" referrerPolicy="no-referrer" />}
                    <span>{author.displayName || t("Google Maps reviewer")}</span>
                  </External>
                  {Number.isFinite(review.rating) && <div className="review-score"><Stars rating={review.rating} /><span>{review.rating} / 5</span></div>}
                  <small>{review.relativePublishTimeDescription}</small>
                  {review.text?.text && <p lang={review.text.languageCode}>{review.text.text}</p>}
                  <External className="review-original" href={https(review.googleMapsUri, maps)}>{t("View on Google Maps")} ↗</External>
                </article>;
              })}
            </div>
            {!reviews.length && <p className="reviews-note">{t("See all reviews directly on our Google Maps listing.")}</p>}
            {data.attributions?.map((a, i) => <div key={i} className="reviews-note">{https(a.providerUri) ? <External href={a.providerUri}>{a.provider}</External> : a.provider}</div>)}
          </>}
        </div>
        {ENABLED && <p className="reviews-foot">{t("Please avoid including private medical details in public reviews.")}{" "}<a href="/privacy.html#google-reviews">{t("Privacy")}</a>{" · "}<a href="/review-terms.html">{t("Review terms")}</a></p>}
    </div>
  );
}
