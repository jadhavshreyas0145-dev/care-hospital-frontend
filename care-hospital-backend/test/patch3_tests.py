def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)

p = 'test/test.mjs'; t = open(p, encoding='utf-8').read()
BILL1 = "(select id from bills where appointment_id=1)"

t = rep(t, "await no('pay with no items blocked', 'bill', `update bills set status='paid', payment_mode='cash' where appointment_id=1`);",
        "await no('payment with no items blocked', 'bill', `insert into payments(bill_id, amount, mode) values (" + BILL1 + ", 100, 'cash')`);\nawait no('status cannot be typed as paid', 'bill', `update bills set status='paid', payment_mode='cash' where appointment_id=1 returning status`, r => r.rows[0].status === 'paid');")
t = rep(t, "await no('pay without mode blocked', 'bill', `update bills set status='paid' where appointment_id=1`);",
        "await no('discount above 20% needs admin', 'bill', `update bills set discount=300 where appointment_id=1`);\nawait no('overpayment blocked', 'bill', `insert into payments(bill_id, amount, mode) values (" + BILL1 + ", 5000, 'cash')`);")
old = t[t.index("await ok('pay', 'bill',"):t.index("await no('paid bill locked for cashier'")]
new = ("await ok('discount within limit', 'bill', `update bills set discount=50 where appointment_id=1`);\n"
       "await ok('part payment', 'bill', `insert into payments(bill_id, amount, mode) values (" + BILL1 + ", 300, 'cash'); select status, due::float d, paid_total::float p from bills where appointment_id=1`, r => r.rows[0].status === 'partial' && r.rows[0].d === 450 && r.rows[0].p === 300);\n"
       "await no('cashier cannot check out with dues', 'bill', `update appointments set status='checked_out' where id=1`);\n"
       "await no('cashier cannot refund', 'bill', `insert into payments(bill_id, kind, amount, mode) values (" + BILL1 + ", 'refund', 100, 'cash')`);\n"
       "await no('payment rows cannot be edited', 'bill', `update payments set amount = 1`);\n"
       "await no('payment rows cannot be deleted', 'admin', `delete from payments`);\n"
       "await ok('balance paid', 'bill', `insert into payments(bill_id, amount, mode) values (" + BILL1 + ", 450, 'upi'); select status, total::float t, due::float d, paid_at, paid_by, payment_mode from bills where appointment_id=1`, r => r.rows[0].status === 'paid' && r.rows[0].t === 750 && r.rows[0].d === 0 && r.rows[0].paid_by === U.bill && r.rows[0].payment_mode === 'upi');\n")
t = t.replace(old, new)
t = rep(t, "await no('payment retry on a paid bill does nothing new', 'bill', `update bills set status='paid', payment_mode='cash' where appointment_id=1`);",
        "await no('payment retry on a paid bill is refused', 'bill', `insert into payments(bill_id, amount, mode) values (" + BILL1 + ", 450, 'upi')`);")

t = rep(t, "console.log('walk-in + activity log');", """console.log('refunds, shift closing, expenses, owner dashboard');
await ok('cashier opens shift', 'rec', `select open_shift(); select open_shift(); select count(*)::int c from cash_shifts`, r => r.rows[0].c === 1);
await ok('reception takes a part payment in the shift', 'rec', `insert into payments(bill_id, amount, mode) select id, 150, 'cash' from bills where appointment_id=(select max(id) from appointments where doctor_id=4)`);
await ok('reception takes UPI too', 'rec', `insert into payments(bill_id, amount, mode) select id, 250, 'upi' from bills where appointment_id=(select max(id) from appointments where doctor_id=4)`);
await ok('shift closes with expected totals and shortage', 'rec', `select expected_cash::float c, expected_upi::float u, diff::float d, closed_at from close_shift(140, 'ten short')`, r => r.rows[0].c === 150 && r.rows[0].u === 250 && r.rows[0].d === -10 && r.rows[0].closed_at);
await no('closing again fails', 'rec', `select close_shift(0)`);
await no('cashier cannot see another shift', 'bill', `select * from cash_shifts`, none);
await ok('admin refunds part of a paid bill', 'admin', `insert into payments(bill_id, kind, amount, mode, note) values (""" + BILL1 + """, 'refund', 200, 'cash', 'test not done'); select status, paid_total::float p, due::float d from bills where appointment_id=1`, r => r.rows[0].status === 'partial' && r.rows[0].p === 550 && r.rows[0].d === 200);
await no('refund above paid amount blocked', 'admin', `insert into payments(bill_id, kind, amount, mode) values (""" + BILL1 + """, 'refund', 9000, 'cash')`);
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

console.log('walk-in + activity log');""")
open(p, 'w', encoding='utf-8').write(t)
print('tests patched')
