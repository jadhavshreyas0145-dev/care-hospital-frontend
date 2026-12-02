import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

const db = new PGlite();
const schema = fs.readFileSync(process.argv[2], 'utf8');

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
await db.exec(schema);

const U = { admin: '00000000-0000-0000-0000-00000000000a', rec: '00000000-0000-0000-0000-00000000000b',
  doc: '00000000-0000-0000-0000-00000000000c', bill: '00000000-0000-0000-0000-00000000000d',
  pend: '00000000-0000-0000-0000-00000000000e', doc2: '00000000-0000-0000-0000-00000000000f' };
await db.exec(`
  insert into auth.users values
   ('${U.admin}','JadhavShreyas0145@gmail.com','{"full_name":"Admin"}'),
   ('${U.rec}','rec@x.com','{"full_name":"Reception"}'),
   ('${U.doc}','doc@x.com','{"full_name":"Doctor One"}'),
   ('${U.bill}','bill@x.com','{"full_name":"Cashier"}'),
   ('${U.pend}','pend@x.com','{"full_name":"Pending"}'),
   ('${U.doc2}','doc2@x.com','{"full_name":"Doctor Two"}');
`);

let pass = 0, fail = 0;
async function as(who, sql) {
  const role = who === 'anon' ? 'anon' : 'authenticated';
  const sub = who === 'anon' ? '' : U[who];
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${sub}',false); set role ${role};`);
  try { const rs = await db.exec(sql); return rs[rs.length - 1]; } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`); }
}
async function ok(name, who, sql, check) {
  try { const r = await as(who, sql); if (check && !check(r)) throw new Error('check failed: ' + JSON.stringify(r.rows).slice(0, 300));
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

console.log('signup + roles');
await ok('listed email becomes admin, others pending', 'admin', `select role::text from staff order by email`, r => r.rows.length === 6 && r.rows.filter(x => x.role === 'admin').length === 1);
await no('pending user cannot self-promote', 'pend', `update staff set role='admin' where id='${U.pend}'`, none);
await no('reception cannot change roles', 'rec', `update staff set role='admin' where id='${U.rec}'`, none);
await ok('admin assigns roles', 'admin', `update staff set role='reception' where id='${U.rec}';`);
await ok('admin assigns doctor', 'admin', `update staff set role='doctor', doctor_id=1 where id='${U.doc}'`);
await ok('admin assigns doctor2', 'admin', `update staff set role='doctor', doctor_id=2 where id='${U.doc2}'`);
await ok('admin assigns billing', 'admin', `update staff set role='billing' where id='${U.bill}'`);

console.log('public website');
await ok('anon sees doctors', 'anon', `select count(*)::int c from doctors`, r => r.rows[0].c === 27);
await no('anon cannot read patients', 'anon', `select * from patients`, none);
await no('anon cannot read appointments', 'anon', `select * from appointments`, none);
await no('anon cannot read staff', 'anon', `select * from staff`, none);
await no('anon cannot insert appointment directly', 'anon', `insert into appointments(patient_id,doctor_id) values (1,1)`);
await ok('anon books via form', 'anon', `select book_appointment('  Ravi   Kumar ','+91 98200 12345',34,'M',1,(now() at time zone 'Asia/Kolkata')::date,'fever') id`, r => r.rows[0].id == 1);
await no('bad phone rejected', 'anon', `select book_appointment('Ravi','12345',34,'M',1,(now() at time zone 'Asia/Kolkata')::date,'x')`);
await no('past date rejected', 'anon', `select book_appointment('Ravi K','9820012345',34,'M',1,current_date-3,'x')`);
await ok('booking 2', 'anon', `select book_appointment('Ravi Kumar','9820012345',34,'M',2,(now() at time zone 'Asia/Kolkata')::date,'x')`);
await ok('booking 3', 'anon', `select book_appointment('Ravi Kumar','9820012345',34,'M',2,(now() at time zone 'Asia/Kolkata')::date,'x')`);
await no('4th booking same phone rate limited', 'anon', `select book_appointment('Ravi Kumar','9820012345',34,'M',2,(now() at time zone 'Asia/Kolkata')::date,'x')`);
await ok('patient reused, not duplicated', 'admin', `select count(*)::int c from patients`, r => r.rows[0].c === 1);
await no('pending staff sees nothing', 'pend', `select id from appointments`, none);

console.log('flow: appointment -> check-in -> consult -> bill -> check-out');
await ok('reception sees request', 'rec', `select status::text from appointments where id=1`, r => r.rows[0].status === 'requested');
await no('cannot skip to checked_in from requested', 'rec', `update appointments set status='checked_in' where id=1`);
await ok('reception confirms', 'rec', `update appointments set status='confirmed' where id=1 returning confirmed_at`, r => r.rows[0].confirmed_at);
await no('doctor cannot check in', 'doc', `update appointments set status='checked_in' where id=1`);
await no('bill before check-in blocked', 'rec', `insert into bills(appointment_id, patient_id) values (1,1)`);
await ok('reception checks in, token 1', 'rec', `update appointments set status='checked_in' where id=1 returning token_no, checked_in_at`, r => r.rows[0].token_no === 1 && r.rows[0].checked_in_at);
await no('timestamp cannot be faked', 'rec', `update appointments set checked_in_at = now() - interval '5 hours', notes='x' where id=1 returning (checked_in_at < now() - interval '1 hour') t`, r => r.rows[0].t === true);
await ok('doctor sees only own appointments', 'doc', `select id from appointments`, r => r.rows.length === 1 && r.rows[0].id == 1);
await ok('doctor sees own patient', 'doc', `select id from patients`, r => r.rows.length === 1);
await no('other doctor cannot update', 'doc2', `update appointments set status='in_consultation' where id=1`, none);
await no('doctor cannot see bills', 'doc', `select * from bills`, none);
await ok('doctor starts consult', 'doc', `update appointments set status='in_consultation' where id=1 returning consult_start_at`, r => r.rows[0].consult_start_at);
await no('cashier cannot mark consult done', 'bill', `update appointments set status='completed' where id=1`);
await ok('doctor completes with notes', 'doc', `update appointments set status='completed', notes='viral fever' where id=1 returning consult_end_at`, r => r.rows[0].consult_end_at);
await no('check-out without bill blocked', 'rec', `update appointments set status='checked_out' where id=1`);
await ok('cashier creates bill', 'bill', `insert into bills(appointment_id, patient_id) values (1, 999) returning bill_no, patient_id, status`, r => r.rows[0].patient_id == 1 && r.rows[0].bill_no.startsWith('CMH-'));
await no('payment with no items blocked', 'bill', `insert into payments(bill_id, amount, mode) values ((select id from bills where appointment_id=1), 100, 'cash')`);
await no('status cannot be typed as paid', 'bill', `update bills set status='paid', payment_mode='cash' where appointment_id=1 returning status`, r => r.rows[0].status === 'paid');
await ok('add items', 'bill', `insert into bill_items(bill_id, description, qty, rate) select b.id, v.d, v.q, v.r from bills b, (values ('Consultation',1,500),('Injection',2,150)) v(d,q,r) where b.appointment_id=1`);
await ok('subtotal auto', 'bill', `select subtotal::float s, total::float t from bills where appointment_id=1`, r => r.rows[0].s === 800 && r.rows[0].t === 800);
await no('subtotal cannot be faked', 'bill', `update bills set subtotal=1 where appointment_id=1 returning subtotal::float s`, r => r.rows[0].s === 1);
await no('discount over total blocked', 'bill', `update bills set discount=900 where appointment_id=1`);
await no('discount above 20% needs admin', 'bill', `update bills set discount=300 where appointment_id=1`);
await no('overpayment blocked', 'bill', `insert into payments(bill_id, amount, mode) values ((select id from bills where appointment_id=1), 5000, 'cash')`);
await no('check-out with unpaid bill blocked', 'bill', `update appointments set status='checked_out' where id=1`);
await ok('discount within limit', 'bill', `update bills set discount=50 where appointment_id=1`);
await ok('part payment', 'bill', `insert into payments(bill_id, amount, mode) values ((select id from bills where appointment_id=1), 300, 'cash'); select status, due::float d, paid_total::float p from bills where appointment_id=1`, r => r.rows[0].status === 'partial' && r.rows[0].d === 450 && r.rows[0].p === 300);
await no('cashier cannot check out with dues', 'bill', `update appointments set status='checked_out' where id=1`);
await no('cashier cannot refund', 'bill', `insert into payments(bill_id, kind, amount, mode) values ((select id from bills where appointment_id=1), 'refund', 100, 'cash')`);
await no('payment rows cannot be edited', 'bill', `update payments set amount = 1`);
await no('payment rows cannot be deleted', 'admin', `delete from payments`);
await ok('balance paid', 'bill', `insert into payments(bill_id, amount, mode) values ((select id from bills where appointment_id=1), 450, 'upi'); select status, total::float t, due::float d, paid_at, paid_by, payment_mode from bills where appointment_id=1`, r => r.rows[0].status === 'paid' && r.rows[0].t === 750 && r.rows[0].d === 0 && r.rows[0].paid_by === U.bill && r.rows[0].payment_mode === 'upi');
await no('paid bill locked for cashier', 'bill', `update bills set discount=700 where appointment_id=1`);
await no('paid bill items locked', 'bill', `delete from bill_items where bill_id=(select id from bills where appointment_id=1)`);
await no('cashier cannot edit appointment fields', 'bill', `update appointments set notes='hack' where id=1`);
await ok('cashier checks out', 'bill', `update appointments set status='checked_out' where id=1 returning checked_out_at`, r => r.rows[0].checked_out_at);
await no('closed visit cannot reopen', 'rec', `update appointments set status='confirmed' where id=1`);

console.log('privacy, scheduling, price list');
await no('nobody can read reason/notes straight from the table', 'rec', `select reason, notes from appointments`);
await no('cashier cannot read reason/notes via function', 'bill', `select * from clinical_notes(array[1]::bigint[])`, r => r.rows.length > 0);
await ok('reception gets reason but not notes', 'rec', `select reason, notes from clinical_notes(array[1]::bigint[])`, r => r.rows[0].reason === 'fever' && r.rows[0].notes === null);
await ok('own doctor gets notes', 'doc', `select notes from clinical_notes(array[1]::bigint[])`, r => r.rows[0].notes === 'viral fever');
await no('other doctor gets nothing', 'doc2', `select * from clinical_notes(array[1]::bigint[])`, r => r.rows.length > 0);
await no('reception cannot write clinical notes', 'rec', `update appointments set notes='x' where id=2`);
await ok('admin makes marketing user', 'admin', `update staff set role='marketing' where id='${U.pend}'`);
await no('marketing cannot read patients', 'pend', `select id from patients`, none);
await no('marketing cannot read appointments', 'pend', `select id from appointments`, none);
await ok('marketing gets numbers only', 'pend', `select * from marketing_summary(current_date - 1, current_date + 1)`, r => r.rows.length >= 1 && !('full_name' in r.rows[0]));
await no('reception gets no marketing summary', 'rec', `select * from marketing_summary(current_date - 1, current_date + 1)`, r => r.rows.length > 0);
await ok('reception reschedules a confirmed visit', 'rec', `update appointments set status='confirmed' where id=2; update appointments set appt_date = appt_date + 1, appt_time='5 pm' where id=2`);
await no('doctor cannot reschedule', 'doc2', `update appointments set appt_date = appt_date + 2 where id=2`);
await no('no reschedule after check-out', 'rec', `update appointments set appt_date = appt_date + 1 where id=1`);
await ok('admin sets leave + capacity + fee', 'admin', `insert into doctor_leave(doctor_id, from_date, to_date) values (3, current_date, current_date + 40); update doctors set daily_capacity = 1, fee = 400 where id = 4`);
await no('reception cannot add leave', 'rec', `insert into doctor_leave(doctor_id, from_date, to_date) values (5, current_date, current_date)`);
await no('website booking blocked on leave', 'anon', `select book_appointment('Leave Test','9811100001',30,'F',3,(now() at time zone 'Asia/Kolkata')::date,'x')`);
await ok('booking fills capacity', 'anon', `select book_appointment('Cap One','9811100002',30,'F',4,(now() at time zone 'Asia/Kolkata')::date + 2,'x', true, 'google')`);
await no('second booking over capacity blocked', 'anon', `select book_appointment('Cap Two','9811100003',30,'F',4,(now() at time zone 'Asia/Kolkata')::date + 2,'x')`);
await ok('consent recorded', 'admin', `select comm_consent, consent_at from patients where phone='9811100002'`, r => r.rows[0].comm_consent === true && r.rows[0].consent_at);
await ok('sitting days enforced', 'admin', `insert into doctor_sessions(doctor_id, weekday, start_time, end_time) values (5, (extract(dow from current_date)::int + 3) % 7, '10:00', '12:00')`);
await no('booking on a non-sitting day blocked', 'anon', `select book_appointment('Day Test','9811100004',30,'F',5,(now() at time zone 'Asia/Kolkata')::date,'x')`);
await no('reception cannot change price list', 'rec', `update services set rate = 1 where name='ECG'`, none);
await ok('admin sets a rate', 'admin', `update services set rate = 300 where name='ECG'`);
await ok('fee auto-added to a new bill', 'rec', `update appointments set status='confirmed' where id=(select max(id) from appointments where doctor_id=4);
   update appointments set status='checked_in', priority=1 where id=(select max(id) from appointments where doctor_id=4);
   insert into bills(appointment_id, patient_id) select max(id), 1 from appointments where doctor_id=4;`);
await ok('bill starts with the consultation fee', 'rec', `select subtotal::float s from bills where appointment_id=(select max(id) from appointments where doctor_id=4)`, r => r.rows[0].s === 400);
await ok('export is logged', 'bill', `select log_event('export', 'bills 2026-11-27')`);

console.log('time slots, double booking, payment retry');
const dow = (await db.query(`select extract(dow from ((now() at time zone 'Asia/Kolkata')::date + 5))::int d`)).rows[0].d;
await ok('admin sets slots for doctor 6', 'admin', `insert into doctor_sessions(doctor_id, weekday, start_time, end_time, slot_minutes) values (6, ${dow}, '10:00', '11:00', 20)`);
await ok('public sees 3 free slots, no names', 'anon', `select * from doctor_slots(6, (now() at time zone 'Asia/Kolkata')::date + 5)`, r => r.rows.length === 3 && r.rows.every(x => x.free === true) && Object.keys(r.rows[0]).length === 2);
await ok('slot booked online', 'anon', `select book_appointment('Slot One','9822200001',30,'F',6,(now() at time zone 'Asia/Kolkata')::date + 5,'x', false, null, '10:20')`);
await no('same slot cannot be booked twice (website)', 'anon', `select book_appointment('Slot Two','9822200002',30,'F',6,(now() at time zone 'Asia/Kolkata')::date + 5,'x', false, null, '10:20')`);
await no('same slot cannot be booked twice (front desk)', 'rec', `insert into appointments(patient_id, doctor_id, appt_date, slot_time, status) values (1, 6, (now() at time zone 'Asia/Kolkata')::date + 5, '10:20', 'confirmed')`);
await no('slot outside sitting hours refused', 'anon', `select book_appointment('Slot Three','9822200003',30,'F',6,(now() at time zone 'Asia/Kolkata')::date + 5,'x', false, null, '15:00')`);
await ok('slot shows as taken; time text filled', 'admin', `select (select free from doctor_slots(6, (now() at time zone 'Asia/Kolkata')::date + 5) where slot = '10:20') f, (select appt_time from appointments where slot_time = '10:20') t`, r => r.rows[0].f === false && r.rows[0].t === '10:20 am');
await ok('cancelling frees the slot', 'rec', `update appointments set status='cancelled' where slot_time='10:20'; select free from doctor_slots(6, (now() at time zone 'Asia/Kolkata')::date + 5) where slot = '10:20'`, r => r.rows[0].free === true);
await no('second bill for the same visit blocked', 'bill', `insert into bills(appointment_id, patient_id) values (1, 1)`);
await no('payment retry on a paid bill is refused', 'bill', `insert into payments(bill_id, amount, mode) values ((select id from bills where appointment_id=1), 450, 'upi')`);
await ok('paid bill still shows the first payment', 'admin', `select payment_mode, total::float t from bills where appointment_id=1`, r => r.rows[0].payment_mode === 'upi' && r.rows[0].t === 750);

console.log('attendance, tasks, campaigns');
await ok('reception clocks in', 'rec', `select clock_in()`);
await ok('clocking in twice keeps one row', 'rec', `select clock_in(); select count(*)::int c from attendance`, r => r.rows[0].c === 1);
await no('attendance time cannot be typed', 'rec', `insert into attendance(staff_id, work_date, in_at) values ('${U.rec}', current_date - 1, now() - interval '9 hours')`);
await no('attendance cannot be edited', 'rec', `update attendance set in_at = now() - interval '3 hours'`);
await no('cashier cannot see reception attendance', 'bill', `select * from attendance`, none);
await ok('clock out', 'rec', `select clock_out(); select out_at from attendance`, r => r.rows[0].out_at);
await ok('admin gives a task', 'admin', `insert into tasks(title, assigned_to, due_date) values ('Call back yesterday''s online requests', '${U.rec}', current_date)`);
await no('reception cannot give tasks', 'rec', `insert into tasks(title, assigned_to) values ('x', '${U.bill}')`);
await no('cashier cannot see reception task', 'bill', `select * from tasks`, none);
await no('assignee cannot rewrite the task', 'rec', `update tasks set title='easy' where id=1`);
await ok('assignee marks done', 'rec', `update tasks set status='done' where id=1 returning done_at`, r => r.rows[0].done_at);
await ok('marketing adds a campaign', 'pend', `insert into campaigns(name, channel, spend, from_date, to_date) values ('Google search Nov', 'google', 6000, current_date - 9, current_date + 20)`);
await no('reception cannot see campaigns', 'rec', `select * from campaigns`, none);
await ok('cost per visit by channel', 'pend', `select * from marketing_channels(current_date - 9, current_date + 20)`, r => { const g = r.rows.find(x => x.channel === 'google'); return g && Number(g.spend) === 6000 && Number(g.bookings) >= 1; });
await ok('spend is pro-rated to the period', 'pend', `select spend::float s from marketing_channels(current_date - 9, current_date + 5) where channel='google'`, r => r.rows[0].s === 3000);

console.log('refunds, shift closing, expenses, owner dashboard');
await ok('cashier opens shift', 'rec', `select open_shift(); select open_shift(); select count(*)::int c from cash_shifts`, r => r.rows[0].c === 1);
await ok('reception takes a part payment in the shift', 'rec', `insert into payments(bill_id, amount, mode) select id, 150, 'cash' from bills where appointment_id=(select max(id) from appointments where doctor_id=4)`);
await ok('reception takes UPI too', 'rec', `insert into payments(bill_id, amount, mode) select id, 250, 'upi' from bills where appointment_id=(select max(id) from appointments where doctor_id=4)`);
await ok('shift closes with expected totals and shortage', 'rec', `select expected_cash::float c, expected_upi::float u, diff::float d, closed_at from close_shift(140, 'ten short')`, r => r.rows[0].c === 150 && r.rows[0].u === 250 && r.rows[0].d === -10 && r.rows[0].closed_at);
await no('closing again fails', 'rec', `select close_shift(0)`);
await no('cashier cannot see another shift', 'bill', `select * from cash_shifts`, none);
await ok('admin refunds part of a paid bill', 'admin', `insert into payments(bill_id, kind, amount, mode, note) values ((select id from bills where appointment_id=1), 'refund', 200, 'cash', 'test not done'); select status, paid_total::float p, due::float d from bills where appointment_id=1`, r => r.rows[0].status === 'partial' && r.rows[0].p === 550 && r.rows[0].d === 200);
await no('refund above paid amount blocked', 'admin', `insert into payments(bill_id, kind, amount, mode) values ((select id from bills where appointment_id=1), 'refund', 9000, 'cash')`);
await ok('reception enters an expense (waits for approval)', 'rec', `insert into expenses(category, amount, note) values ('supplies', 500, 'gloves') returning approved`, r => r.rows[0].approved === false);
await no('reception cannot approve it', 'rec', `update expenses set approved = true`, none);
await no('cashier cannot see reception expense', 'bill', `select * from expenses`, none);
await ok('admin approves', 'admin', `update expenses set approved = true returning approved_by`, r => r.rows[0].approved_by === U.admin);
await ok('admin sets payout share', 'admin', `update doctors set payout_pct = 60 where id = 1`);
await ok('doctor payout from money collected', 'admin', `select collected::float c, payout::float p from doctor_payouts(current_date - 1, current_date + 1) where doctor_id = 1`, r => r.rows[0].c === 550 && r.rows[0].p === 330);
await no('cashier cannot see payouts', 'bill', `select * from doctor_payouts(current_date - 1, current_date + 1)`, r => r.rows.length > 0);
await ok('owner summary', 'admin', `select owner_summary(current_date - 1, current_date + 1) j`, r => { const j = r.rows[0].j; return Number(j.collected) === 950 && Number(j.expenses) === 500 && Number(j.revenue) === 1150 && Number(j.dues_all) === 200 && j.by_doctor.length >= 2 && Number(j.by_mode.cash) === 250; });
await ok('owner summary filtered by doctor hides expenses', 'admin', `select owner_summary(current_date - 1, current_date + 1, 1) j`, r => Number(r.rows[0].j.collected) === 550 && r.rows[0].j.has_expenses === false);
await no('reception cannot open owner summary', 'rec', `select owner_summary(current_date - 1, current_date + 1)`);
await ok('admin checks out a patient with dues', 'admin', `update appointments set status='in_consultation' where id=(select max(id) from appointments where doctor_id=4); update appointments set status='completed' where id=(select max(id) from appointments where doctor_id=4); update appointments set status='checked_out' where id=(select max(id) from appointments where doctor_id=4) returning checked_out_at`, r => r.rows[0].checked_out_at);

console.log('admission, beds, room charges, discharge');
await ok('front desk can mark consult done (hospital decision)', 'rec', `insert into appointments(patient_id, doctor_id, source, status) values (1, 2, 'walk_in', 'confirmed'); update appointments set status='checked_in' where id=(select max(id) from appointments); update appointments set status='in_consultation' where id=(select max(id) from appointments); update appointments set status='completed' where id=(select max(id) from appointments) returning consult_end_at`, r => r.rows[0].consult_end_at);
await ok('16 assumed beds seeded', 'rec', `select count(*)::int c from beds`, r => r.rows[0].c === 16);
await no('cashier cannot admit', 'bill', `select admit_patient(1, 1, 1)`);
await ok('front desk admits patient 1 to G1', 'rec', `select admit_patient(1, 1, 1) id`, r => r.rows[0].id == 1);
await no('same bed cannot take a second patient', 'rec', `select admit_patient((select id from patients where phone='9811100002'), 1, 1)`);
await no('same patient cannot be admitted twice', 'rec', `select admit_patient(1, 1, 2)`);
await no('admissions cannot be typed in directly', 'rec', `insert into admissions(patient_id, doctor_id, bed_id) values (1,1,5)`);
await ok('doctor sees own admitted patient, other doctor does not', 'doc', `select count(*)::int c from admissions`, r => r.rows[0].c === 1);
await no('other doctor sees no admissions', 'doc2', `select * from admissions`, none);
await ok('advance taken before any charges', 'bill', `insert into payments(bill_id, amount, mode) select id, 5000, 'cash' from bills where admission_id=1; select status, paid_total::float p from bills where admission_id=1`, r => r.rows[0].status === 'partial' && r.rows[0].p === 5000);
await ok('items can still be added after the advance', 'bill', `insert into bill_items(bill_id, description, qty, rate) select id, 'Medicines', 1, 800 from bills where admission_id=1`);
await ok('bill stays open while admitted even if advance covers it', 'bill', `select status from bills where admission_id=1`, r => r.rows[0].status === 'partial');
await ok('moved to private room', 'rec', `select transfer_bed(1, 11)`);
await ok('second patient admitted to P2', 'rec', `select admit_patient((select id from patients where phone='9811100002'), 1, 12)`);
await no('moving into a taken bed fails', 'rec', `select transfer_bed(1, 12)`);
await ok('room charges: 1 day general + 1 day private', 'bill', `select room_charges(1); select subtotal::float s from bills where admission_id=1`, r => r.rows[0].s === 800 + 1000 + 2500);
await ok('running it again does not double the charges', 'bill', `select room_charges(1); select subtotal::float s from bills where admission_id=1`, r => r.rows[0].s === 4300);
await no('cashier cannot discharge', 'bill', `select discharge_patient(1)`);
await ok('discharge with advance credit', 'rec', `select discharge_patient(1) j`, r => Number(r.rows[0].j.total) === 4300 && Number(r.rows[0].j.credit) === 700 && Number(r.rows[0].j.due) === 0);
await ok('bill closed, bed free', 'rec', `select (select status from bills where admission_id=1) st, (select status from admissions where id=1) a, (select count(*)::int from admissions where bed_id=11 and status='admitted') n`, r => r.rows[0].st === 'paid' && r.rows[0].a === 'discharged' && r.rows[0].n === 0);
await no('closed IPD bill items locked', 'bill', `insert into bill_items(bill_id, description, qty, rate) select id, 'Late item', 1, 100 from bills where admission_id=1`);
await ok('admin refunds the extra advance', 'admin', `insert into payments(bill_id, kind, amount, mode, note) select id, 'refund', 700, 'cash', 'advance balance' from bills where admission_id=1; select paid_total::float p, status from bills where admission_id=1`, r => r.rows[0].p === 4300 && r.rows[0].status === 'paid');
await no('front desk cannot discharge with dues', 'rec', `select discharge_patient((select max(id) from admissions))`);
await ok('still admitted after the refused discharge', 'rec', `select status from admissions where id=(select max(id) from admissions)`, r => r.rows[0].status === 'admitted');
await ok('admin approves discharge with dues', 'admin', `select discharge_patient((select max(id) from admissions)) j`, r => Number(r.rows[0].j.due) === 2500);
await ok('owner summary counts IPD money', 'admin', `select owner_summary(current_date - 1, current_date + 1) j`, r => Number(r.rows[0].j.collected) === 950 + 4300 && Number(r.rows[0].j.admitted_now) === 0 && Number(r.rows[0].j.beds) === 16);

console.log('enquiries, camps');
await ok('website callback request', 'anon', `select submit_enquiry('Asha Rane', '98333 00011', 'knee pain', true)`);
await no('anon cannot read enquiries', 'anon', `select * from leads`);
await ok('marketing adds a camp + registration', 'pend', `insert into camps(name, camp_date, location) values ('Free BP camp', current_date + 7, 'Chirag Nagar'); insert into leads(full_name, phone, source, camp_id, consent) values ('Camp Person', '9844400001', 'camp', 1, false)`);
await no('no callback date without consent', 'pend', `update leads set callback_date = current_date + 1 where phone='9844400001'`);
await ok('callback date with consent', 'pend', `update leads set callback_date = current_date + 1, status='follow_up', assigned_to='${U.rec}' where phone='9833300011'`);
await no('cannot mark booked by hand', 'pend', `update leads set status='booked' where phone='9833300011'`);
await no('marketing cannot convert to appointment', 'pend', `select convert_lead((select id from leads where phone='9833300011'), 1, current_date + 1)`);
await no('cashier cannot see enquiries', 'bill', `select * from leads`, none);
await ok('front desk books it', 'rec', `select convert_lead((select id from leads where phone='9833300011'), 1, current_date + 1) id`, r => r.rows[0].id > 0);
await ok('enquiry linked, patient created once', 'admin', `select l.status, l.appointment_id, (select count(*)::int from patients where phone='9833300011') n, (select comm_consent from patients where phone='9833300011') c from leads l where l.phone='9833300011'`, r => r.rows[0].status === 'booked' && r.rows[0].appointment_id && r.rows[0].n === 1 && r.rows[0].c === true);
await no('cannot book the same enquiry twice', 'rec', `select convert_lead((select id from leads where phone='9833300011'), 1, current_date + 2)`);
await ok('existing patient is reused, not copied', 'rec', `insert into leads(full_name, phone, source) values ('ravi kumar', '9820012345', 'referral'); select convert_lead((select max(id) from leads), 1, current_date + 3); select count(*)::int n from patients where phone='9820012345'`, r => r.rows[0].n === 1);
await ok('channel numbers include enquiries', 'pend', `select channel, enquiries::int e from marketing_channels(current_date - 1, current_date + 1)`, r => r.rows.some(x => x.channel === 'website' && x.e === 1) && r.rows.some(x => x.channel === 'camp' && x.e === 1));

console.log('walk-in + activity log');
await ok('reception adds walk-in patient', 'rec', `insert into patients(full_name, phone, age, gender) values ('Sana Shaikh','9999900000',28,'F') returning id, created_by`, r => r.rows[0].created_by === U.rec);
await ok('reception books walk-in', 'rec', `insert into appointments(patient_id, doctor_id, source, status) values ((select id from patients where phone='9999900000'),1,'walk_in','confirmed') returning id, confirmed_at, created_by`, r => r.rows[0].created_by === U.rec && r.rows[0].confirmed_at);
await ok('token increments', 'rec', `update appointments set status='checked_in' where id=(select max(id) from appointments where doctor_id=1) returning token_no`, r => r.rows[0].token_no === 2);
await no('doctor cannot create appointment', 'doc', `insert into appointments(patient_id, doctor_id) values (1,1)`);
await no('reception cannot read activity log', 'rec', `select * from activity_log`, none);
await no('admin cannot edit activity log', 'admin', `update activity_log set staff_name='x'`, none);
await no('admin cannot delete activity log', 'admin', `delete from activity_log`, none);
await ok('login event', 'rec', `select log_event('login')`);
await ok('admin summary (full range)', 'admin', `select * from activity_summary(now() - interval '1 day', now() + interval '1 day')`, r => r.rows.length >= 4 && r.rows.some(x => x.staff_name === 'Cashier' && x.paid == 1 && x.checkout == 1));
await no('reception gets no summary', 'rec', `select * from activity_summary(now() - interval '1 day', now() + interval '1 day')`, r => r.rows.length > 0);
const log = await ok('admin reads log', 'admin', `select staff_name, entity, summary from activity_log order by id`, r => r.rows.length > 15);
for (const x of log.rows.filter(x => x.entity === 'appointments' || x.entity === 'bills' || x.entity === 'session')) console.log('      ', x.staff_name.padEnd(17), x.entity.padEnd(13), x.summary);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
