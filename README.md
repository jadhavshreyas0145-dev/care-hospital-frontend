# Care Multispeciality Hospital

A multilingual hospital website and operations portal for Care Multispeciality Hospital, Ghatkopar West, Mumbai.

The project combines a static, responsive frontend with Supabase Postgres, authentication, storage, row-level security, and Deno Edge Functions. It supports patient appointments, staff workflows, billing, online payments, notifications, and an approved-facts-only AI chatbot.

## Project Preview

![Hospital website preview](care-hospital-backend/demo/website-preview.jpg)

## Features

### Public website

- Doctor and speciality directory
- Online appointment booking
- English, Hindi, and Marathi language support
- Light and dark themes
- Emergency guidance and multilingual chatbot
- Hospital information, facilities, enquiry form, and privacy policy

### Patient portal

- Supabase email authentication
- Patient profile management
- Appointment viewing, cancellation, and rescheduling requests
- Appointment lookup and online payment receipts
- Razorpay Checkout integration
- Notifications and payment status

### Staff portal

- Role-based access for reception, doctor, billing, marketing, and admin
- Appointment check-in and consultation workflows
- Patient admissions and bed management
- Billing, payments, refunds, expenses, and cash shifts
- Doctor schedules and leave management
- Staff attendance, tasks, activity logs, and reports
- Marketing spend and enquiry management
- Enquiry and patient data access controlled by database policies

### Backend and integrations

- Supabase Postgres database and RPC functions
- Row-level security and server-side booking rules
- Razorpay order, verification, webhook, and refund functions
- OpenAI or OpenAI-compatible chat APIs
- WhatsApp, email, and generic notification providers
- Public, private, and staff-only file-storage policies

## Repository Structure

```text
.
├── care-hospital-frontend/       Static public and patient-facing frontend
│   ├── index.html
│   ├── patient.html
│   ├── app.html
│   ├── privacy.html
│   ├── config.js
│   ├── i18n.js
│   ├── chat.js
│   └── img/
├── care-hospital-backend/
│   ├── site/                     Static staff portal and deployed website copy
│   ├── supabase/
│   │   ├── schema.sql
│   │   ├── migrations/
│   │   └── functions/
│   ├── docs/openapi.yaml
│   ├── test/
│   ├── BACKEND.md
│   ├── DEPLOYMENT.md
│   └── STAFF-GUIDE.md
└── README.md
```

The frontend is intentionally framework-free: HTML, CSS, JavaScript, Supabase JS, and static assets.
No Node build step is required to preview or deploy it.

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript |
| Database | Supabase Postgres |
| Authentication | Supabase Auth |
| Storage | Supabase Storage |
| Server functions | Deno / Supabase Edge Functions |
| Validation | Zod |
| Payments | Razorpay |
| AI chat | OpenAI Responses API or compatible chat-completions API |
| Notifications | Meta WhatsApp, Resend, or generic webhook |
| Tests | Node.js, PGlite, JSDOM |

## Prerequisites

- A modern web browser
- A Supabase account and project
- Node.js 18 or newer for the automated tests
- Supabase CLI for deploying migrations and Edge Functions
- Optional: Deno for local Edge Function development
- Optional: Razorpay, OpenAI/Gemini, WhatsApp, Resend, or SMTP accounts

## Configuration

Create or update the frontend configuration file:

```js
// care-hospital-frontend/config.js
window.CARE_CONFIG = {
  url: "https://YOUR-PROJECT-REF.supabase.co",
  key: "YOUR-SUPABASE-PUBLISHABLE-KEY",
  chat: true,
  pay: true
};
```

Do not place a Supabase `service_role` key, Razorpay secret, OpenAI key, or other server secret in
`config.js` or any HTML file. Use the Supabase Edge Function secrets shown in
[`care-hospital-backend/supabase/functions/.env.example`](care-hospital-backend/supabase/functions/.env.example).

The same configuration variables must be updated in the deployed copy under
`care-hospital-backend/site/config.js`.

## Local Preview

Because the frontend is static, serve it with any local HTTP server.

