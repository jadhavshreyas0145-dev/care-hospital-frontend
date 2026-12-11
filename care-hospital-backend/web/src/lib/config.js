import { createClient } from "@supabase/supabase-js";

/* The connection details live in public/config.js so the React pages and the plain HTML pages share one file. */
export const CFG = (typeof window !== "undefined" && window.CARE_CONFIG) || {};
export const connected = Boolean(CFG.url && CFG.key);

let client = null;
/** The public (read-limited) database client, or null when the site is not connected. */
export function sb() {
  if (!connected) return null;
  if (!client) client = createClient(CFG.url, CFG.key, { auth: { persistSession: false } });
  return client;
}

export const PHONE = "80979 96418";
export const TEL = "tel:+918097996418";
export const TEL2 = "tel:+918265897786";
export const WA = "https://wa.me/918097996418?text=Hello%2C%20I%20want%20to%20book%20an%20appointment%20at%20Care%20Multispeciality%20Hospital.";
export const MAPS = "https://www.google.com/maps/search/?api=1&query=Care+Multispeciality+Hospital+Chirag+Nagar+Ghatkopar+West+Mumbai";

export const INSTAGRAM = "https://www.instagram.com/carehospital.page/";
export const FACEBOOK = "https://www.facebook.com/profile.php?id=61597332482484&sk=about";
