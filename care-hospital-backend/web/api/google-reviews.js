// The API key is used on the server only. No review data is stored or cached.
const PLACE_ID = "ChIJl6toS0_H5zsRYaGJAbgSvy8";
const FIELDS = "rating,userRatingCount,reviews,googleMapsLinks,attributions";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ available: false });
  }
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return res.status(503).json({ available: false });
  const lang = ["en", "hi", "mr"].includes(req.query?.lang) ? req.query.lang : "en";
  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places/" + PLACE_ID + "?languageCode=" + lang,
      { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS }, signal: AbortSignal.timeout(8000) }
    );
    if (!response.ok) return res.status(502).json({ available: false });
    const data = await response.json();
    return res.status(200).json({
      available: true,
      rating: data.rating ?? null,
      userRatingCount: data.userRatingCount ?? null,
      reviews: data.reviews ?? [],
      googleMapsLinks: data.googleMapsLinks ?? {},
      attributions: data.attributions ?? [],
    });
  } catch {
    return res.status(502).json({ available: false });
  }
}
