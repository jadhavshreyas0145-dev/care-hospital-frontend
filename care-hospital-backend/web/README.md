# Care Multispeciality Hospital: website (React)

The public website, rebuilt in React with Framer Motion. It looks and behaves like the earlier HTML site.

## What is React and what is not (yet)

| Page | Status |
| --- | --- |
| Home page (`/`) | React |
| Ads / reels landing page (`/appointment.html`) | React |
| Patient page (`/patient.html`) | still plain HTML, served unchanged from `public/` |
| Staff sign-in, admin and staff dashboards (`/app.html`, `/admin.html`, `/staff.html`) | still plain HTML, served unchanged from `public/` |
| Privacy page | plain HTML |

## Run it on your computer

```
npm install
npm run dev
```

Then open http://localhost:3000

## Put it online (Vercel)

In the Vercel project: Settings -> Build and Deployment -> Root Directory = `care-hospital-backend/web`, save, then push.
`vercel.json` already tells Vercel how to build it. To go back to the HTML site, set Root Directory to `care-hospital-backend/site`.

## Where things are

- `public/config.js`: database address and public key (shared by the React pages and the HTML pages). Never put a secret key here.
- `src/main.jsx`: the home page. `src/landing.jsx`: the ads landing page.
- `src/components/`: one file per part of the page (header, hero, doctors, booking, chat ...).
- `src/data/`: doctor list used before the live list loads, speciality notes, Hindi/Marathi dictionary.
- `src/styles/`: the styles, moved unchanged from the HTML site.

## Google Maps reviews
The review section links to the hospital's Google Maps listing using its place ID. The links work without a key or any Places API billing.

Optional in-page public review display: enable Places API (New) in a billing-enabled Google Cloud project, restrict the key to that API, configure quotas and budget alerts, and set these Vercel Production (and optionally Preview) environment variables:
- `GOOGLE_PLACES_API_KEY`: server-only API key (never prefix this with VITE_).
- `VITE_GOOGLE_REVIEWS_ENABLED=true`: enables the visitor-initiated Show reviews here button.

Redeploy after changing these variables. Each button press can incur a Place Details Enterprise + Atmosphere request; no requests are made on initial page load. The service returns up to five reviews in Google's order and does not persist them. Keep the Google Maps source links, author attribution, privacy policy and review terms visible. Do not enable the API until billing, quotas and attribution requirements are approved. If the API is unavailable, direct links still work.
