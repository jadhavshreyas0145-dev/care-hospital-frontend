def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)

p = 'supabase/schema.sql'; s = open(p, encoding='utf-8').read()

# ---------- hospital's decision: the front desk marks "consult done" ----------
s = rep(s, """    if new.status = 'completed' and r not in ('doctor','admin') then
      raise exception 'Only the doctor or an admin can mark a consult as done';
    end if;""", """    if new.status = 'completed' and r not in ('doctor','admin','reception') then
      raise exception 'Only the doctor, the front desk or an admin can mark a consult as done';
    end if;""")

# ---------- IPD tables ----------
s = rep(s, "  appointment_id bigint not null unique references public.appointments(id),", "  appointment_id bigint unique references public.appointments(id),   -- OPD bill; an IPD bill has admission_id instead")
s = rep(s, "create table public.settings (key text primary key, value numeric not null);", """create table public.settings (key text primary key, value numeric not null);

-- IPD: wards, beds, admissions
create table public.wards (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) between 2 and 60),
  kind text not null default 'general' check (kind in ('general','private','icu')),
  daily_rate numeric(10,2) not null default 0 check (daily_rate >= 0),
  active boolean not null default true
);
create table public.beds (
  id bigint generated always as identity primary key,
  ward_id bigint not null references public.wards(id),
  label text not null check (char_length(label) between 1 and 20),
  active boolean not null default true,
  unique (ward_id, label)
);
create table public.admissions (
  id bigint generated always as identity primary key,
  patient_id bigint not null references public.patients(id),
  doctor_id bigint not null references public.doctors(id),
  bed_id bigint not null references public.beds(id),
  status text not null default 'admitted' check (status in ('admitted','discharged')),
  admitted_at timestamptz not null default now(),
  discharged_at timestamptz,
  admitted_by uuid,
  discharged_by uuid
);
create unique index one_patient_per_bed on public.admissions(bed_id) where status = 'admitted';
create unique index one_admission_per_patient on public.admissions(patient_id) where status = 'admitted';
create table public.bed_moves (
  id bigint generated always as identity primary key,
  admission_id bigint not null references public.admissions(id) on delete cascade,
  bed_id bigint not null references public.beds(id),
  from_at timestamptz not null default now(),
  to_at timestamptz,
  by uuid
);
alter table public.bills add column admission_id bigint unique references public.admissions(id);
alter table public.bills add constraint bill_one_parent check ((appointment_id is null) <> (admission_id is null));""")

# bill guard: IPD insert branch + open-stay status
s = rep(s, """    select a.status, a.patient_id into st, pid from public.appointments a where a.id = new.appointment_id;
    if st is null or st not in ('checked_in','in_consultation','completed') then
      raise exception 'A bill can be made only after the patient has checked in';
    end if;""", """    if new.admission_id is not null then
      new.appointment_id := null;
      select m.patient_id into pid from public.admissions m where m.id = new.admission_id and m.status = 'admitted';
      if pid is null then raise exception 'Admission not found'; end if;
    else
      select a.status, a.patient_id into st, pid from public.appointments a where a.id = new.appointment_id;
      if st is null or st not in ('checked_in','in_consultation','completed') then
        raise exception 'A bill can be made only after the patient has checked in';
      end if;
    end if;""")
s = rep(s, "  new.bill_no := old.bill_no; new.appointment_id := old.appointment_id; new.patient_id := old.patient_id;\n  new.created_at := old.created_at; new.created_by := old.created_by;\n\n  if new.discount is distinct from old.discount then",
        "  new.bill_no := old.bill_no; new.appointment_id := old.appointment_id; new.admission_id := old.admission_id; new.patient_id := old.patient_id;\n  new.created_at := old.created_at; new.created_by := old.created_by;\n\n  if new.discount is distinct from old.discount then")
s = rep(s, """    new.status := case when total > 0 and new.paid_total >= total then 'paid'
                       when new.paid_total > 0 then 'partial' else 'unpaid' end;
  end if;""", """    new.status := case when total > 0 and new.paid_total >= total then 'paid'
                       when new.paid_total > 0 then 'partial' else 'unpaid' end;
    -- while the patient is still admitted the bill stays open: advances come in and charges keep being added
    if old.admission_id is not null and new.status = 'paid'
       and exists (select 1 from public.admissions m where m.id = old.admission_id and m.status = 'admitted') then
      new.status := 'partial';
    end if;
  end if;""")
