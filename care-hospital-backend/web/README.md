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
