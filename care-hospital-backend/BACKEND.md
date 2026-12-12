# Care Multispeciality Hospital: backend, step 2

This adds patient logins, online fee payment (Razorpay), a website chat assistant (OpenAI),
Hindi and Marathi, and appointment messages to the system that was already built
(appointments, check-in to check-out, billing, staff access control, activity log).

**Status (1 Dec 2026):** the database is live on Supabase project `care-hospital`
(`gtmjpdbgdnhualnsmeow`, Mumbai region, free plan, in the "My Equity School" organisation) with
`schema.sql`, `002` and `003` applied, and `site/config.js` points to it. The website files are not
hosted yet. No Razorpay, OpenAI or messaging account is connected, the six server functions are not
deployed, and `004_storage.sql` / `005_schedule.sql` have not been run, so online payment, chat and
outgoing messages have not been called for real. The older project `mes-crm` was paused to free the
slot; restore it from the Supabase dashboard when the organisation is on a paid plan.

## How it is put together

The brief asked for a Node.js / Next.js API in front of Supabase. The system already working here
talks to Supabase directly from the browser, with every rule enforced inside the database
(row level security, guard triggers, functions). You chose to add to that system instead of
rebuilding it, so the design is:

| Layer | What runs there | Why |
|---|---|---|
| Database (Postgres on Supabase) | All business rules: who can see what, booking, double-booking lock, billing, refunds limits, message queue | A rule in the database cannot be skipped by any client |
| Server functions (Supabase Edge Functions, TypeScript, Zod validation) | Only the things that need a secret key: Razorpay, OpenAI, message providers | Secrets never reach the browser |
| Browser (plain HTML/JS) | Public website, patient page, staff portal | No build step; any static host works |

There is no `/api/v1/...` server. The equivalent calls are listed in `docs/openapi.yaml`
(server functions) and in the table of database functions below.

## Files

```
supabase/schema.sql                         step 1 (unchanged)
supabase/migrations/002_patient_online.sql  step 2: tables, rules, functions
supabase/migrations/003_seed_content.sql    hospital facts, FAQs, message wording, Hindi/Marathi names
supabase/migrations/004_storage.sql         file storage buckets and rules        (not run locally)
supabase/migrations/005_schedule.sql        scheduler for messages and reminders  (not run locally)
supabase/functions/_shared/logic.ts         signatures, chat safety rules, error wording (unit tested)
supabase/functions/_shared/http.ts          replies, CORS, database clients, Razorpay calls
supabase/functions/razorpay-order|verify|webhook|refund/index.ts
supabase/functions/chatbot/index.ts
supabase/functions/send-notifications/index.ts
supabase/functions/.env.example             every secret the functions need
site/patient.html                           patient page (sign in, book, cancel, move, pay, receipts)
site/i18n.js, site/chat.js                  language switch and chat helper for the public pages
site/app.html                               staff portal: new "Online desk" and "Chat & messages" screens
test/test2.mjs, test/logic.test.mjs, test/ui2.mjs
```

## Roles

The brief lists seven roles. They map onto the existing ones; no new staff role was added.

| Brief | Here | Notes |
|---|---|---|
| Super Admin, Admin | `admin` | One level. A second level can be added if the hospital wants it |
| Receptionist | `reception` | |
| Doctor | `doctor` | Sees only own patients and appointments |
| Accounts Manager | `billing` | |
| Content Manager | `marketing` | Edits chat answers, message wording, website content |
| Patient | a login with no staff row, linked to one patient record | Reaches data only through `my_*` and `patient_*` functions |

A login made on the patient page, or with a phone number, can never become staff, even if the
email is on the admin list (tested).

## What a patient account can and cannot do

- A new login creates its **own** patient record. It is never attached automatically to an older
  record with the same mobile number, because the number typed is not proof of identity.
  The front desk joins the two after checking the person (`link_patient_account`).
- Patients have no direct read access to any table. Every `my_*` function filters by the caller's
  own record on the server; changing an id in the request returns "not found" (tested).
- The mobile number cannot be changed from the patient page.

## Database functions (the API)

