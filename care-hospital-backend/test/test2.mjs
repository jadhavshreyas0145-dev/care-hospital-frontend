// Checks for migrations 002 + 003 (patient accounts, online payments, messages, chatbot content).
// Run: node test/test2.mjs supabase/schema.sql supabase/migrations/002_patient_online.sql supabase/migrations/003_seed_content.sql
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
`);
for (const f of process.argv.slice(2)) await db.exec(fs.readFileSync(f, 'utf8'));
await db.exec(`grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role;`);

const U = { admin: '00000000-0000-0000-0000-00000000000a', rec: '00000000-0000-0000-0000-00000000000b',
  bill: '00000000-0000-0000-0000-00000000000d', mkt: '00000000-0000-0000-0000-00000000000e',
  p1: '00000000-0000-0000-0000-0000000000a1', p2: '00000000-0000-0000-0000-0000000000a2', p3: '00000000-0000-0000-0000-0000000000a3',
  sneaky: '00000000-0000-0000-0000-0000000000a4' };
await db.exec(`
  insert into auth.users values
   ('${U.admin}','jadhavshreyas0145@gmail.com','{"full_name":"Admin"}'),
   ('${U.rec}','rec@x.com','{"full_name":"Reception"}'),
   ('${U.bill}','bill@x.com','{"full_name":"Cashier"}'),
   ('${U.mkt}','mkt@x.com','{"full_name":"Marketing"}'),
   ('${U.p1}','asha@x.com','{"kind":"patient"}'),
   ('${U.p2}','bilal@x.com','{"kind":"patient"}'),
   ('${U.p3}',null,'{}'),
   ('${U.sneaky}','jadhavshreyas0145@gmail.com','{"kind":"patient"}');
  update public.staff set role='reception' where id='${U.rec}';
  update public.staff set role='billing' where id='${U.bill}';
  update public.staff set role='marketing' where id='${U.mkt}';
  update public.doctors set fee = 500 where id = 1;
  insert into public.doctor_sessions (doctor_id, weekday, start_time, end_time, slot_minutes)
    select 1, g, '10:00', '12:00', 30 from generate_series(0, 6) g;