s = rep(s, """    if old.status <> 'unpaid' and r is distinct from 'admin' then
      raise exception 'This bill already has payments. Only an admin can change the discount';
    end if;""", """    if old.status <> 'unpaid' and r is distinct from 'admin'
       and not exists (select 1 from public.admissions m where m.id = old.admission_id and m.status = 'admitted') then
      raise exception 'This bill already has payments. Only an admin can change the discount';
    end if;""")

# item guard: IPD bill items stay editable while the stay is open
s = rep(s, """  select b.status into st from public.bills b where b.id = bid;
  if st is distinct from 'unpaid' and coalesce(public.my_role()::text, '') <> 'admin' then
    raise exception 'This bill is closed. Items cannot be changed';
  end if;""", """  select b.status into st from public.bills b where b.id = bid;
  if st is distinct from 'unpaid' and coalesce(public.my_role()::text, '') <> 'admin'
     and not (st = 'partial' and exists (select 1 from public.bills b join public.admissions m on m.id = b.admission_id
                                          where b.id = bid and m.status = 'admitted')) then
    raise exception 'This bill is closed. Items cannot be changed';
  end if;""")

# payment guard: advances on an open stay
s = rep(s, """  new.by := auth.uid(); new.at := now();
  if new.kind = 'payment' then
    if not exists (select 1 from public.bill_items i where i.bill_id = new.bill_id) then""", """  new.by := auth.uid(); new.at := now();
  if new.kind = 'payment' and exists (select 1 from public.bills x join public.admissions m on m.id = x.admission_id
                                       where x.id = new.bill_id and m.status = 'admitted') then
    if new.amount > 1000000 then raise exception 'Amount looks wrong'; end if;      -- advance: may be more than the charges so far
  elsif new.kind = 'payment' then
    if not exists (select 1 from public.bill_items i where i.bill_id = new.bill_id) then""")

# ---------- IPD functions ----------
s = rep(s, "-- doctor payout = the doctor's share of money actually collected for their visits", """create function public.admit_patient(p_patient bigint, p_doctor bigint, p_bed bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare aid bigint;
begin
  if coalesce(public.my_role()::text, '') not in ('reception','admin') then raise exception 'Only the front desk can admit a patient'; end if;
  if not exists (select 1 from public.beds b join public.wards w on w.id = b.ward_id where b.id = p_bed and b.active and w.active) then
    raise exception 'Bed not found';
  end if;
  begin
    insert into public.admissions (patient_id, doctor_id, bed_id, admitted_by) values (p_patient, p_doctor, p_bed, auth.uid()) returning id into aid;
  exception when unique_violation then
    raise exception 'That bed is taken, or this patient is already admitted';
  end;
  insert into public.bed_moves (admission_id, bed_id, by) values (aid, p_bed, auth.uid());
  insert into public.bills (admission_id, patient_id) values (aid, p_patient);
  return aid;
end $$;

create function public.transfer_bed(p_adm bigint, p_bed bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.my_role()::text, '') not in ('reception','admin') then raise exception 'Only the front desk can move a patient'; end if;
  if not exists (select 1 from public.admissions m where m.id = p_adm and m.status = 'admitted') then raise exception 'Admission not found'; end if;
  if not exists (select 1 from public.beds b join public.wards w on w.id = b.ward_id where b.id = p_bed and b.active and w.active) then raise exception 'Bed not found'; end if;
  begin
    update public.admissions set bed_id = p_bed where id = p_adm;
  exception when unique_violation then
    raise exception 'That bed is taken';
  end;
  update public.bed_moves set to_at = now() where admission_id = p_adm and to_at is null;
  insert into public.bed_moves (admission_id, bed_id, by) values (p_adm, p_bed, auth.uid());
end $$;

-- room charges: every bed the patient stayed in, whole days (any part of a day counts as a day)
create function public.room_charges(p_adm bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare bid bigint;
begin
  if coalesce(public.my_role()::text, '') not in ('reception','billing','admin') then raise exception 'Not allowed'; end if;
  select b.id into bid from public.bills b where b.admission_id = p_adm;
  if bid is null then raise exception 'Bill not found'; end if;
  delete from public.bill_items i where i.bill_id = bid and i.description like 'Room charges:%';
  insert into public.bill_items (bill_id, description, qty, rate)
  select bid, 'Room charges: ' || w.name || ' (bed ' || b.label || ')',
         greatest(1, ceil(extract(epoch from (coalesce(v.to_at, now()) - v.from_at)) / 86400.0)), w.daily_rate
    from public.bed_moves v join public.beds b on b.id = v.bed_id join public.wards w on w.id = b.ward_id
   where v.admission_id = p_adm order by v.id;
end $$;

create function public.discharge_patient(p_adm bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := coalesce(public.my_role()::text, ''); b record;
begin
  if r not in ('reception','admin') then raise exception 'Only the front desk can discharge a patient'; end if;
  if not exists (select 1 from public.admissions m where m.id = p_adm and m.status = 'admitted') then raise exception 'Admission not found'; end if;
  perform public.room_charges(p_adm);
  update public.bed_moves set to_at = now() where admission_id = p_adm and to_at is null;
  update public.admissions set status = 'discharged', discharged_at = now(), discharged_by = auth.uid() where id = p_adm;
  update public.bills set paid_total = paid_total where admission_id = p_adm;      -- closes the bill: status is worked out now
  select x.status, greatest(x.subtotal - x.discount, 0) as total, x.paid_total, x.due into b from public.bills x where x.admission_id = p_adm;
  if b.due > 0 and r <> 'admin' then
    raise exception 'Balance of % must be paid before discharge. An admin can approve discharge with dues', b.due;
  end if;
  return jsonb_build_object('total', b.total, 'paid', b.paid_total, 'due', b.due, 'credit', greatest(b.paid_total - b.total, 0));
end $$;

-- doctor payout = the doctor's share of money actually collected for their visits""")