Public website (no login): `doctor_slots`, `book_appointment_v2`, `booking_lookup`,
`pay_intent_by_ref`, `public_config`, `submit_enquiry`.

Signed-in patient: `patient_register`, `my_profile`, `patient_update_profile`, `my_appointments`,
`patient_book`, `patient_cancel`, `patient_request_reschedule`, `my_payments`, `my_receipt`,
`my_notifications`, `pay_intent`.

Staff: `decide_reschedule` (reception, admin), `link_patient_account` (reception, admin),
`apply_online_payment` (reception, billing, admin), `online_refund_begin` / `online_refund_done`
(admin), `doctors_admin` (admin), plus everything from step 1.

Server functions only: `online_order_record`, `online_payment_confirm`, `online_payment_failed`,
`online_refund_webhook`, `webhook_claim`, `webhook_release`, `enqueue_reminders`,
`notifications_claim`, `notification_result`, `chat_knowledge`, `rate_hit`.

## Booking rules

- Two people cannot hold the same doctor, date and time: a unique index in the database decides,
  so it holds even when two requests arrive in the same instant.
- Leave days, sitting days, sitting hours and the daily limit are checked on the server.
- Settings (admin): `advance_booking_days` 30, `booking_cutoff_minutes` 30, `cancel_cutoff_hours` 2.
- Every appointment gets a reference such as `CMH261201-4F9A2C`.
- Status names stay as in step 1. Mapping to the brief: pending = `requested`;
  awaiting_payment = `requested` with payment status `pending`; confirmed, cancelled, completed,
  no_show are the same. Payment status shown to patients: unpaid, pending, paid, failed, refunded,
  partially_refunded.
- A patient asks for a new time; the front desk approves or keeps the old time. Cancelling is
  immediate, up to the cut-off.

## Online payment (Razorpay)

1. `razorpay-order` reads the doctor's fee from the database and creates the order. The browser
   never sends an amount.
2. Razorpay Checkout takes the payment (UPI, cards, net banking, whatever the account has on).
3. `razorpay-verify` checks the signature with the secret key, reads the payment back from
   Razorpay, and only then marks it paid.
4. `razorpay-webhook` does the same from Razorpay's side, so a closed browser does not lose a
   payment. Its signature is checked; each event id is handled once; a repeat changes nothing.
5. When the front desk makes the bill at check-in, the online money is put on that bill
   automatically as a payment of mode `online`.
6. Refunds: admin only, from the Online desk. The refund is also entered on the hospital bill.
   A paid appointment that the patient cancels is flagged "needs a look"; nothing is refunded
   without an admin.

No card number, CVV or UPI handle is stored. Stored: Razorpay order id, payment id, amount,
method name, status.

Online payment is **off** (`online_pay_enabled` = 0) until an admin switches it on.

## Chat assistant

- Answers only from: hospital details (`website_content` sections starting `info_`), the doctor
  list with timings, and `chatbot_faqs`. It has no access to patients, appointments or money.
- Words that suggest an emergency (English, Hindi, Marathi) never reach the model: the visitor gets
  the emergency number and 108 at once.
- The instructions forbid diagnosis, medicines, invented timings or fees, and tell it to hand
  complicated questions to staff. These are instructions to a language model, not a guarantee:
  the hospital should try it with real questions in testing before switching it on.
- Nothing a visitor types is stored. Limits: 20 messages per visitor per 10 minutes, 600 an hour overall.
- The model name is a setting (`OPENAI_MODEL`), not written in the code.

## Languages

English, Hindi, Marathi for: the public website text, the patient page, chat answers, appointment
messages and speciality names. Doctor names, degrees and timings are not translated.
Hindi and Marathi wording was written here and is marked `reviewed = false` in the database.
**Someone at the hospital who reads both should check it before launch**, especially the FAQs.

## Messages

Booking, confirmation, cancellation, new time, reminder (day before), payment success and failure
are written to a queue in the same transaction as the event, then sent by `send-notifications`.
A send failure is retried up to 5 times and can never undo a booking or a payment. The same
message is never queued twice.