`);

let pass = 0, fail = 0;
async function as(who, sql) {
  const role = who === 'anon' ? 'anon' : who === 'service' ? 'service_role' : 'authenticated';
  const sub = who === 'anon' || who === 'service' ? '' : U[who];
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${sub}',false); set role ${role};`);
  try { const rs = await db.exec(sql); return rs[rs.length - 1]; } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`); }
}
async function ok(name, who, sql, check) {
  try { const r = await as(who, sql); if (check && !check(r)) throw new Error('check failed: ' + JSON.stringify(r.rows).slice(0, 400));
    pass++; console.log('  ok  ', name); return r; }
  catch (e) { fail++; console.log('  FAIL', name, '->', e.message); }
}
async function no(name, who, sql, check) {
  try { const r = await as(who, sql);
    if (check ? check(r) : true) { fail++; console.log('  FAIL (should be blocked)', name, JSON.stringify(r.rows).slice(0, 200), 'affected', r.affectedRows); }
    else { pass++; console.log('  ok  ', name, '(no effect)'); } }
  catch (e) { pass++; console.log('  ok  ', name, '(blocked:', e.message.slice(0, 70) + ')'); }
}
const none = r => (r.rows?.length ?? 0) > 0 || (r.affectedRows ?? 0) > 0;
const D = n => `((now() at time zone 'Asia/Kolkata')::date + ${n})`;

console.log('patient logins');
await ok('patient logins are not staff; staff still are', 'admin', `select count(*)::int n from staff`, r => r.rows[0].n === 4);
await ok('a login with only a phone number is a patient', 'admin', `select count(*)::int n from staff where id='${U.p3}'`, r => r.rows[0].n === 0);
await ok('admin email used on the patient page gets no admin rights', 'admin', `select count(*)::int n from staff where id='${U.sneaky}'`, r => r.rows[0].n === 0);
await no('patient has no role: cannot read patients', 'p1', `select * from patients`, none);
await no('patient cannot read appointments table', 'p1', `select * from appointments`, none);
await no('patient cannot read bills', 'p1', `select * from bills`, none);
await no('patient cannot read staff', 'p1', `select * from staff`, none);
await no('anon cannot register', 'anon', `select patient_register('X Y','9820011111')`);
await no('bad phone rejected', 'p1', `select patient_register('Asha Rao','12345')`);
await ok('patient makes own record', 'p1', `select patient_register('  Asha   Rao ','+91 98200 11111',31,'F',true,'hi') id`, r => r.rows[0].id > 0);
await ok('calling again gives the same record', 'p1', `select patient_register('Other','9820099999') id, (select count(*)::int from (select my_patient_id()) x) n`, r => r.rows[0].id > 0);
await ok('profile is mine', 'p1', `select my_profile() p`, r => r.rows[0].p.full_name === 'Asha Rao' && r.rows[0].p.phone === '9820011111' && r.rows[0].p.lang === 'hi' && r.rows[0].p.email === 'asha@x.com');
await ok('second patient with the SAME phone gets a separate record', 'p2', `select patient_register('Bilal Khan','9820011111') id`, r => r.rows[0].id > 0);
await ok('two separate records', 'admin', `select count(*)::int n, count(distinct auth_user_id)::int u from patients where phone='9820011111'`, r => r.rows[0].n === 2 && r.rows[0].u === 2);
await ok('profile update', 'p1', `select patient_update_profile('Asha R Rao', 32, 'F', 'Ghatkopar', 'mr', 'sms', true); select my_profile() p`, r => r.rows[0].p.full_name === 'Asha R Rao' && r.rows[0].p.lang === 'mr' && r.rows[0].p.notify_channel === 'sms');
await no('reception cannot point a record at another login by hand', 'rec', `update patients set auth_user_id='${U.p2}' where auth_user_id='${U.p1}' returning auth_user_id`, r => r.rows[0]?.auth_user_id === U.p2);
await ok('link unchanged after that try', 'admin', `select count(*)::int n from patients where auth_user_id='${U.p1}'`, r => r.rows[0].n === 1);

console.log('booking by a signed-in patient');
const b1 = await ok('patient books a slot', 'p1', `select patient_book(1, ${D(2)}, '10:00', 'cough') j`, r => /^CMH\d{6}-[0-9A-F]{6}$/.test(r.rows[0].j.ref));
const A1 = b1.rows[0].j.id, R1 = b1.rows[0].j.ref;
await no('same slot cannot be booked twice', 'p2', `select patient_book(1, ${D(2)}, '10:00', 'x')`);
await ok('other patient books the next slot', 'p2', `select patient_book(1, ${D(2)}, '10:30', 'x') j`, r => r.rows[0].j.id > 0);
await no('date too far ahead', 'p1', `select patient_book(1, ${D(45)}, null, 'x')`);
await no('past date', 'p1', `select patient_book(1, ${D(-1)}, null, 'x')`);
await no('time outside sitting hours', 'p1', `select patient_book(1, ${D(3)}, '18:00', 'x')`);
await no('slot too soon today', 'p1', `select patient_book(1, ${D(0)}, ((now() at time zone 'Asia/Kolkata') + interval '5 minutes')::time, 'x')`);
await no('login without a profile cannot book', 'p3', `select patient_book(1, ${D(2)}, '11:00', 'x')`);
await ok('I see only my appointments', 'p1', `select * from my_appointments()`, r => r.rows.length === 1 && r.rows[0].booking_ref === R1 && r.rows[0].status === 'requested' && r.rows[0].payment_status === 'unpaid' && r.rows[0].can_change === true && r.rows[0].can_pay === false);
await ok('the other patient sees only theirs', 'p2', `select * from my_appointments()`, r => r.rows.length === 1 && r.rows[0].booking_ref !== R1);
await no('cannot cancel someone else\'s appointment', 'p2', `select patient_cancel(${A1})`);
await no('cannot pay for someone else\'s appointment', 'p2', `select pay_intent(${A1})`);
await no('cannot read someone else\'s receipt', 'p2', `select my_receipt(1) j`, r => r.rows[0].j !== null);
await no('booking reference cannot be edited by staff', 'rec', `update appointments set booking_ref='HACK' where id=${A1} returning booking_ref`, r => r.rows[0]?.booking_ref === 'HACK');
await ok('rate limit: 5 bookings a day', 'p1', `select patient_book(1, ${D(4)}, null, 'a'); select patient_book(1, ${D(5)}, null, 'b'); select patient_book(1, ${D(6)}, null, 'c'); select patient_book(1, ${D(7)}, null, 'd') j`, r => r.rows[0].j.id > 0);
await no('6th booking in a day is refused', 'p1', `select patient_book(1, ${D(8)}, null, 'e')`);

console.log('website booking without login');
const g = await ok('guest books, gets a reference', 'anon', `select book_appointment_v2('Guest One','9833312345',40,'M',1,${D(2)},'pain',true,'google','11:00','mr') j`, r => r.rows[0].j.ref && r.rows[0].j.fee == 500 && r.rows[0].j.pay_online === false);
const GR = g.rows[0].j.ref, GA = g.rows[0].j.id;
await ok('guest looks up booking with ref + phone', 'anon', `select booking_lookup('${GR.toLowerCase()}','98333 12345') j`, r => r.rows[0].j.status === 'requested' && r.rows[0].j.payment_status === 'unpaid');
await no('wrong phone finds nothing', 'anon', `select booking_lookup('${GR}','9833300000')`);
await ok('guest language saved for messages', 'admin', `select lang from patients where phone='9833312345'`, r => r.rows[0].lang === 'mr');
await no('lookups are rate limited', 'anon', Array.from({ length: 25 }, () => `select booking_lookup('${GR}','9833312345')`).join(';'));
await db.exec(`delete from public.rate_limits`);

console.log('messages');
await ok('booking queued a message in the patient language and channel', 'admin', `select channel, lang, to_addr, message from notifications where appointment_id=${A1} and type='requested'`, r => r.rows.length === 1 && r.rows[0].channel === 'sms' && r.rows[0].lang === 'mr' && r.rows[0].to_addr === '919820011111' && r.rows[0].message.includes(R1) && r.rows[0].message.includes('केअर'));
await ok('guest message in Marathi on WhatsApp', 'admin', `select channel, lang, message from notifications where appointment_id=${GA}`, r => r.rows.length === 1 && r.rows[0].channel === 'whatsapp' && r.rows[0].message.includes('केअर') && r.rows[0].message.includes('11:00'));
await ok('front desk confirms -> confirmed message', 'rec', `update appointments set status='confirmed' where id=${A1}; select count(*)::int n from notifications where appointment_id=${A1} and type='confirmed'`, r => r.rows[0].n === 1);
await no('patients cannot read the outbox table', 'p1', `select * from notifications`, none);
await ok('patient sees own messages only', 'p1', `select * from my_notifications()`, r => r.rows.length >= 2 && r.rows.every(x => !x.message.includes('Guest')));
await no('patient cannot claim the outbox', 'p1', `select * from notifications_claim(10)`);
const c1 = await ok('sender claims a batch', 'service', `select * from notifications_claim(3)`, r => r.rows.length === 3);
await ok('a second sender gets different messages', 'service', `select * from notifications_claim(3)`, r => r.rows.every(x => !c1.rows.some(y => y.id === x.id)));
await ok('success marks sent', 'service', `select notification_result(${c1.rows[0].id}, true); select status, sent_at from notifications where id=${c1.rows[0].id}`, r => r.rows[0].status === 'sent' && r.rows[0].sent_at);
await ok('failure goes back to the queue for later', 'service', `select notification_result(${c1.rows[1].id}, false, 'provider down'); select status, last_error, send_after > now() later from notifications where id=${c1.rows[1].id}`, r => r.rows[0].status === 'queued' && r.rows[0].last_error === 'provider down' && r.rows[0].later === true);
await ok('gives up after 5 tries', 'service', `update notifications set attempts=5, status='sending' where id=${c1.rows[2].id}; select notification_result(${c1.rows[2].id}, false, 'x'); select status from notifications where id=${c1.rows[2].id}`, r => r.rows[0].status === 'failed');
await ok('reminders for tomorrow, once only', 'service', `update appointments set appt_date=${D(1)}, slot_time=null where id=(select max(id) from appointments where patient_id=(select id from patients where auth_user_id='${U.p2}')); update appointments set status='confirmed' where appt_date=${D(1)}; select enqueue_reminders(); select enqueue_reminders(); select count(*)::int n from notifications where type='reminder'`, r => r.rows[0].n === 1);
await ok('patient who chose "none" gets nothing', 'p2', `select patient_update_profile('Bilal Khan', null, null, null, 'en', 'none', false)`);
await ok('...nothing queued for them', 'rec', `update appointments set status='cancelled' where appt_date=${D(1)}; select count(*)::int n from notifications where type='cancelled'`, r => r.rows[0].n === 0);

console.log('online payment');
await no('online payment is off until switched on', 'p1', `select pay_intent(${A1})`);
await no('reception cannot switch settings', 'rec', `update settings set value=1 where key='online_pay_enabled'`, none);
await ok('admin switches online payment on', 'admin', `update settings set value=1 where key='online_pay_enabled'`);
await ok('amount comes from the doctor fee on the server', 'p1', `select pay_intent(${A1}) j`, r => r.rows[0].j.amount_paise == 50000 && r.rows[0].j.ref === R1);
await ok('guest pay intent by ref + phone', 'anon', `select pay_intent_by_ref('${GR}','9833312345') j`, r => r.rows[0].j.amount_paise == 50000);
await no('patient cannot record an order themselves', 'p1', `select online_order_record(${A1}, 'order_FAKE', 50000)`);
await no('patient cannot confirm a payment themselves', 'p1', `select online_payment_confirm('order_FAKE', 'pay_FAKE', 50000)`);
await no('anon cannot confirm a payment', 'anon', `select online_payment_confirm('order_FAKE', 'pay_FAKE', 50000)`);
await no('server refuses a changed amount', 'service', `select online_order_record(${A1}, 'order_A1', 100)`);
await ok('server records the order', 'service', `select online_order_record(${A1}, 'order_A1', 50000) id`, r => r.rows[0].id > 0);
await ok('patient now sees payment pending', 'p1', `select payment_status from my_appointments() where id=${A1}`, r => r.rows[0].payment_status === 'pending');
await no('confirm with wrong amount refused', 'service', `select online_payment_confirm('order_A1', 'pay_A1', 100)`);
await no('unknown order refused', 'service', `select online_payment_confirm('order_NOPE', 'pay_A1', 50000)`);
await ok('payment confirmed', 'service', `select online_payment_confirm('order_A1', 'pay_A1', 50000, 'upi') j`, r => r.rows[0].j.already === false);
await ok('same callback again changes nothing', 'service', `select online_payment_confirm('order_A1', 'pay_A1', 50000, 'upi') j; select count(*)::int n from notifications where type='payment_success' and appointment_id=${A1}`, r => r.rows[0].n === 1);
await no('a different payment id for a paid order is refused', 'service', `select online_payment_confirm('order_A1', 'pay_OTHER', 50000)`);
await ok('failure after success does not downgrade', 'service', `select online_payment_failed('order_A1', 'pay_X', 'late'); select status from online_payments where gateway_order_id='order_A1'`, r => r.rows[0].status === 'paid');
await ok('patient sees paid and cannot pay twice', 'p1', `select payment_status, can_pay from my_appointments() where id=${A1}`, r => r.rows[0].payment_status === 'paid' && r.rows[0].can_pay === false);
await no('second order for a paid appointment refused', 'service', `select online_order_record(${A1}, 'order_A1b', 50000)`);
await ok('webhook event handled once', 'service', `select webhook_claim('evt_1','payment.captured') a`, r => r.rows[0].a === true);
await ok('duplicate webhook is ignored', 'service', `select webhook_claim('evt_1','payment.captured') a`, r => r.rows[0].a === false);
await no('patient cannot claim webhook events', 'p1', `select webhook_claim('evt_2','x')`);
await ok('guest: paying a request confirms it', 'service', `select online_order_record(${GA}, 'order_G', 50000); select online_payment_confirm('order_G', 'pay_G', 50000, 'card'); select status::text from appointments where id=${GA}`, r => r.rows[0].status === 'confirmed');
await ok('failed payment recorded and patient told', 'service', `select online_order_record((select max(id) from appointments where patient_id=(select id from patients where auth_user_id='${U.p1}')), 'order_F', 50000); select online_payment_failed('order_F', 'pay_F', 'bank declined'); select status, fail_reason from online_payments where gateway_order_id='order_F'`, r => r.rows[0].status === 'failed' && r.rows[0].fail_reason === 'bank declined');
await no('patients cannot read the online payments table', 'p1', `select * from online_payments`, none);
await ok('cashier can see online payments', 'bill', `select count(*)::int n from online_payments`, r => r.rows[0].n === 3);

console.log('online money lands on the hospital bill');
await ok('check-in, bill made: online payment is already on it', 'rec', `update appointments set appt_date=${D(0)}, slot_time=null where id=${A1}; update appointments set status='checked_in' where id=${A1}; insert into bills(appointment_id) values (${A1}); select status, total, paid_total, payment_mode from bills where appointment_id=${A1}`, r => r.rows[0].status === 'paid' && r.rows[0].total == 500 && r.rows[0].paid_total == 500 && r.rows[0].payment_mode === 'online');
await ok('counted once only', 'bill', `select apply_online_payment(${A1}) n; select count(*)::int n from payments where bill_id=(select id from bills where appointment_id=${A1})`, r => r.rows[0].n === 1);
await ok('patient sees the payment and the receipt', 'p1', `select my_receipt((select bill_id from my_payments() where bill_id is not null limit 1)) j`, r => r.rows[0].j.paid == 500 && r.rows[0].j.items.length === 1 && r.rows[0].j.payments[0].mode === 'online');
await no('reception cannot refund', 'rec', `select online_refund_begin((select id from online_payments where gateway_order_id='order_A1'), 200)`);
await no('refund above the payment refused', 'admin', `select online_refund_begin((select id from online_payments where gateway_order_id='order_A1'), 900)`);
await ok('admin starts a part refund', 'admin', `select online_refund_begin((select id from online_payments where gateway_order_id='order_A1'), 200) j`, r => r.rows[0].j.payment_id === 'pay_A1' && r.rows[0].j.amount_paise == 20000);
await ok('refund recorded on payment and on the bill', 'admin', `select online_refund_done((select id from online_payments where gateway_order_id='order_A1'), 'rfnd_1', 200, 'visit shortened'); select o.status, o.refunded_amount, b.paid_total, b.status bs from online_payments o join bills b on b.appointment_id=o.appointment_id where o.gateway_order_id='order_A1'`, r => r.rows[0].status === 'partially_refunded' && r.rows[0].refunded_amount == 200 && r.rows[0].paid_total == 300 && r.rows[0].bs === 'partial');
await ok('same refund id again changes nothing', 'admin', `select online_refund_done((select id from online_payments where gateway_order_id='order_A1'), 'rfnd_1', 200); select refunded_amount from online_payments where gateway_order_id='order_A1'`, r => r.rows[0].refunded_amount == 200);
await ok('patient sees part refund', 'p1', `select payment_status from my_appointments() where id=${A1}`, r => r.rows[0].payment_status === 'partially_refunded');
await ok('refund seen from Razorpay marks the guest payment', 'service', `select online_refund_webhook('pay_G', 'rfnd_G', 50000, 'processed'); select status, refund_status from online_payments where gateway_order_id='order_G'`, r => r.rows[0].status === 'refunded' && r.rows[0].refund_status === 'processed');

console.log('cancel + reschedule by patient');
await db.exec(`alter table public.appointments disable trigger user; update public.appointments set created_at = now() - interval '2 days'; alter table public.appointments enable trigger user;`);
const b3 = await ok('patient books for later', 'p1', `select patient_book(1, ${D(9)}, '10:00', 'review') j`, r => r.rows[0].j.id > 0);
const A3 = b3.rows[0].j.id;
await no('ask for a taken / invalid time refused', 'p1', `select patient_request_reschedule(${A3}, ${D(2)}, '11:00')`);
await ok('asks for a free time', 'p1', `select patient_request_reschedule(${A3}, ${D(10)}, '11:30', 'work') id`, r => r.rows[0].id > 0);
await no('only one request at a time', 'p1', `select patient_request_reschedule(${A3}, ${D(11)}, '11:30')`);
await no('patient cannot approve own request', 'p1', `select decide_reschedule((select max(id) from reschedule_requests), true)`);
await no('cashier cannot approve', 'bill', `select decide_reschedule((select max(id) from reschedule_requests), true)`);
await ok('front desk approves: appointment moves, patient told', 'rec', `select decide_reschedule((select max(id) from reschedule_requests), true); select a.appt_date = ${D(10)} moved, a.slot_time::text t, (select count(*)::int from notifications n where n.appointment_id=a.id and n.type='rescheduled') n from appointments a where a.id=${A3}`, r => r.rows[0].moved === true && r.rows[0].t === '11:30:00' && r.rows[0].n === 1);
await ok('patient pays online then cancels: flagged for refund', 'service', `select online_order_record(${A3}, 'order_A3', 50000); select online_payment_confirm('order_A3', 'pay_A3', 50000)`);
await ok('patient cancels', 'p1', `select patient_cancel(${A3}); select status from my_appointments() where id=${A3}`, r => r.rows[0].status === 'cancelled');
await ok('admin sees it needs a refund', 'admin', `select needs_refund from online_payments where gateway_order_id='order_A3'`, r => r.rows[0].needs_refund === true);
await no('cannot cancel twice', 'p1', `select patient_cancel(${A3})`);
await no('cannot cancel a visit already checked in', 'p1', `select patient_cancel(${A1})`);
await ok('slot is free again after cancel', 'anon', `select free from doctor_slots(1, ${D(10)}) where slot='11:30'`, r => r.rows[0].free === true);

console.log('front desk joins a login to an old record');
await ok('walk-in record exists', 'rec', `insert into patients(full_name, phone) values ('Chitra Old','9811100000') returning id`);
await no('patient cannot link themselves', 'p2', `select link_patient_account((select id from patients where phone='9811100000'), 'bilal@x.com')`);
await no('cannot link a staff email', 'rec', `select link_patient_account((select id from patients where phone='9811100000'), 'bill@x.com')`);
await ok('front desk links after checking identity', 'rec', `select link_patient_account((select id from patients where phone='9811100000'), 'Bilal@x.com')`);
await ok('login now opens the old record', 'p2', `select my_profile() p`, r => r.rows[0].p.full_name === 'Chitra Old');

console.log('content, FAQs, languages');
await ok('anon reads active FAQs in Marathi', 'anon', `select count(*)::int n from chatbot_faqs where language='mr'`, r => r.rows[0].n === 9);
await ok('anon reads speciality names in Hindi', 'anon', `select count(*)::int n from speciality_i18n where language='hi'`, r => r.rows[0].n === 17);
await ok('every doctor has a speciality id', 'anon', `select count(*)::int n from doctors where speciality_id is null`, r => r.rows[0].n === 0);
await no('anon cannot add a FAQ', 'anon', `insert into chatbot_faqs(question, answer) values ('q?','answer')`);
await no('reception cannot add a FAQ', 'rec', `insert into chatbot_faqs(question, answer) values ('q?','answer')`);
await ok('marketing adds a FAQ', 'mkt', `insert into chatbot_faqs(question, answer) values ('Is parking available?','Please call the hospital to check.') returning id`);
await ok('marketing hides a FAQ; anon no longer sees it', 'mkt', `update chatbot_faqs set is_active=false where question like 'Is parking%'`);
await ok('...hidden from the public', 'anon', `select count(*)::int n from chatbot_faqs where question like 'Is parking%'`, r => r.rows[0].n === 0);
await ok('unpublished content hidden from the public', 'mkt', `insert into website_content(section, title, content, language) values ('banner_home','Draft','Draft text','en')`);
await ok('...anon cannot see the draft', 'anon', `select count(*)::int n from website_content where section='banner_home'`, r => r.rows[0].n === 0);
await no('anon cannot read message templates', 'anon', `select * from message_templates`, none);
await no('patients cannot call the chatbot knowledge function', 'p1', `select chat_knowledge('en')`);
await ok('chatbot knowledge: public facts only', 'service', `select chat_knowledge('mr') j`, r => { const j = r.rows[0].j; const s = JSON.stringify(j);
  return j.doctors.length === 27 && j.faqs.length === 9 && j.hospital.info_emergency.includes('24') && !s.includes('9820011111') && !s.includes('Asha') && !s.includes('payout') && !('fee' in j.doctors[0]); });
await ok('new doctor with a new speciality gets it created', 'admin', `insert into doctors(name, speciality) values ('Dr. New','Ophthalmology') returning speciality_id`, r => r.rows[0].speciality_id > 17);
await ok('changing speciality id updates the text the website reads', 'admin', `update doctors set speciality_id=(select id from specialities where name='ENT') where name='Dr. New' returning speciality`, r => r.rows[0].speciality === 'ENT');
await no('the public cannot read doctor payout shares', 'anon', `select payout_pct from doctors`);
await no('a signed-in patient cannot read doctor payout shares', 'p1', `select payout_pct from doctors`);
await no('reception cannot read doctor payout shares', 'rec', `select * from doctors_admin()`, none);
await ok('admin reads the full doctor list', 'admin', `select count(*)::int n, max(payout_pct) m from doctors_admin()`, r => r.rows[0].n === 28 && r.rows[0].m !== undefined);
await ok('the public still reads names, timings and fees', 'anon', `select id, name, speciality, timing, qualification, fee from doctors where active`, r => r.rows.length >= 27);
await ok('admin can still change a fee', 'admin', `update doctors set fee = 600, payout_pct = 40 where id = 2`);
await ok('activity log has the online payment and refund', 'admin', `select count(*)::int n from activity_log where entity in ('online_payments','online_refunds','reschedule_requests')`, r => r.rows[0].n >= 6);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
