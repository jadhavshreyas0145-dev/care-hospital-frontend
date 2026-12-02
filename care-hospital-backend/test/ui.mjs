import { JSDOM } from 'jsdom';
import fs from 'node:fs';
const html = fs.readFileSync('../site/app.html', 'utf8').replace(/<script src="[^"]+"><\/script>/g, '');
const now = new Date().toISOString();
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const pat = { id: 1, full_name: '<img src=x onerror=alert(1)> Ravi', phone: '9820012345', age: 34, gender: 'M', created_at: now };
const doc = { name: 'Dr. Rajeev Naik', speciality: 'General Surgery' };
const mkAppt = (id, status, bill) => ({ id, priority: id === 3 ? 1 : 0, patient_id: 1, doctor_id: 2, appt_date: today, status, token_no: id, source: 'website', reason: 'fever', notes: 'n',
  checked_in_at: now, consult_start_at: now, consult_end_at: now, patients: pat, doctors: doc, bills: bill });
const bill = { id: 5, bill_no: 'CMH-2611-00001', appointment_id: 3, patient_id: 1, subtotal: 800, discount: 50, total: 750, paid_total: 200, due: 550, status: 'partial', payment_mode: null, created_at: now,
  patients: pat, appointments: { id: 3, doctors: doc } };