# payouts + owner summary: count IPD bills too
s = rep(s, """                 from public.payments y join public.bills b on b.id = y.bill_id join public.appointments a on a.id = b.appointment_id
                where (y.at at time zone 'Asia/Kolkata')::date between p_from and p_to group by 1) c on c.doctor_id = d.id""",
        """                 from public.payments y join public.bills b on b.id = y.bill_id
                 join lateral (select coalesce((select x.doctor_id from public.appointments x where x.id = b.appointment_id),
                                               (select m.doctor_id from public.admissions m where m.id = b.admission_id)) as doctor_id) a on true
                where (y.at at time zone 'Asia/Kolkata')::date between p_from and p_to group by 1) c on c.doctor_id = d.id""")
s = rep(s, """  bl as (   -- revenue: what was billed in the period
    select b.id, ap.doctor_id, greatest(b.subtotal - b.discount, 0) as total, b.due
      from public.bills b join ap on ap.id = b.appointment_id
     where""", """  bd as (   -- which doctor each bill belongs to, OPD or IPD
    select b.id, d.id as doctor_id
      from public.bills b
      left join public.appointments a on a.id = b.appointment_id
      left join public.admissions m on m.id = b.admission_id
      join public.doctors d on d.id = coalesce(a.doctor_id, m.doctor_id)
     where (p_doctor is null or d.id = p_doctor) and (p_speciality is null or d.speciality = p_speciality)),
  bl as (   -- revenue: what was billed in the period
    select b.id, bd.doctor_id, greatest(b.subtotal - b.discount, 0) as total, b.due
      from public.bills b join bd on bd.id = b.id
     where""")
s = rep(s, """    select (y.at at time zone 'Asia/Kolkata')::date as day, ap.doctor_id, y.mode,
           case when y.kind = 'payment' then y.amount else -y.amount end as v
      from public.payments y join public.bills b on b.id = y.bill_id join ap on ap.id = b.appointment_id
     where""", """    select (y.at at time zone 'Asia/Kolkata')::date as day, bd.doctor_id, y.mode,
           case when y.kind = 'payment' then y.amount else -y.amount end as v
      from public.payments y join bd on bd.id = y.bill_id
     where""")
s = rep(s, "    select coalesce(sum(b.due), 0) as v from public.bills b join ap on ap.id = b.appointment_id where b.status in ('unpaid','partial') and b.subtotal > 0)",
        "    select coalesce(sum(b.due), 0) as v from public.bills b join bd on bd.id = b.id where b.status in ('unpaid','partial') and b.subtotal > 0)")