Providers: a generic webhook (works with Make, WATI or any SMS service through a small automation),
Meta WhatsApp Cloud API (needs approved templates named `care_requested`, `care_confirmed`, ...),
and Resend for email. **None has been tried against a real provider.**

## What was tested here

| Check | Result |
|---|---|
| Step 1 database rules, with step 2 applied on top (`test/test.mjs`) | 179 pass |
| Step 2 database rules (`test/test2.mjs`): patient isolation, double booking, cut-offs, payment confirm / repeat / wrong amount, webhook repeat, refunds, message queue, content access | 128 pass |
| Server logic (`test/logic.test.mjs`): payment and webhook signatures, emergency detection, chat rules, error wording | 47 pass |
| Pages (`test/ui2.mjs`): patient page and public page in three languages, text never run as code | 61 pass |
| Staff portal: every screen for every role (`test/ui.mjs`) | all render |
| Server functions: type-checked with Deno; each started locally and refused bad input | done |

Run them:

```
cd test && npm install
node test.mjs ../supabase/schema.sql
cat ../supabase/schema.sql ../supabase/migrations/002_patient_online.sql ../supabase/migrations/003_seed_content.sql > /tmp/all.sql && node test.mjs /tmp/all.sql
node test2.mjs ../supabase/schema.sql ../supabase/migrations/002_patient_online.sql ../supabase/migrations/003_seed_content.sql
node logic.test.mjs
node ui2.mjs && node ui.mjs
```

## Not tested, and why

- **A real Razorpay payment, refund or webhook.** Needs the hospital's Razorpay account. Do a
  test-mode payment, a failed payment, a refund and a repeated webhook before going live.
- **A real OpenAI reply.** Needs a key and a model name. The request format follows the Responses
  API as documented; confirm with the first live call.
- **Any real message.** Needs a provider account; WhatsApp also needs approved templates.
- **Sign-in emails.** Supabase's built-in email is limited to a few per hour. Set up a mail
  provider (custom SMTP) in Supabase before patients use it. Sign-in by mobile OTP needs an SMS
  provider and is not switched on.
- **`004_storage.sql` and `005_schedule.sql`.** They use Supabase-only features that the local
  test database does not have.
- **Two requests at the exact same moment** were not fired in parallel here (the local database
  runs one connection). The protection is a unique index and row locks, which Postgres enforces.

## Not built

| Brief item | Status |
|---|---|
| Next.js / Node API layer, repository and controller folders | Not built, by the choice above |
| Separate Super Admin level, per-person permission editing | Not built; roles are fixed sets |
| Doctor photo upload screen, patient document upload screen | Storage rules written; no screen yet |
| Banners, testimonials, homepage editing screen | Table `website_content` exists; the portal edits FAQs and message wording only. No testimonials were written: only real ones should go in |
| Check of an uploaded file's real contents | Not built (needs an upload function) |
| Dashboard numbers for online payments in the owner screen | Not added; the Online desk lists them |
| GST invoices, insurance | Left out, as decided earlier |

## Going live, in order

1. Create the Supabase project. Run `schema.sql`, then `002`, `003`, `004`.
2. Fill `site/config.js` with the project address and public key. Host the `site` folder.
3. Set the secrets from `.env.example`. Deploy the six functions; deploy `razorpay-webhook` with
   JWT checking off.
4. In Razorpay: add the webhook address `https://PROJECT-REF.supabase.co/functions/v1/razorpay-webhook`
   with the events listed at the top of that function, and the same webhook secret.
5. Run `005_schedule.sql` with the two values filled in.
6. Test in Razorpay test mode. Then an admin switches online payment on in the portal.
7. Turn on daily backups (paid Supabase plan) before real patient data is entered.

## For the hospital to decide (legal and policy)

These are questions for the hospital and its adviser; nothing here claims compliance.

- India's Digital Personal Data Protection Act applies to patient data: consent wording, how long
  records are kept, who answers patient requests, and what to do after a data breach.
- Whether clinical records kept here must follow the hospital's medical-records retention rules.
- Refund and cancellation policy shown to patients before they pay online (Razorpay asks for this).
- Whether an AI chat assistant on a hospital site needs any notice beyond the one shown.