const data = {
  doctors: [{ id: 1, name: 'Dr. A', speciality: 'Physician', active: true }, { id: 2, name: 'Dr. Rajeev Naik', speciality: 'General Surgery', active: true }],
  appointments: ['requested', 'confirmed', 'checked_in', 'in_consultation', 'completed', 'checked_out', 'cancelled'].map((s, i) => mkAppt(i + 1, s, i === 4 ? { id: 5, status: 'paid', total: 750 } : i === 2 ? { id: 6, status: 'unpaid', total: 300 } : null)),
  patients: [pat], wards: [{ id: 1, name: 'General ward', kind: 'general', daily_rate: 1000, active: true }], beds: [{ id: 1, ward_id: 1, label: 'G1', active: true }, { id: 2, ward_id: 1, label: 'G2', active: true }], admissions: [{ id: 1, patient_id: 1, doctor_id: 2, bed_id: 1, status: 'admitted', admitted_at: now, patients: pat, doctors: doc, beds: { label: 'G1', wards: { name: 'General ward' } }, bills: { id: 5, total: 750, paid_total: 2000, due: 0, status: 'partial' } }], payments: [{ id: 1, bill_id: 5, kind: 'payment', amount: 300, mode: 'cash', at: now, note: null, bills: { bill_no: 'CMH-2611-00001', appointment_id: 3, patients: pat } }, { id: 2, bill_id: 5, kind: 'refund', amount: 100, mode: 'cash', at: now, note: 'x', bills: { bill_no: 'CMH-2611-00001', appointment_id: 3, patients: pat } }], cash_shifts: [{ id: 1, staff_id: 'u', opened_at: now, closed_at: now, expected_cash: 200, expected_upi: 0, expected_card: 0, counted_cash: 190, diff: -10, note: 'n' }], expenses: [{ id: 1, exp_date: today, category: 'supplies', amount: 500, paid_mode: 'cash', note: 'gloves', approved: false }], settings: [{ key: 'discount_limit_pct', value: 20 }], camps: [{ id: 1, name: 'BP camp', camp_date: today, location: 'Chirag Nagar' }], leads: [{ id: 1, full_name: '<img src=x onerror=alert(2)> Asha', phone: '9833300011', source: 'website', interest: 'knee', status: 'new', consent: true, callback_date: today, created_at: now, camp_id: 1 }, { id: 2, full_name: 'No Consent', phone: '9833300012', source: 'camp', status: 'booked', consent: false, created_at: now, appointment_id: 3 }], attendance: [{ id: 1, staff_id: 'u', work_date: today, in_at: now, out_at: null }], tasks: [{ id: 1, title: 'Call back requests', details: 'd', assigned_to: 'u', due_date: today, status: 'open' }], campaigns: [{ id: 1, name: 'Google Nov', channel: 'google', spend: 6000, from_date: today, to_date: today }], services: [{ id: 1, name: 'ECG', rate: 300, active: true }], doctor_leave: [{ id: 1, doctor_id: 2, from_date: today, to_date: today, note: 'x' }], doctor_sessions: [{ id: 1, doctor_id: 2, weekday: 1, start_time: '10:00:00', end_time: '12:00:00' }], bills: [bill, { ...bill, id: 7, status: 'paid', payment_mode: 'upi', paid_at: now }],
  bill_items: [{ id: 1, description: 'Consultation fee', qty: 1, rate: 500, amount: 500 }, { id: 2, description: 'Injection', qty: 2, rate: 150, amount: 300 }],
  reschedule_requests: [{ id: 1, appointment_id: 1, patient_id: 1, new_date: today, new_slot: '10:30:00', note: '<img src=x onerror=alert(2)> work', status: 'pending' }],
  online_payments: [{ id: 1, appointment_id: 1, patient_id: 1, amount: 500, refunded_amount: 0, status: 'paid', needs_refund: true, applied_payment_id: null, gateway_order_id: 'order_1', gateway_payment_id: 'pay_1', created_at: now, paid_at: now },
                    { id: 2, appointment_id: 2, patient_id: 1, amount: 500, refunded_amount: 500, status: 'refunded', needs_refund: false, applied_payment_id: 4, created_at: now }],
  notifications: [{ id: 1, type: 'payment_failed', channel: 'whatsapp', to_addr: '919820012345', status: 'failed', attempts: 5, last_error: 'no provider set <img src=x onerror=alert(3)>', created_at: now }],
  chatbot_faqs: [{ id: 1, question: 'Where? <img src=x onerror=alert(4)>', answer: 'Ghatkopar', language: 'en', is_active: true, reviewed: false }],
  message_templates: [{ type: 'confirmed', lang: 'hi', body: '{name} <img src=x onerror=alert(5)>', reviewed: false }],
  settings: [{ key: 'online_pay_enabled', value: 0 }],
  activity_log: [{ id: 2, at: now, staff_id: 'u', staff_name: 'Reception', role: 'reception', action: 'update', entity: 'appointments', entity_id: '1', summary: 'status: confirmed -> checked_in' },
                 { id: 1, at: now, staff_id: null, staff_name: 'Website / system', role: null, action: 'insert', entity: 'appointments', entity_id: '1', summary: 'created' }],
};
let fails = 0;
for (const role of ['admin', 'reception', 'doctor', 'billing', 'marketing', 'pending']) {
  const me = { id: 'u', email: 'a@b.c', full_name: 'Test ' + role, role, active: true, doctor_id: 2, created_at: now };
  data.staff = [me, { ...me, id: 'v', role: 'pending', full_name: 'New Person' }];
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://x.test/app.html' });
  const w = dom.window; const errs = [];
  w.HTMLDialogElement.prototype.showModal ||= function () { this.setAttribute('open', ''); };
  w.HTMLDialogElement.prototype.close ||= function () { this.removeAttribute('open'); };
  const builder = table => { let single = false; const p = new Proxy(function () {}, {
      get(_, k) { if (k === 'then') return (res) => res({ data: single ? (table === 'staff' ? me : data[table][0]) : data[table], error: null });
        return (...a) => { if (k === 'maybeSingle' || k === 'single') single = true; return p; }; } }); return p; };
  w.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: 'u' } } } }), signOut: async () => ({}) },
    from: builder, rpc: async (n) => ({ error: null, data: n === 'doctors_admin' ? data.doctors : n === 'activity_summary' ? [{ staff_id: 'u', staff_name: 'Reception', role: 'reception', total: 3, booked: 1, checkin: 1, consult: 0, paid: 0, checkout: 0, first_at: now, last_at: now }] : n === 'marketing_summary' ? [{ source: 'website', heard_from: 'google', bookings: 4, visits: 3, cancelled: 1 }] : n === 'owner_summary' ? { bookings: 9, online_requests: 3, visits: 7, cancelled: 1, revenue: 5000, collected: 4200, dues_period: 800, dues_all: 900, expenses: 500, has_expenses: true, by_mode: { cash: 3000, upi: 1200 }, by_expense: { supplies: 500 }, by_day: [{ day: today, visits: 7, collected: 4200 }], by_doctor: [{ doctor: 'Dr. A', speciality: 'Physician', visits: 7, revenue: 5000, collected: 4200, dues: 800 }] } : n === 'doctor_payouts' ? [{ doctor_id: 1, doctor: 'Dr. A', speciality: 'Physician', visits: 7, collected: 4200, payout_pct: 60, payout: 2520 }] : n === 'marketing_channels' ? [{ channel: 'google', enquiries: 2, bookings: 4, visits: 3, spend: 6000, cost_per_visit: 2000 }] : n === 'doctor_slots' ? [{ slot: '10:00:00', free: true }, { slot: '10:20:00', free: false }] : n === 'clinical_notes' ? [{ appointment_id: 1, reason: 'fever', notes: null }] : null }) }) };
  w.CARE_CONFIG = { url: 'https://x', key: 'k' };
  w.addEventListener('error', e => errs.push(e.message)); w.addEventListener('unhandledrejection', e => errs.push(String(e.reason)));
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  try { w.eval(script); } catch (e) { errs.push('eval: ' + e.message); }
  const wait = () => new Promise(r => setTimeout(r, 60));
  await wait();
  const views = role === 'pending' ? [''] : ['today', 'new', 'patients', 'patient/1', 'bills', 'bill/3', 'staff', 'activity', 'setup', 'marketing', 'team', 'owner', 'enquiries', 'ipd', 'ibill/1', 'online', 'content'];
  for (const v of views) {
    w.location.hash = v; await wait(); await wait();
    const txt = w.document.body.textContent.replace(/\s+/g, ' ');
    const injected = w.document.querySelector('img');
    const shown = (w.location.hash.slice(1) || 'today');
    console.log(role.padEnd(10), ('#' + v).padEnd(11), '->', ('#' + shown).padEnd(11), txt.length + ' chars', injected ? 'XSS!' : '', errs.length ? 'ERR ' + errs.join(' | ') : 'ok');
    if (errs.length || injected) fails++; errs.length = 0;
  }
  if (role === 'reception') { const t = w.document.body; w.location.hash = 'today'; await wait(); await wait();
    console.log('   reception buttons:', [...w.document.querySelectorAll('.acts')].map(a => [...a.children].map(c => c.textContent).join('/')).join('  |  ')); }
  if (role === 'doctor') console.log('   doctor buttons:', [...w.document.querySelectorAll('.acts')].map(a => a.textContent).join(' | '), '| nav:', [...w.document.querySelectorAll('.tabs a')].map(a => a.textContent).join(','));
  w.close();
}
console.log(fails ? fails + ' FAILED' : 'all views render');
process.exit(fails ? 1 : 0);