```powershell
cd care-hospital-frontend
python -m http.server 8080
```

Open:

- `http://localhost:8080/index.html`
- `http://localhost:8080/patient.html`
- `http://localhost:8080/app.html`
- `http://localhost:8080/privacy.html`

Static hosting tools such as Netlify, Vercel, GitHub Pages, or an ordinary web server can host the
frontend. Supabase Auth redirect URLs and allowed origins must include the deployment domain.

## Supabase Setup

1. Create a Supabase project in the Mumbai region when feasible.
2. Open the Supabase SQL Editor.
3. Run `care-hospital-backend/supabase/schema.sql`.
4. Run migration `002_patient_online.sql`.
5. Run migration `003_seed_content.sql`.
6. Apply `004_storage.sql` for public media and private patient document storage.
7. Review and apply `005_schedule.sql` for notification scheduling.
8. Configure the frontend publishable URL and key.

For a full deployment checklist, see
[`care-hospital-backend/DEPLOYMENT.md`](care-hospital-backend/DEPLOYMENT.md).

## Edge Functions

The Supabase functions are in `care-hospital-backend/supabase/functions/`:

- `chatbot` - approved-facts-only, multilingual hospital assistant
- `razorpay-order` - creates a server-side payment order
- `razorpay-verify` - verifies Checkout payment signatures
- `razorpay-webhook` - processes Razorpay events
- `razorpay-refund` - creates staff-authorized refunds
- `send-notifications` - sends queued WhatsApp, email, or webhook notifications

Configure secrets using the example file, then deploy with the Supabase CLI:

```powershell
supabase login
supabase link --project-ref YOUR-PROJECT-REF

supabase functions deploy chatbot
supabase functions deploy razorpay-order
supabase functions deploy razorpay-verify
supabase functions deploy razorpay-webhook
supabase functions deploy razorpay-refund
supabase functions deploy send-notifications
```

API endpoint documentation is available in
[`care-hospital-backend/docs/openapi.yaml`](care-hospital-backend/docs/openapi.yaml).

## Running Tests

```powershell
cd care-hospital-backend/test
npm install

# Database migrations and business rules
node test.mjs ../supabase/schema.sql
node test2.mjs ../supabase/schema.sql ../supabase/migrations/002_patient_online.sql ../supabase/migrations/003_seed_content.sql

# Server-function logic
node logic.test.mjs

# Public and patient UI checks
node ui2.mjs

# Staff portal rendering checks
node ui.mjs
```

Test coverage includes patient isolation, double-booking protection, booking cutoffs, payment
signatures, repeat webhook events, refunds, chatbot emergency detection, multilingual UI rendering,
and role-based staff portal screens.

## Security Notes

- Business rules are enforced with Postgres functions, triggers, and row-level security.
- Public tables and RPC functions must not expose patient or clinical data.
- Server-only secrets belong only in Supabase Edge Function secrets.
- The chatbot does not have access to patient records, appointments, or billing data.
- Chat conversations are not stored by the chatbot function.
- AI output must be reviewed for medical accuracy and launch suitability.
- Razorpay and provider integrations should be tested in sandbox/test mode before go-live.
- Real patient data requires appropriate retention, consent, breach-response, and privacy processes.

## Deployment Status

Before publishing a public copy, verify that the project-specific Supabase URL and publishable key
in `config.js` point to the intended hospital project. Review the database migrations and
Edge Function secrets; do not assume that payment, chat, storage, or messaging integrations are
active until they have been configured and tested.

## Documentation

- [Backend architecture and database API](care-hospital-backend/BACKEND.md)
- [Deployment guide](care-hospital-backend/DEPLOYMENT.md)
- [Staff operations guide](care-hospital-backend/STAFF-GUIDE.md)
- [Server function API specification](care-hospital-backend/docs/openapi.yaml)

## Contributing

1. Fork the repository.
2. Create a focused feature branch.
3. Run the relevant database and UI tests.
4. Never commit secrets or real patient data.
5. Open a pull request with the affected pages, migrations, or functions described.

## License

No license file is currently included. Add one before allowing external reuse or distribution.
