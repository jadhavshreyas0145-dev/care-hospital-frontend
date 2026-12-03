# Care Multispeciality Hospital: deployment guide

## What is in this package

| Path | What it is |
|---|---|
| `site/index.html` | Public website with doctor list and online appointment form |
| `site/app.html` | Staff portal (appointments, billing, team, setup, activity, marketing) |
| `site/config.js` | The two values that connect the site to the database |
| `supabase/schema.sql` | Whole database: tables, access rules, triggers, functions, starting data |
| `test/test.mjs` | 179 automated checks of the database rules |
| `test/ui.mjs` | Opens every portal screen for every role with sample data |

Not yet done on a real database: nothing in this package has been run against a live Supabase project. Do steps 1 to 6 on a test project first.

## 1. Create the database

1. Create a Supabase project (region: Mumbai, `ap-south-1`). Use an account that belongs to the hospital.
2. Open SQL Editor, paste all of `supabase/schema.sql`, run it once. It must finish without errors.
3. In Authentication > Providers > Email: keep "Confirm email" ON.
4. In Authentication > URL Configuration: set Site URL to the live website address.

## 2. Connect the site

Project Settings > API: copy the Project URL and the publishable (anon) key into `site/config.js`:

```js
window.CARE_CONFIG = { url: "https://YOUR-PROJECT.supabase.co", key: "YOUR-PUBLISHABLE-KEY" };
```

The publishable key is safe to ship in the page. Never put the `service_role` key in any file of this site.

## 3. Host the site

Upload the three files in `site/` to any static host (Vercel, Netlify, Hostinger). Serve over HTTPS only. `app.html` is marked `noindex`.

## 4. First admin

The email in `admin_emails` (currently `jadhavshreyas0145@gmail.com`) becomes admin when it signs up on `app.html`. To use another email, change that row before anyone signs up:

```sql
update public.admin_emails set email = 'owner@example.com';
```

## 5. Add staff

Each staff member opens `app.html`, chooses "Create an account", confirms the email. They see "Waiting for approval" until the admin opens Staff & access and gives a role. For a doctor, also pick the linked doctor.

Staff portal sessions are stored per browser tab, so different staff can sign in independently in separate tabs.

## 6. Checks before real patient data (release blockers)

Run these on the live project with one test login per role:

- [ ] Signed out, open `https://YOUR-PROJECT.supabase.co/rest/v1/patients?select=*` with the publishable key: must return an error or an empty list.
- [ ] As doctor A, confirm doctor B's patients do not appear.
- [ ] As billing, confirm visit reasons and notes are not shown, and `rpc/clinical_notes` returns nothing.
- [ ] As marketing, confirm only totals are visible.
- [ ] Book the same time slot from two browsers at once: one must be refused.
- [ ] Press "Payment received" twice quickly: only one payment recorded, and a second full payment is refused.
- [ ] As billing, try a refund and a discount above the limit: both must be refused.
- [ ] Open and close a cash shift; expected cash must equal the cash payments you took.
- [ ] Try to edit and delete a row of `activity_log` as admin: must be refused.
- [ ] Run Supabase Advisors (security) and clear every finding.
- [ ] Backups: turn on daily backups (paid plan), then restore one into a second project and open the portal against it.
- [ ] Keep a second Supabase project as staging; run `schema.sql` there first for every change.

## 7. Running the tests locally

```
cd test && npm install @electric-sql/pglite jsdom
node test.mjs ../supabase/schema.sql     # database rules
node ui.mjs                              # portal screens
```

## Known limits

- Supabase's built-in email sender is rate limited. Set up custom SMTP before onboarding many staff.
- No SMS/WhatsApp reminders, insurance/TPA, pharmacy, lab, nursing records or digital prescriptions yet.
- Wards, bed counts and room rates in `schema.sql` are assumed (General 10 beds, Private 4, ICU 2). Correct them in Doctors & prices before use.
- Room charges count whole days per bed: any part of a day is a day, and a bed change on the same day charges both beds for that day.
- Bills are simple receipts, not GST invoices.
- Session ends after 30 minutes without activity in the open tab; the server-side token lifetime is Supabase's default.