s = rep(s, "    'visits', (select count(*) from ap where appt_date between p_from and p_to and checked_in_at is not null),\n    'cancelled',",
        "    'visits', (select count(*) from ap where appt_date between p_from and p_to and checked_in_at is not null),\n    'admitted_now', (select count(*) from public.admissions m where m.status = 'admitted'),\n    'beds', (select count(*) from public.beds b join public.wards w on w.id = b.ward_id where b.active and w.active),\n    'cancelled',")
s = rep(s, "            or exists (select 1 from py where py.doctor_id = d.id)) q)", "            or exists (select 1 from py where py.doctor_id = d.id) or exists (select 1 from bl where bl.doctor_id = d.id)) q)")

# doctors may read patients admitted under them
s = rep(s, "                where a.patient_id = patients.id and a.doctor_id = (select public.my_doctor_id()))));",
        "                where a.patient_id = patients.id and a.doctor_id = (select public.my_doctor_id()))\n           or exists (select 1 from public.admissions m where m.patient_id = patients.id and m.doctor_id = (select public.my_doctor_id())))));")
s = rep(s, "         or ((select public.my_role()) = 'doctor' and exists (\n               select 1 from public.appointments a", "         or ((select public.my_role()) = 'doctor' and (exists (\n               select 1 from public.appointments a")

# audit, RLS, grants, seed
s = rep(s, "create trigger audit_payments after insert or update or delete on public.payments for each row execute function public.audit();",
        """create trigger audit_payments after insert or update or delete on public.payments for each row execute function public.audit();
create trigger audit_admissions after insert or update or delete on public.admissions for each row execute function public.audit();
create trigger audit_wards after insert or update or delete on public.wards for each row execute function public.audit();
create trigger audit_beds after insert or update or delete on public.beds for each row execute function public.audit();""")
s = rep(s, "alter table public.payments enable row level security;", """alter table public.wards enable row level security;
alter table public.beds enable row level security;
alter table public.admissions enable row level security;
alter table public.bed_moves enable row level security;
create policy wards_read on public.wards for select to authenticated using ((select public.my_role()) in ('reception','doctor','billing','admin'));
create policy wards_ins on public.wards for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy wards_upd on public.wards for update to authenticated using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy beds_read on public.beds for select to authenticated using ((select public.my_role()) in ('reception','doctor','billing','admin'));
create policy beds_ins on public.beds for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy beds_upd on public.beds for update to authenticated using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy admissions_read on public.admissions for select to authenticated
  using ((select public.my_role()) in ('reception','billing','admin')
         or ((select public.my_role()) = 'doctor' and doctor_id = (select public.my_doctor_id())));
create policy moves_read on public.bed_moves for select to authenticated using ((select public.my_role()) in ('reception','billing','admin'));

alter table public.payments enable row level security;""")
s = rep(s, "grant select, insert on public.payments to authenticated;", """grant select, insert on public.payments to authenticated;
grant select, insert, update on public.wards, public.beds to authenticated;
grant select on public.admissions, public.bed_moves to authenticated;
grant execute on function public.admit_patient(bigint, bigint, bigint), public.transfer_bed(bigint, bigint), public.room_charges(bigint), public.discharge_patient(bigint) to authenticated;""")
s = s.rstrip() + """

-- ASSUMED wards, beds and rates (the hospital has not confirmed these): change them in Doctors & prices
insert into public.wards (name, kind, daily_rate) values ('General ward', 'general', 1000), ('Private room', 'private', 2500), ('ICU', 'icu', 5000);
insert into public.beds (ward_id, label) select 1, 'G' || g from generate_series(1, 10) g;
insert into public.beds (ward_id, label) select 2, 'P' || g from generate_series(1, 4) g;
insert into public.beds (ward_id, label) select 3, 'ICU' || g from generate_series(1, 2) g;
"""
open(p, 'w', encoding='utf-8').write(s)

# ---------- tests ----------
p = 'test/test.mjs'; t = open(p, encoding='utf-8').read()
t = rep(t, "await no('reception cannot mark consult done', 'rec', `update appointments set status='completed' where id=1`);", "await no('cashier cannot mark consult done', 'bill', `update appointments set status='completed' where id=1`);")
t = rep(t, "console.log('enquiries, camps');", """console.log('admission, beds, room charges, discharge');
await ok('front desk can mark consult done (hospital decision)', 'rec', `update appointments set status='in_consultation' where id=(select max(id) from appointments where doctor_id=1 and status='checked_in'); update appointments set status='completed' where id=(select max(id) from appointments where doctor_id=1 and status='in_consultation') returning consult_end_at`, r => r.rows[0].consult_end_at);
await ok('16 assumed beds seeded', 'rec', `select count(*)::int c from beds`, r => r.rows[0].c === 16);
await no('cashier cannot admit', 'bill', `select admit_patient(1, 1, 1)`);
await ok('front desk admits patient 1 to G1', 'rec', `select admit_patient(1, 1, 1) id`, r => r.rows[0].id == 1);
await no('same bed cannot take a second patient', 'rec', `select admit_patient((select id from patients where phone='9999900000'), 1, 1)`);
await no('same patient cannot be admitted twice', 'rec', `select admit_patient(1, 1, 2)`);
await no('admissions cannot be typed in directly', 'rec', `insert into admissions(patient_id, doctor_id, bed_id) values (1,1,5)`);
await ok('doctor sees own admitted patient, other doctor does not', 'doc', `select count(*)::int c from admissions`, r => r.rows[0].c === 1);
await no('other doctor sees no admissions', 'doc2', `select * from admissions`, none);
await ok('advance taken before any charges', 'bill', `insert into payments(bill_id, amount, mode) select id, 5000, 'cash' from bills where admission_id=1; select status, paid_total::float p from bills where admission_id=1`, r => r.rows[0].status === 'partial' && r.rows[0].p === 5000);
await ok('items can still be added after the advance', 'bill', `insert into bill_items(bill_id, description, qty, rate) select id, 'Medicines', 1, 800 from bills where admission_id=1`);
await ok('bill stays open while admitted even if advance covers it', 'bill', `select status from bills where admission_id=1`, r => r.rows[0].status === 'partial');
await ok('moved to private room', 'rec', `select transfer_bed(1, 11)`);
await no('moving into a taken bed fails', 'rec', `select admit_patient((select id from patients where phone='9999900000'), 1, 12); select transfer_bed(1, 12)`);
await ok('room charges: 1 day general + 1 day private', 'bill', `select room_charges(1); select subtotal::float s from bills where admission_id=1`, r => r.rows[0].s === 800 + 1000 + 2500);
await ok('running it again does not double the charges', 'bill', `select room_charges(1); select subtotal::float s from bills where admission_id=1`, r => r.rows[0].s === 4300);
await no('cashier cannot discharge', 'bill', `select discharge_patient(1)`);
await ok('discharge with advance credit', 'rec', `select discharge_patient(1) j`, r => Number(r.rows[0].j.total) === 4300 && Number(r.rows[0].j.credit) === 700 && Number(r.rows[0].j.due) === 0);
await ok('bill closed, bed free', 'rec', `select (select status from bills where admission_id=1) st, (select status from admissions where id=1) a, (select count(*)::int from admissions where bed_id=11 and status='admitted') n`, r => r.rows[0].st === 'paid' && r.rows[0].a === 'discharged' && r.rows[0].n === 0);
await no('closed IPD bill items locked', 'bill', `insert into bill_items(bill_id, description, qty, rate) select id, 'Late item', 1, 100 from bills where admission_id=1`);
await ok('admin refunds the extra advance', 'admin', `insert into payments(bill_id, kind, amount, mode, note) select id, 'refund', 700, 'cash', 'advance balance' from bills where admission_id=1; select paid_total::float p, status from bills where admission_id=1`, r => r.rows[0].p === 4300 && r.rows[0].status === 'paid');
await no('front desk cannot discharge with dues', 'rec', `select discharge_patient(2)`);
await ok('still admitted after the refused discharge', 'rec', `select status from admissions where id=2`, r => r.rows[0].status === 'admitted');
await ok('admin approves discharge with dues', 'admin', `select discharge_patient(2) j`, r => Number(r.rows[0].j.due) === 2500);
await ok('owner summary counts IPD money', 'admin', `select owner_summary(current_date - 1, current_date + 1) j`, r => Number(r.rows[0].j.collected) === 950 + 4300 && Number(r.rows[0].j.admitted_now) === 0 && Number(r.rows[0].j.beds) === 16);

console.log('enquiries, camps');""")
open(p, 'w', encoding='utf-8').write(t)
print('patched')
