-- Care Multispeciality Hospital: appointments, check-in to check-out, billing, staff access control, activity log
-- Run once on a fresh Supabase project.

create type public.staff_role as enum ('pending','reception','doctor','billing','marketing','admin');
create type public.appt_status as enum ('requested','confirmed','checked_in','in_consultation','completed','checked_out','cancelled','no_show');

-- ---------- tables ----------
create table public.doctors (
  id bigint generated always as identity primary key,
  name text not null,
  speciality text not null,
  timing text not null default '',
  qualification text not null default '' check (char_length(qualification) <= 120),
  fee numeric(10,2) not null default 0 check (fee >= 0),
  on_call boolean not null default false,
  daily_capacity int check (daily_capacity > 0),
  payout_pct numeric(5,2) not null default 0 check (payout_pct between 0 and 100),
  active boolean not null default true,
  sort int not null default 0
);

-- weekly sitting days/times; if a doctor has none, any day is allowed
create table public.doctor_sessions (
  id bigint generated always as identity primary key,
  doctor_id bigint not null references public.doctors(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),   -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  slot_minutes smallint not null default 15 check (slot_minutes between 5 and 120),
  check (end_time > start_time)
);
create table public.doctor_leave (
  id bigint generated always as identity primary key,
  doctor_id bigint not null references public.doctors(id) on delete cascade,
  from_date date not null,
  to_date date not null,
  note text check (char_length(note) <= 120),
  check (to_date >= from_date)
);
create table public.services (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) between 1 and 120),
  rate numeric(10,2) not null default 0 check (rate >= 0),
  active boolean not null default true
);

create table public.admin_emails (email text primary key);

create table public.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.staff_role not null default 'pending',
  doctor_id bigint references public.doctors(id),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.patients (
  id bigint generated always as identity primary key,
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  age int check (age between 0 and 120),
  gender text check (gender in ('M','F','O')),
  address text check (char_length(address) <= 200),
  comm_consent boolean not null default false,   -- agreed to calls / messages from the hospital
  consent_at timestamptz,
  opt_out boolean not null default false,        -- asked not to be contacted for anything but their own visit
  created_at timestamptz not null default now(),
  created_by uuid
);
create index patients_phone_idx on public.patients(phone);

create table public.appointments (
  id bigint generated always as identity primary key,
  patient_id bigint not null references public.patients(id),
  doctor_id bigint not null references public.doctors(id),
  appt_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  appt_time text check (char_length(appt_time) <= 20),
  slot_time time,                                 -- set when the doctor has fixed time slots
  reason text check (char_length(reason) <= 300),
  notes text check (char_length(notes) <= 1000),
  source text not null default 'walk_in' check (source in ('website','walk_in','phone')),
  heard_from text check (heard_from in ('google','meta','website','referral','camp','walk_by','other')),
  priority smallint not null default 0 check (priority in (0,1)),   -- 1 = emergency, seen first
  status public.appt_status not null default 'confirmed',
  token_no int,
  confirmed_at timestamptz,
  checked_in_at timestamptz,
  consult_start_at timestamptz,
  consult_end_at timestamptz,
  checked_out_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz,
  updated_by uuid
);
create index appointments_date_idx on public.appointments(appt_date, doctor_id);
create index appointments_patient_idx on public.appointments(patient_id);
-- one patient per doctor per time slot; this also stops two people booking the same slot at the same moment
create unique index appt_slot_uniq on public.appointments(doctor_id, appt_date, slot_time)
  where slot_time is not null and status not in ('cancelled','no_show');

create sequence public.bill_no_seq;
create table public.bills (
  id bigint generated always as identity primary key,
  bill_no text not null unique,
  appointment_id bigint unique references public.appointments(id),   -- OPD bill; an IPD bill has admission_id instead
  patient_id bigint not null references public.patients(id),
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) generated always as (greatest(subtotal - discount, 0)) stored,
  paid_total numeric(10,2) not null default 0,   -- payments minus refunds, kept by the system
  due numeric(10,2) generated always as (greatest(greatest(subtotal - discount, 0) - paid_total, 0)) stored,
  status text not null default 'unpaid' check (status in ('unpaid','partial','paid','cancelled')),
  payment_mode text check (payment_mode in ('cash','upi','card','insurance','other')),
  paid_at timestamptz,
  paid_by uuid,
  created_at timestamptz not null default now(),
  created_by uuid
);

create table public.bill_items (
  id bigint generated always as identity primary key,
  bill_id bigint not null references public.bills(id) on delete cascade,
  service_id bigint references public.services(id),
  description text not null check (char_length(description) between 1 and 120),
  qty numeric(8,2) not null default 1 check (qty > 0),
  rate numeric(10,2) not null check (rate >= 0),
  amount numeric(10,2) generated always as (round(qty * rate, 2)) stored
);
create index bill_items_bill_idx on public.bill_items(bill_id);

create table public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  staff_id uuid,
  staff_name text,
  role text,
  action text not null,
  entity text not null,
  entity_id text,
  summary text,
  details jsonb
);
create index activity_log_at_idx on public.activity_log(at desc);

-- 02.03 payments: every rupee in or out is its own row; rows are never edited or deleted
create table public.payments (
  id bigint generated always as identity primary key,
  bill_id bigint not null references public.bills(id),
  kind text not null default 'payment' check (kind in ('payment','refund')),
  amount numeric(10,2) not null check (amount > 0),
  mode text not null check (mode in ('cash','upi','card','insurance','other')),
  note text check (char_length(note) <= 200),
  at timestamptz not null default now(),
  by uuid
);
create index payments_bill_idx on public.payments(bill_id);
create index payments_at_idx on public.payments(at);

create table public.settings (key text primary key, value numeric not null);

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
alter table public.bills add constraint bill_one_parent check ((appointment_id is null) <> (admission_id is null));

-- 02.04 cashier shifts
create table public.cash_shifts (
  id bigint generated always as identity primary key,
  staff_id uuid not null references public.staff(id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  expected_cash numeric(10,2), expected_upi numeric(10,2), expected_card numeric(10,2), expected_other numeric(10,2),
  counted_cash numeric(10,2),
  diff numeric(10,2),
  note text check (char_length(note) <= 200)
);
create unique index one_open_shift on public.cash_shifts(staff_id) where closed_at is null;

-- 02.05 expenses
create table public.expenses (
  id bigint generated always as identity primary key,
  exp_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  category text not null check (category in ('salary','rent','electricity','medicines','supplies','maintenance','marketing','doctor_payout','other')),
  amount numeric(10,2) not null check (amount > 0),
  paid_mode text not null default 'cash' check (paid_mode in ('cash','upi','card','bank')),
  note text check (char_length(note) <= 200),
  created_by uuid,
  created_at timestamptz not null default now(),
  approved boolean not null default false,
  approved_by uuid,
  approved_at timestamptz
);

-- 03.07 health camps, 03.02 enquiries
create table public.camps (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 80),
  camp_date date not null,
  location text check (char_length(location) <= 120),
  created_by uuid
);
create table public.leads (
  id bigint generated always as identity primary key,
  full_name text not null check (char_length(full_name) between 2 and 80),
  phone text not null check (phone ~ '^[0-9]{10}$'),
  source text not null default 'phone' check (source in ('google','meta','website','referral','camp','walk_by','phone','other')),
  interest text check (char_length(interest) <= 200),
  status text not null default 'new' check (status in ('new','contacted','follow_up','booked','not_interested')),
  assigned_to uuid references public.staff(id),
  callback_date date,
  notes text check (char_length(notes) <= 1000),
  consent boolean not null default false,
  camp_id bigint references public.camps(id),
  patient_id bigint references public.patients(id),
  appointment_id bigint references public.appointments(id),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz
);
create index leads_phone_idx on public.leads(phone);

-- 02.11 attendance, shifts, tasks
alter table public.staff add column shift text check (char_length(shift) <= 40);

create table public.attendance (
  id bigint generated always as identity primary key,
  staff_id uuid not null references public.staff(id) on delete cascade,
  work_date date not null,
  in_at timestamptz not null default now(),
  out_at timestamptz,
  unique (staff_id, work_date)
);

create table public.tasks (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 160),
  details text check (char_length(details) <= 600),
  assigned_to uuid not null references public.staff(id) on delete cascade,
  due_date date,
  status text not null default 'open' check (status in ('open','done')),
  created_by uuid,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

-- 03.08 campaign spend
create table public.campaigns (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 80),
  channel text not null check (channel in ('google','meta','website','referral','camp','walk_by','other')),
  spend numeric(10,2) not null default 0 check (spend >= 0),
  from_date date not null,
  to_date date not null,
  note text check (char_length(note) <= 200),
  created_by uuid,
  check (to_date >= from_date)
);

-- ---------- helpers ----------
create function public.my_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select role from public.staff where id = (select auth.uid()) and active
$$;

create function public.my_doctor_id() returns bigint
language sql stable security definer set search_path = '' as $$
  select doctor_id from public.staff where id = (select auth.uid()) and active
$$;

-- new login -> staff row (waits for admin approval unless the email is a listed admin)
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.staff (id, email, full_name, role)
  values (
    new.id,
    new.email,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    case when exists (select 1 from public.admin_emails a where lower(a.email) = lower(new.email))
         then 'admin'::public.staff_role else 'pending'::public.staff_role end
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- leave, sitting days and daily capacity
create function public.check_doctor_available(p_doctor bigint, p_date date, p_override boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare cap int; n int;
begin
  if p_override then return; end if;
  if exists (select 1 from public.doctor_leave l where l.doctor_id = p_doctor and p_date between l.from_date and l.to_date) then
    raise exception 'The doctor is on leave on this date';
  end if;
  if exists (select 1 from public.doctor_sessions s where s.doctor_id = p_doctor)
     and not exists (select 1 from public.doctor_sessions s where s.doctor_id = p_doctor and s.weekday = extract(dow from p_date)::int) then
    raise exception 'The doctor does not sit on this day';
  end if;
  select d.daily_capacity into cap from public.doctors d where d.id = p_doctor for update;   -- serialises bookings per doctor
  if cap is not null then
    select count(*) into n from public.appointments a
     where a.doctor_id = p_doctor and a.appt_date = p_date and a.status not in ('cancelled','no_show');
    if n >= cap then raise exception 'The doctor is fully booked on this date'; end if;
  end if;
end $$;

-- ---------- appointment flow guard ----------
create function public.appt_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r public.staff_role := public.my_role();
  ok boolean;
begin
  if tg_op = 'INSERT' then
    new.created_by := uid;
    if new.status not in ('requested','confirmed') then
      raise exception 'New appointments must start as requested or confirmed';
    end if;
    if new.status = 'confirmed' then new.confirmed_at := now(); end if;
    perform public.check_doctor_available(new.doctor_id, new.appt_date, coalesce(r::text, '') = 'admin');
    if new.slot_time is not null then
      if coalesce(r::text, '') <> 'admin' and not exists (
           select 1 from public.doctor_sessions s where s.doctor_id = new.doctor_id
              and s.weekday = extract(dow from new.appt_date)::int
              and new.slot_time >= s.start_time and new.slot_time < s.end_time) then
        raise exception 'That time is outside the doctor''s sitting hours';
      end if;
      new.appt_time := ltrim(to_char(new.slot_time, 'HH12:MI am'), '0');
    end if;
    return new;
  end if;

  if uid is null then r := 'admin'; end if;  -- backend / maintenance only; anon has no update rights
  new.updated_at := now();
  new.updated_by := uid;
  new.created_at := old.created_at;
  new.created_by := old.created_by;

  if r = 'doctor' and (new.patient_id, new.doctor_id, new.appt_date, new.source)
       is distinct from (old.patient_id, old.doctor_id, old.appt_date, old.source) then
    raise exception 'Doctors can only update status and notes';
  end if;
  if r = 'billing' and new.status is not distinct from old.status then
    raise exception 'Billing staff can only check a patient out';
  end if;
  if r <> 'admin' then
    if (new.patient_id, new.source) is distinct from (old.patient_id, old.source) then
      raise exception 'The patient on an appointment cannot be changed';
    end if;
    if (new.doctor_id, new.appt_date, new.appt_time, new.slot_time) is distinct from (old.doctor_id, old.appt_date, old.appt_time, old.slot_time) then
      if r <> 'reception' then raise exception 'Only the front desk can reschedule'; end if;
      if old.status not in ('requested','confirmed') then raise exception 'Cannot reschedule after check-in'; end if;
    end if;
    if new.slot_time is not null and (new.doctor_id, new.appt_date, new.slot_time) is distinct from (old.doctor_id, old.appt_date, old.slot_time)
       and not exists (select 1 from public.doctor_sessions s where s.doctor_id = new.doctor_id
              and s.weekday = extract(dow from new.appt_date)::int
              and new.slot_time >= s.start_time and new.slot_time < s.end_time) then
      raise exception 'That time is outside the doctor''s sitting hours';
    end if;
    if new.notes is distinct from old.notes and r <> 'doctor' then
      raise exception 'Only the doctor can write clinical notes';
    end if;
    if new.reason is distinct from old.reason and r <> 'reception' then
      raise exception 'Only the front desk can edit the visit reason';
    end if;
    if new.priority is distinct from old.priority and r not in ('reception','doctor') then
      raise exception 'Only the front desk or the doctor can mark an emergency';
    end if;
  end if;
  if (new.doctor_id, new.appt_date) is distinct from (old.doctor_id, old.appt_date) then
    perform public.check_doctor_available(new.doctor_id, new.appt_date, r = 'admin');
  end if;
  if new.slot_time is not null and new.slot_time is distinct from old.slot_time then
    new.appt_time := ltrim(to_char(new.slot_time, 'HH12:MI am'), '0');
  end if;

  if new.status is distinct from old.status then
    ok := case old.status
      when 'requested' then new.status in ('confirmed','cancelled')
      when 'confirmed' then new.status in ('checked_in','cancelled','no_show')
      when 'checked_in' then new.status in ('in_consultation','cancelled')
      when 'in_consultation' then new.status = 'completed'
      when 'completed' then new.status = 'checked_out'
      else false end;
    if not ok and r is distinct from 'admin' then
      raise exception 'Not allowed: % to %', old.status, new.status;
    end if;
    if r = 'doctor' and new.status not in ('in_consultation','completed') then
      raise exception 'Doctors can only start or complete a consultation';
    end if;
    if r = 'billing' and new.status <> 'checked_out' then
      raise exception 'Billing staff can only check a patient out';
    end if;
    if new.status = 'completed' and r not in ('doctor','admin','reception') then
      raise exception 'Only the doctor, the front desk or an admin can mark a consult as done';
    end if;
    if new.status = 'checked_out' then
      if not exists (select 1 from public.bills b where b.appointment_id = new.id and b.status <> 'cancelled') then
        raise exception 'Make the bill before check-out';
      end if;
      if r is distinct from 'admin' and not exists (
           select 1 from public.bills b where b.appointment_id = new.id and b.status = 'paid') then
        raise exception 'Bill must be paid before check-out. An admin can approve check-out with dues';
      end if;
    end if;

    if new.status = 'confirmed' then new.confirmed_at := now();
    elsif new.status = 'checked_in' then
      new.checked_in_at := now();
      new.token_no := coalesce((select max(a.token_no) from public.appointments a
                                 where a.doctor_id = new.doctor_id and a.appt_date = new.appt_date), 0) + 1;
    elsif new.status = 'in_consultation' then new.consult_start_at := now();
    elsif new.status = 'completed' then new.consult_end_at := now();
    elsif new.status = 'checked_out' then new.checked_out_at := now();
    elsif new.status in ('cancelled','no_show') then new.cancelled_at := now();
    end if;
  else
    -- timestamps and token are set by the system only
    new.token_no := old.token_no;
    new.confirmed_at := old.confirmed_at;
    new.checked_in_at := old.checked_in_at;
    new.consult_start_at := old.consult_start_at;
    new.consult_end_at := old.consult_end_at;
    new.checked_out_at := old.checked_out_at;
    new.cancelled_at := old.cancelled_at;
  end if;
  return new;
end $$;
create trigger appt_guard_trg before insert or update on public.appointments
  for each row execute function public.appt_guard();

create function public.patient_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.created_by := auth.uid(); new.created_at := now();
  else new.created_by := old.created_by; new.created_at := old.created_at; end if;
  return new;
end $$;
create trigger patient_guard_trg before insert or update on public.patients
  for each row execute function public.patient_guard();

-- ---------- billing guards ----------
create function public.bill_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r public.staff_role := public.my_role();
  st public.appt_status;
  pid bigint;
  lim numeric;
  total numeric;
begin
  if uid is null then r := 'admin'; end if;
  if tg_op = 'INSERT' then
    if new.admission_id is not null then
      new.appointment_id := null;
      select m.patient_id into pid from public.admissions m where m.id = new.admission_id and m.status = 'admitted';
      if pid is null then raise exception 'Admission not found'; end if;
    else
      select a.status, a.patient_id into st, pid from public.appointments a where a.id = new.appointment_id;
      if st is null or st not in ('checked_in','in_consultation','completed') then
        raise exception 'A bill can be made only after the patient has checked in';
      end if;
    end if;
    new.bill_no := 'CMH-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMM') || '-' || lpad(nextval('public.bill_no_seq')::text, 5, '0');
    new.patient_id := pid;
    new.created_by := uid;
    new.status := 'unpaid';
    new.subtotal := 0; new.paid_total := 0; new.discount := 0;
    new.paid_at := null; new.paid_by := null;
    return new;
  end if;

  new.subtotal := (select coalesce(sum(i.amount), 0) from public.bill_items i where i.bill_id = old.id);
  new.paid_total := (select coalesce(sum(case when y.kind = 'payment' then y.amount else -y.amount end), 0)
                       from public.payments y where y.bill_id = old.id);
  new.bill_no := old.bill_no; new.appointment_id := old.appointment_id; new.admission_id := old.admission_id; new.patient_id := old.patient_id;
  new.created_at := old.created_at; new.created_by := old.created_by;

  if new.discount is distinct from old.discount then
    if old.status <> 'unpaid' and r is distinct from 'admin'
       and not exists (select 1 from public.admissions m where m.id = old.admission_id and m.status = 'admitted') then
      raise exception 'This bill already has payments. Only an admin can change the discount';
    end if;
    if new.discount > new.subtotal then raise exception 'Discount cannot be more than the bill amount'; end if;
    select st.value into lim from public.settings st where st.key = 'discount_limit_pct';
    if r is distinct from 'admin' and new.subtotal > 0 and new.discount > new.subtotal * coalesce(lim, 100) / 100 then
      raise exception 'A discount above % percent needs an admin', coalesce(lim, 100);
    end if;
  end if;

  total := greatest(new.subtotal - new.discount, 0);
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    if new.paid_total > 0 then raise exception 'Refund the payments before cancelling this bill'; end if;
  elsif old.status = 'cancelled' and r is distinct from 'admin' then
    new.status := 'cancelled';
  else
    new.status := case when total > 0 and new.paid_total >= total then 'paid'
                       when new.paid_total > 0 then 'partial' else 'unpaid' end;
    -- while the patient is still admitted the bill stays open: advances come in and charges keep being added
    if old.admission_id is not null and new.status = 'paid'
       and exists (select 1 from public.admissions m where m.id = old.admission_id and m.status = 'admitted') then
      new.status := 'partial';
    end if;
  end if;

  new.payment_mode := (select y.mode from public.payments y where y.bill_id = old.id and y.kind = 'payment' order by y.id desc limit 1);
  if new.status = 'paid' and old.status <> 'paid' then
    new.paid_at := now(); new.paid_by := uid;
  elsif new.status <> 'paid' then
    new.paid_at := null; new.paid_by := null;
  else
    new.paid_at := old.paid_at; new.paid_by := old.paid_by;
  end if;
  return new;
end $$;
create trigger bill_guard_trg before insert or update on public.bills
  for each row execute function public.bill_guard();

create function public.payment_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.staff_role := public.my_role(); b record;
begin
  if r is null or r not in ('reception','billing','admin') then raise exception 'Not allowed'; end if;
  select x.status, greatest(x.subtotal - x.discount, 0) as total, x.paid_total into b
    from public.bills x where x.id = new.bill_id for update;          -- one payment at a time per bill
  if b.status is null then raise exception 'Bill not found'; end if;
  if b.status = 'cancelled' then raise exception 'This bill is cancelled'; end if;
  new.by := auth.uid(); new.at := now();
  if new.kind = 'payment' and exists (select 1 from public.bills x join public.admissions m on m.id = x.admission_id
                                       where x.id = new.bill_id and m.status = 'admitted') then
    if new.amount > 1000000 then raise exception 'Amount looks wrong'; end if;      -- advance: may be more than the charges so far
  elsif new.kind = 'payment' then
    if not exists (select 1 from public.bill_items i where i.bill_id = new.bill_id) then
      raise exception 'Add at least one item before taking payment';
    end if;
    if new.amount > b.total - b.paid_total then
      raise exception 'Amount is more than the balance due (%)', b.total - b.paid_total;
    end if;
  else
    if r <> 'admin' then raise exception 'Only an admin can approve a refund'; end if;
    if new.amount > b.paid_total then raise exception 'Refund is more than what was paid'; end if;
  end if;
  return new;
end $$;
create trigger payment_guard_trg before insert on public.payments
  for each row execute function public.payment_guard();

create function public.payment_apply() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.bills set paid_total = paid_total where id = new.bill_id;   -- the bill guard re-reads payments and sets the status
  return null;
end $$;
create trigger payment_apply_trg after insert on public.payments
  for each row execute function public.payment_apply();

-- cashier shift
create function public.open_shift() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.my_role()::text, '') not in ('reception','billing','admin') then raise exception 'Not allowed'; end if;
  insert into public.cash_shifts (staff_id) values (auth.uid()) on conflict do nothing;
end $$;
create function public.close_shift(p_counted numeric, p_note text default null) returns public.cash_shifts
language plpgsql security definer set search_path = '' as $$
declare sh public.cash_shifts; c numeric; u numeric; k numeric; o numeric;
begin
  select * into sh from public.cash_shifts x where x.staff_id = auth.uid() and x.closed_at is null for update;
  if sh.id is null then raise exception 'You have no open shift'; end if;
  if p_counted is null or p_counted < 0 then raise exception 'Enter the cash you counted'; end if;
  select coalesce(sum(v) filter (where m = 'cash'), 0), coalesce(sum(v) filter (where m = 'upi'), 0),
         coalesce(sum(v) filter (where m = 'card'), 0), coalesce(sum(v) filter (where m not in ('cash','upi','card')), 0)
    into c, u, k, o
    from (select y.mode as m, case when y.kind = 'payment' then y.amount else -y.amount end as v
            from public.payments y where y.by = auth.uid() and y.at >= sh.opened_at) z;
  update public.cash_shifts x set closed_at = now(), expected_cash = c, expected_upi = u, expected_card = k, expected_other = o,
         counted_cash = p_counted, diff = p_counted - c, note = left(p_note, 200)
   where x.id = sh.id returning * into sh;
  return sh;
end $$;

create function public.expense_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.staff_role := public.my_role(); uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    new.created_by := uid; new.created_at := now();
    new.approved := (r = 'admin'); new.approved_by := case when r = 'admin' then uid end; new.approved_at := case when r = 'admin' then now() end;
    return new;
  end if;
  new.created_by := old.created_by; new.created_at := old.created_at;
  if new.approved and not old.approved then new.approved_by := uid; new.approved_at := now();
  elsif not new.approved then new.approved_by := null; new.approved_at := null;
  else new.approved_by := old.approved_by; new.approved_at := old.approved_at; end if;
  return new;
end $$;
create trigger expense_guard_trg before insert or update on public.expenses
  for each row execute function public.expense_guard();

create function public.lead_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now();
    if new.status = 'booked' then new.status := 'new'; end if;
    new.patient_id := null; new.appointment_id := null;
    if new.callback_date is not null and not new.consent then raise exception 'This person has not agreed to be contacted'; end if;
    return new;
  end if;
  new.created_by := old.created_by; new.created_at := old.created_at; new.updated_at := now();
  if new.callback_date is not null and new.callback_date is distinct from old.callback_date and not new.consent then
    raise exception 'This person has not agreed to be contacted';
  end if;
  if new.status = 'booked' and new.appointment_id is null then
    raise exception 'Use Book appointment to mark an enquiry as booked';
  end if;
  return new;
end $$;
create trigger lead_guard_trg before insert or update on public.leads
  for each row execute function public.lead_guard();

create function public.bill_add_fee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.bill_items (bill_id, description, qty, rate)
  select new.id, 'Consultation fee', 1, d.fee
    from public.appointments a join public.doctors d on d.id = a.doctor_id
   where a.id = new.appointment_id and d.fee > 0;
  return null;
end $$;
create trigger bill_add_fee_trg after insert on public.bills
  for each row execute function public.bill_add_fee();

create function public.bill_item_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  bid bigint := coalesce(new.bill_id, old.bill_id);
  st text;
begin
  select b.status into st from public.bills b where b.id = bid;
  if st is distinct from 'unpaid' and coalesce(public.my_role()::text, '') <> 'admin'
     and not (st = 'partial' and exists (select 1 from public.bills b join public.admissions m on m.id = b.admission_id
                                          where b.id = bid and m.status = 'admitted')) then
    raise exception 'This bill is closed. Items cannot be changed';
  end if;
  if tg_op = 'UPDATE' and new.bill_id <> old.bill_id then raise exception 'Cannot move an item to another bill'; end if;
  return coalesce(new, old);
end $$;
create trigger bill_item_guard_trg before insert or update or delete on public.bill_items
  for each row execute function public.bill_item_guard();

create function public.bill_item_total() returns trigger
language plpgsql security definer set search_path = '' as $$
declare bid bigint := coalesce(new.bill_id, old.bill_id);
begin
  update public.bills b
     set subtotal = (select coalesce(sum(i.amount), 0) from public.bill_items i where i.bill_id = bid)
   where b.id = bid;
  return null;
end $$;
create trigger bill_item_total_trg after insert or update or delete on public.bill_items
  for each row execute function public.bill_item_total();

-- ---------- activity log (written by the database, cannot be edited) ----------
create function public.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sname text; srole text;
  o jsonb; n jsonb; diff jsonb := '{}'::jsonb; k text; summ text;
begin
  select s.full_name, s.role::text into sname, srole from public.staff s where s.id = uid;
  if tg_op = 'UPDATE' then
    o := to_jsonb(old); n := to_jsonb(new);
    for k in select jsonb_object_keys(n) loop
      if k not in ('updated_at','updated_by') and (n -> k) is distinct from (o -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_array(o -> k, n -> k));
      end if;
    end loop;
    if diff = '{}'::jsonb then return new; end if;
    if diff ? 'status' then summ := 'status: ' || (o ->> 'status') || ' -> ' || (n ->> 'status');
    elsif diff ? 'role' then summ := 'role: ' || (o ->> 'role') || ' -> ' || (n ->> 'role');
    else summ := 'changed ' || (select string_agg(x, ', ') from jsonb_object_keys(diff) x);
    end if;
  elsif tg_op = 'INSERT' then
    n := to_jsonb(new); diff := n;
    summ := case when tg_table_name = 'payments' then (n ->> 'kind') || ' ' || (n ->> 'amount') || ' ' || (n ->> 'mode') else 'created' end;
  else
    o := to_jsonb(old); diff := o; summ := 'deleted';
  end if;
  insert into public.activity_log (staff_id, staff_name, role, action, entity, entity_id, summary, details)
  values (uid,
          coalesce(nullif(sname, ''), case when uid is null then 'Website / system' else 'Unknown' end),
          srole, lower(tg_op), tg_table_name, coalesce(n ->> 'id', o ->> 'id'), summ, diff);
  return coalesce(new, old);
end $$;

create trigger audit_patients after insert or update or delete on public.patients for each row execute function public.audit();
create trigger audit_appointments after insert or update or delete on public.appointments for each row execute function public.audit();
create trigger audit_bills after insert or update or delete on public.bills for each row execute function public.audit();
create trigger audit_bill_items after insert or update or delete on public.bill_items for each row execute function public.audit();
create trigger audit_staff after insert or update or delete on public.staff for each row execute function public.audit();
create trigger audit_doctors after insert or update or delete on public.doctors for each row execute function public.audit();
create trigger audit_attendance after insert or update or delete on public.attendance for each row execute function public.audit();
create trigger audit_tasks after insert or update or delete on public.tasks for each row execute function public.audit();
create trigger audit_campaigns after insert or update or delete on public.campaigns for each row execute function public.audit();
create trigger audit_services after insert or update or delete on public.services for each row execute function public.audit();
create trigger audit_payments after insert or update or delete on public.payments for each row execute function public.audit();
create trigger audit_admissions after insert or update or delete on public.admissions for each row execute function public.audit();
create trigger audit_wards after insert or update or delete on public.wards for each row execute function public.audit();
create trigger audit_beds after insert or update or delete on public.beds for each row execute function public.audit();
create trigger audit_shifts after insert or update or delete on public.cash_shifts for each row execute function public.audit();
create trigger audit_expenses after insert or update or delete on public.expenses for each row execute function public.audit();
create trigger audit_leads after insert or update or delete on public.leads for each row execute function public.audit();
create trigger audit_camps after insert or update or delete on public.camps for each row execute function public.audit();
create trigger audit_settings after insert or update or delete on public.settings for each row execute function public.audit();
create trigger audit_leave after insert or update or delete on public.doctor_leave for each row execute function public.audit();

create function public.log_event(p_action text, p_detail text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sname text; srole text;
begin
  if uid is null or p_action not in ('login','logout','export') then return; end if;
  select s.full_name, s.role::text into sname, srole from public.staff s where s.id = uid;
  insert into public.activity_log (staff_id, staff_name, role, action, entity, summary)
  values (uid, coalesce(nullif(sname, ''), 'Unknown'), srole, p_action,
          case when p_action = 'export' then 'export' else 'session' end,
          left(coalesce(nullif(btrim(p_detail), ''), p_action), 160));
end $$;

-- visit reason and clinical notes are not readable from the table; each role gets only what it may see
create function public.clinical_notes(p_ids bigint[]) returns table (appointment_id bigint, reason text, notes text)
language sql stable security definer set search_path = '' as $$
  select a.id,
         a.reason,
         case when r.role = 'admin' or (r.role = 'doctor' and a.doctor_id = r.did) then a.notes end
    from public.appointments a, (select public.my_role() as role, public.my_doctor_id() as did) r
   where a.id = any(p_ids)
     and (r.role in ('reception','admin') or (r.role = 'doctor' and a.doctor_id = r.did))
$$;

-- numbers only, no patient details: for the marketing role
create function public.marketing_summary(p_from date, p_to date)
returns table (source text, heard_from text, bookings bigint, visits bigint, cancelled bigint)
language sql stable security definer set search_path = '' as $$
  select a.source, coalesce(a.heard_from, 'not asked'), count(*),
         count(*) filter (where a.checked_in_at is not null),
         count(*) filter (where a.status in ('cancelled','no_show'))
    from public.appointments a
   where (select public.my_role()) in ('marketing','admin') and a.appt_date between p_from and p_to
   group by 1, 2
$$;

-- free / taken time slots for a doctor on a date (times only, no patient details)
create function public.doctor_slots(p_doctor bigint, p_date date) returns table (slot time, free boolean)
language sql stable security definer set search_path = '' as $$
  select g::time,
         not exists (select 1 from public.appointments a
                      where a.doctor_id = p_doctor and a.appt_date = p_date and a.slot_time = g::time
                        and a.status not in ('cancelled','no_show'))
    from public.doctor_sessions s,
         generate_series(p_date + s.start_time, p_date + s.end_time - make_interval(mins => s.slot_minutes),
                         make_interval(mins => s.slot_minutes)) g
   where s.doctor_id = p_doctor and s.weekday = extract(dow from p_date)::int
     and not exists (select 1 from public.doctor_leave l where l.doctor_id = p_doctor and p_date between l.from_date and l.to_date)
   order by 1
$$;

-- attendance: the server clock decides the time, staff cannot type it
create function public.clock_in() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(public.my_role()::text, 'pending') = 'pending' then raise exception 'Not allowed'; end if;
  insert into public.attendance (staff_id, work_date) values (auth.uid(), (now() at time zone 'Asia/Kolkata')::date)
  on conflict (staff_id, work_date) do nothing;
end $$;
create function public.clock_out() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.attendance set out_at = now()
   where staff_id = auth.uid() and work_date = (now() at time zone 'Asia/Kolkata')::date and out_at is null;
end $$;

create function public.task_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.staff_role := public.my_role();
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now(); new.status := 'open'; new.done_at := null;
    return new;
  end if;
  new.created_by := old.created_by; new.created_at := old.created_at;
  if auth.uid() is not null and r is distinct from 'admin'
     and (new.title, new.details, new.assigned_to, new.due_date) is distinct from (old.title, old.details, old.assigned_to, old.due_date) then
    raise exception 'Only an admin can change a task. You can mark it done';
  end if;
  if new.status = 'done' and old.status <> 'done' then new.done_at := now();
  elsif new.status <> 'done' then new.done_at := null;
  else new.done_at := old.done_at; end if;
  return new;
end $$;
create trigger task_guard_trg before insert or update on public.tasks
  for each row execute function public.task_guard();

create function public.admit_patient(p_patient bigint, p_doctor bigint, p_bed bigint) returns bigint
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

-- doctor payout = the doctor's share of money actually collected for their visits
create function public.doctor_payouts(p_from date, p_to date)
returns table (doctor_id bigint, doctor text, speciality text, visits bigint, collected numeric, payout_pct numeric, payout numeric)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, d.speciality,
         (select count(*) from public.appointments a where a.doctor_id = d.id and a.appt_date between p_from and p_to and a.checked_in_at is not null),
         coalesce(c.amt, 0), d.payout_pct, round(coalesce(c.amt, 0) * d.payout_pct / 100, 2)
    from public.doctors d
    left join (select a.doctor_id, sum(case when y.kind = 'payment' then y.amount else -y.amount end) as amt
                 from public.payments y join public.bills b on b.id = y.bill_id
                 join lateral (select coalesce((select x.doctor_id from public.appointments x where x.id = b.appointment_id),
                                               (select m.doctor_id from public.admissions m where m.id = b.admission_id)) as doctor_id) a on true
                where (y.at at time zone 'Asia/Kolkata')::date between p_from and p_to group by 1) c on c.doctor_id = d.id
   where (select public.my_role()) = 'admin'
   order by 5 desc, 2
$$;

-- owner dashboard: one call, optional doctor / department filter
create function public.owner_summary(p_from date, p_to date, p_doctor bigint default null, p_speciality text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Not allowed'; end if;
  with ap as (
    select a.id, a.appt_date, a.status, a.source, a.checked_in_at, a.doctor_id, d.name as doctor, d.speciality
      from public.appointments a join public.doctors d on d.id = a.doctor_id
     where (p_doctor is null or a.doctor_id = p_doctor) and (p_speciality is null or d.speciality = p_speciality)),
  bd as (   -- which doctor each bill belongs to, OPD or IPD
    select b.id, d.id as doctor_id
      from public.bills b
      left join public.appointments a on a.id = b.appointment_id
      left join public.admissions m on m.id = b.admission_id
      join public.doctors d on d.id = coalesce(a.doctor_id, m.doctor_id)
     where (p_doctor is null or d.id = p_doctor) and (p_speciality is null or d.speciality = p_speciality)),
  bl as (   -- revenue: what was billed in the period
    select b.id, bd.doctor_id, greatest(b.subtotal - b.discount, 0) as total, b.due
      from public.bills b join bd on bd.id = b.id
     where b.status <> 'cancelled' and (b.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
  py as (   -- cash in: money received in the period, whenever the bill was made
    select (y.at at time zone 'Asia/Kolkata')::date as day, bd.doctor_id, y.mode,
           case when y.kind = 'payment' then y.amount else -y.amount end as v
      from public.payments y join bd on bd.id = y.bill_id
     where (y.at at time zone 'Asia/Kolkata')::date between p_from and p_to),
  ex as (
    select e.category, e.amount from public.expenses e
     where e.approved and e.exp_date between p_from and p_to and p_doctor is null and p_speciality is null),
  due_all as (   -- money still owed on every open bill, not only this period
    select coalesce(sum(b.due), 0) as v from public.bills b join bd on bd.id = b.id where b.status in ('unpaid','partial') and b.subtotal > 0)
  select jsonb_build_object(
    'bookings', (select count(*) from ap where appt_date between p_from and p_to),
    'online_requests', (select count(*) from ap where appt_date between p_from and p_to and source = 'website'),
    'visits', (select count(*) from ap where appt_date between p_from and p_to and checked_in_at is not null),
    'admitted_now', (select count(*) from public.admissions m where m.status = 'admitted'),
    'beds', (select count(*) from public.beds b join public.wards w on w.id = b.ward_id where b.active and w.active),
    'cancelled', (select count(*) from ap where appt_date between p_from and p_to and status in ('cancelled','no_show')),
    'revenue', (select coalesce(sum(total), 0) from bl),
    'collected', (select coalesce(sum(v), 0) from py),
    'dues_period', (select coalesce(sum(due), 0) from bl),
    'dues_all', (select v from due_all),
    'expenses', (select coalesce(sum(amount), 0) from ex),
    'has_expenses', (p_doctor is null and p_speciality is null),
    'by_mode', (select coalesce(jsonb_object_agg(mode, v), '{}'::jsonb) from (select mode, sum(v) as v from py group by 1) m),
    'by_expense', (select coalesce(jsonb_object_agg(category, v), '{}'::jsonb) from (select category, sum(amount) as v from ex group by 1) m),
    'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', g.day, 'visits', (select count(*) from ap where ap.appt_date = g.day and ap.checked_in_at is not null),
                 'collected', (select coalesce(sum(v), 0) from py where py.day = g.day)) order by g.day), '[]'::jsonb)
                 from (select generate_series(p_from, least(p_to, p_from + 92), interval '1 day')::date as day) g),
    'by_doctor', (select coalesce(jsonb_agg(x order by (x ->> 'collected')::numeric desc), '[]'::jsonb) from (
        select jsonb_build_object('doctor', d.name, 'speciality', d.speciality,
                 'visits', (select count(*) from ap where ap.doctor_id = d.id and ap.appt_date between p_from and p_to and ap.checked_in_at is not null),
                 'revenue', (select coalesce(sum(total), 0) from bl where bl.doctor_id = d.id),
                 'collected', (select coalesce(sum(v), 0) from py where py.doctor_id = d.id),
                 'dues', (select coalesce(sum(due), 0) from bl where bl.doctor_id = d.id)) as x
          from public.doctors d
         where exists (select 1 from ap where ap.doctor_id = d.id and ap.appt_date between p_from and p_to)
            or exists (select 1 from py where py.doctor_id = d.id) or exists (select 1 from bl where bl.doctor_id = d.id)) q)
  ) into res;
  return res;
end $$;

-- website "call me back" form
create function public.submit_enquiry(p_name text, p_phone text, p_interest text, p_consent boolean default false) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  lid bigint;
begin
  if char_length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := right(v_phone, 10); end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter your name'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Please enter a valid 10 digit mobile number'; end if;
  if (select count(*) from public.leads l where l.phone = v_phone and l.source = 'website' and l.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'We already have your request. We will call you soon';
  end if;
  if (select count(*) from public.leads l where l.source = 'website' and l.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'The form is busy right now. Please call the hospital';
  end if;
  insert into public.leads (full_name, phone, source, interest, consent)
  values (v_name, v_phone, 'website', left(btrim(coalesce(p_interest, '')), 200), coalesce(p_consent, false)) returning id into lid;
  return lid;
end $$;

-- turn an enquiry into an appointment without making a second copy of the patient
create function public.convert_lead(p_lead bigint, p_doctor bigint, p_date date, p_slot time default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare l public.leads; pid bigint; aid bigint;
begin
  if coalesce(public.my_role()::text, '') not in ('reception','admin') then raise exception 'Only the front desk can book appointments'; end if;
  select * into l from public.leads x where x.id = p_lead for update;
  if l.id is null then raise exception 'Enquiry not found'; end if;
  if l.appointment_id is not null then raise exception 'This enquiry is already booked'; end if;
  select p.id into pid from public.patients p where p.phone = l.phone and lower(p.full_name) = lower(l.full_name) order by p.id limit 1;
  if pid is null then
    insert into public.patients (full_name, phone, comm_consent, consent_at)
    values (l.full_name, l.phone, l.consent, case when l.consent then now() end) returning id into pid;
  end if;
  begin
    insert into public.appointments (patient_id, doctor_id, appt_date, slot_time, reason, source, heard_from, status)
    values (pid, p_doctor, p_date, p_slot, l.interest, 'phone', case when l.source = 'phone' then null else l.source end, 'confirmed')
    returning id into aid;
  exception when unique_violation then
    raise exception 'That time slot was just taken. Please pick another time';
  end;
  update public.leads set status = 'booked', patient_id = pid, appointment_id = aid where id = p_lead;
  return aid;
end $$;

-- marketing: bookings, visits, spend and cost per visit by channel (numbers only)
create function public.marketing_channels(p_from date, p_to date)
returns table (channel text, enquiries bigint, bookings bigint, visits bigint, spend numeric, cost_per_visit numeric)
language sql stable security definer set search_path = '' as $$
  with a as (
    select coalesce(x.heard_from, 'not asked') as ch, count(*) as b, count(*) filter (where x.checked_in_at is not null) as v
      from public.appointments x where x.appt_date between p_from and p_to group by 1),
  c as (  -- a campaign's spend is spread evenly over its days; only the days inside the period count
    select k.channel as ch,
           sum(k.spend * (least(k.to_date, p_to) - greatest(k.from_date, p_from) + 1)::numeric / (k.to_date - k.from_date + 1)) as s
      from public.campaigns k where k.from_date <= p_to and k.to_date >= p_from group by 1),
  e as (
    select case when l.source = 'phone' then 'not asked' else l.source end as ch, count(*) as n
      from public.leads l where (l.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to group by 1),
  k as (select ch from a union select ch from c union select ch from e)
  select k.ch, coalesce(e.n, 0), coalesce(a.b, 0), coalesce(a.v, 0), round(coalesce(c.s, 0), 2),
         case when coalesce(a.v, 0) > 0 and c.s is not null then round(c.s / a.v, 2) end
    from k left join a on a.ch = k.ch left join c on c.ch = k.ch left join e on e.ch = k.ch
   where (select public.my_role()) in ('marketing','admin')
$$;

-- full-range totals per person for the admin activity screen
create function public.activity_summary(p_from timestamptz, p_to timestamptz)
returns table (staff_id uuid, staff_name text, role text, total bigint, booked bigint, checkin bigint,
               consult bigint, paid bigint, checkout bigint, first_at timestamptz, last_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.staff_id, max(l.staff_name), max(l.role), count(*),
         count(*) filter (where l.entity = 'appointments' and l.action = 'insert'),
         count(*) filter (where l.entity = 'appointments' and l.summary like '%-> checked_in'),
         count(*) filter (where l.entity = 'appointments' and l.summary like '%-> completed'),
         count(*) filter (where l.entity = 'bills' and l.summary like '%-> paid'),
         count(*) filter (where l.entity = 'appointments' and l.summary like '%-> checked_out'),
         min(l.at), max(l.at)
    from public.activity_log l
   where (select public.my_role()) = 'admin' and l.at >= p_from and l.at <= p_to
   group by l.staff_id
$$;

-- ---------- public website booking ----------
create function public.book_appointment(
  p_name text, p_phone text, p_age int, p_gender text, p_doctor_id bigint, p_date date, p_reason text,
  p_consent boolean default false, p_heard text default null, p_slot time default null
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  pid bigint; aid bigint;
begin
  if char_length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := right(v_phone, 10); end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter the patient name'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Please enter a valid 10 digit mobile number'; end if;
  if p_age is not null and p_age not between 0 and 120 then raise exception 'Please check the age'; end if;
  if p_gender is not null and p_gender not in ('M','F','O') then p_gender := null; end if;
  if p_date is null or p_date < today or p_date > today + 30 then raise exception 'Please choose a date within the next 30 days'; end if;
  if not exists (select 1 from public.doctors d where d.id = p_doctor_id and d.active) then raise exception 'Please choose a doctor'; end if;

  if (select count(*) from public.appointments a join public.patients p on p.id = a.patient_id
       where p.phone = v_phone and a.source = 'website' and a.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'Too many requests from this number. Please call the hospital';
  end if;
  if (select count(*) from public.appointments a
       where a.source = 'website' and a.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Online booking is busy right now. Please call the hospital';
  end if;

  select p.id into pid from public.patients p
   where p.phone = v_phone and lower(p.full_name) = lower(v_name) order by p.id limit 1;
  if p_heard is not null and p_heard not in ('google','meta','website','referral','camp','walk_by','other') then p_heard := 'other'; end if;
  if pid is null then
    insert into public.patients (full_name, phone, age, gender, comm_consent, consent_at)
    values (v_name, v_phone, p_age, p_gender, coalesce(p_consent, false), case when p_consent then now() end) returning id into pid;
  elsif p_consent then
    update public.patients set comm_consent = true, consent_at = coalesce(consent_at, now()) where id = pid and not opt_out;
  end if;
  begin
    insert into public.appointments (patient_id, doctor_id, appt_date, slot_time, reason, source, heard_from, status)
    values (pid, p_doctor_id, p_date, p_slot, left(btrim(coalesce(p_reason, '')), 300), 'website', p_heard, 'requested')
    returning id into aid;
  exception when unique_violation then
    raise exception 'That time was just booked by someone else. Please choose another time';
  end;
  return aid;
end $$;

-- ---------- row level security ----------
alter table public.doctors enable row level security;
alter table public.admin_emails enable row level security;
alter table public.staff enable row level security;
alter table public.patients enable row level security;
alter table public.appointments enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.activity_log enable row level security;
alter table public.doctor_sessions enable row level security;
alter table public.doctor_leave enable row level security;
alter table public.services enable row level security;

alter table public.wards enable row level security;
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

alter table public.payments enable row level security;
alter table public.settings enable row level security;
alter table public.cash_shifts enable row level security;
alter table public.expenses enable row level security;
alter table public.camps enable row level security;
alter table public.leads enable row level security;

create policy payments_read on public.payments for select to authenticated using ((select public.my_role()) in ('reception','billing','admin'));
create policy payments_ins on public.payments for insert to authenticated with check ((select public.my_role()) in ('reception','billing','admin'));
create policy settings_read on public.settings for select to authenticated using ((select public.my_role()) in ('reception','billing','admin'));
create policy settings_upd on public.settings for update to authenticated using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy shifts_read on public.cash_shifts for select to authenticated using (staff_id = (select auth.uid()) or (select public.my_role()) = 'admin');
create policy expenses_read on public.expenses for select to authenticated using (created_by = (select auth.uid()) or (select public.my_role()) = 'admin');
create policy expenses_ins on public.expenses for insert to authenticated with check ((select public.my_role()) in ('reception','billing','admin'));
create policy expenses_upd on public.expenses for update to authenticated using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy camps_read on public.camps for select to authenticated using ((select public.my_role()) in ('reception','marketing','admin'));
create policy camps_ins on public.camps for insert to authenticated with check ((select public.my_role()) in ('marketing','admin'));
create policy leads_read on public.leads for select to authenticated using ((select public.my_role()) in ('reception','marketing','admin'));
create policy leads_ins on public.leads for insert to authenticated with check ((select public.my_role()) in ('reception','marketing','admin'));
create policy leads_upd on public.leads for update to authenticated
  using ((select public.my_role()) in ('reception','marketing','admin')) with check ((select public.my_role()) in ('reception','marketing','admin'));

alter table public.attendance enable row level security;
alter table public.tasks enable row level security;
alter table public.campaigns enable row level security;

create policy attendance_read on public.attendance for select to authenticated
  using (staff_id = (select auth.uid()) or (select public.my_role()) = 'admin');
create policy tasks_read on public.tasks for select to authenticated
  using (assigned_to = (select auth.uid()) or (select public.my_role()) = 'admin');
create policy tasks_ins on public.tasks for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy tasks_upd on public.tasks for update to authenticated
  using (assigned_to = (select auth.uid()) or (select public.my_role()) = 'admin')
  with check (assigned_to = (select auth.uid()) or (select public.my_role()) = 'admin');
create policy campaigns_read on public.campaigns for select to authenticated using ((select public.my_role()) in ('marketing','admin'));
create policy campaigns_ins on public.campaigns for insert to authenticated with check ((select public.my_role()) in ('marketing','admin'));
create policy campaigns_upd on public.campaigns for update to authenticated
  using ((select public.my_role()) in ('marketing','admin')) with check ((select public.my_role()) in ('marketing','admin'));
create policy campaigns_del on public.campaigns for delete to authenticated using ((select public.my_role()) in ('marketing','admin'));

create policy sessions_read on public.doctor_sessions for select to anon, authenticated using (true);
create policy sessions_ins on public.doctor_sessions for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy sessions_del on public.doctor_sessions for delete to authenticated using ((select public.my_role()) = 'admin');
create policy leave_read on public.doctor_leave for select to authenticated
  using ((select public.my_role()) in ('reception','doctor','billing','admin'));
create policy leave_ins on public.doctor_leave for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy leave_del on public.doctor_leave for delete to authenticated using ((select public.my_role()) = 'admin');
create policy services_read on public.services for select to authenticated
  using ((select public.my_role()) in ('reception','billing','admin'));
create policy services_ins on public.services for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy services_upd on public.services for update to authenticated
  using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');

create policy doctors_read on public.doctors for select to anon, authenticated
  using (active or (select public.my_role()) = 'admin');
create policy doctors_admin_ins on public.doctors for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy doctors_admin_upd on public.doctors for update to authenticated
  using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');

create policy staff_read on public.staff for select to authenticated
  using (id = (select auth.uid()) or (select public.my_role()) in ('reception','doctor','billing','marketing','admin'));
create policy staff_admin_upd on public.staff for update to authenticated
  using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');

create policy patients_read on public.patients for select to authenticated
  using ((select public.my_role()) in ('reception','billing','admin')
         or ((select public.my_role()) = 'doctor' and (exists (
               select 1 from public.appointments a
                where a.patient_id = patients.id and a.doctor_id = (select public.my_doctor_id()))
           or exists (select 1 from public.admissions m where m.patient_id = patients.id and m.doctor_id = (select public.my_doctor_id())))));
create policy patients_ins on public.patients for insert to authenticated
  with check ((select public.my_role()) in ('reception','admin'));
create policy patients_upd on public.patients for update to authenticated
  using ((select public.my_role()) in ('reception','admin')) with check ((select public.my_role()) in ('reception','admin'));

create policy appt_read on public.appointments for select to authenticated
  using ((select public.my_role()) in ('reception','billing','admin')
         or ((select public.my_role()) = 'doctor' and doctor_id = (select public.my_doctor_id())));
create policy appt_ins on public.appointments for insert to authenticated
  with check ((select public.my_role()) in ('reception','admin'));
create policy appt_upd on public.appointments for update to authenticated
  using ((select public.my_role()) in ('reception','billing','admin')
         or ((select public.my_role()) = 'doctor' and doctor_id = (select public.my_doctor_id())))
  with check ((select public.my_role()) in ('reception','billing','admin')
         or ((select public.my_role()) = 'doctor' and doctor_id = (select public.my_doctor_id())));

create policy bills_read on public.bills for select to authenticated
  using ((select public.my_role()) in ('reception','billing','admin'));
create policy bills_ins on public.bills for insert to authenticated
  with check ((select public.my_role()) in ('reception','billing','admin'));
create policy bills_upd on public.bills for update to authenticated
  using ((select public.my_role()) in ('reception','billing','admin')) with check ((select public.my_role()) in ('reception','billing','admin'));

create policy items_read on public.bill_items for select to authenticated
  using ((select public.my_role()) in ('reception','billing','admin'));
create policy items_ins on public.bill_items for insert to authenticated
  with check ((select public.my_role()) in ('reception','billing','admin'));
create policy items_upd on public.bill_items for update to authenticated
  using ((select public.my_role()) in ('reception','billing','admin')) with check ((select public.my_role()) in ('reception','billing','admin'));
create policy items_del on public.bill_items for delete to authenticated
  using ((select public.my_role()) in ('reception','billing','admin'));

create policy log_admin_read on public.activity_log for select to authenticated
  using ((select public.my_role()) = 'admin');

-- ---------- grants ----------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.doctors to anon, authenticated;
grant insert, update on public.doctors to authenticated;
grant select, update on public.staff to authenticated;
grant select, insert, update on public.patients, public.bills to authenticated;
-- appointments: everything except reason and notes is readable; those two go through clinical_notes()
grant insert, update on public.appointments to authenticated;
grant select (id, patient_id, doctor_id, appt_date, appt_time, source, heard_from, slot_time, priority, status, token_no,
              confirmed_at, checked_in_at, consult_start_at, consult_end_at, checked_out_at, cancelled_at,
              created_at, created_by, updated_at, updated_by) on public.appointments to authenticated;
grant select on public.doctor_sessions to anon, authenticated;
grant insert, delete on public.doctor_sessions to authenticated;
grant select, insert, delete on public.doctor_leave to authenticated;
grant select, insert, update on public.services to authenticated;
grant select, insert on public.payments to authenticated;
grant select, insert, update on public.wards, public.beds to authenticated;
grant select on public.admissions, public.bed_moves to authenticated;
grant execute on function public.admit_patient(bigint, bigint, bigint), public.transfer_bed(bigint, bigint), public.room_charges(bigint), public.discharge_patient(bigint) to authenticated;
grant select, update on public.settings to authenticated;
grant select on public.cash_shifts to authenticated;
grant select, insert, update on public.expenses to authenticated;
grant select, insert on public.camps to authenticated;
grant select, insert, update on public.leads to authenticated;
grant execute on function public.open_shift(), public.close_shift(numeric, text) to authenticated;
grant execute on function public.doctor_payouts(date, date) to authenticated;
grant execute on function public.owner_summary(date, date, bigint, text) to authenticated;
grant execute on function public.convert_lead(bigint, bigint, date, time) to authenticated;
grant execute on function public.submit_enquiry(text, text, text, boolean) to anon, authenticated;
grant select on public.attendance to authenticated;
grant select, insert, update on public.tasks to authenticated;
grant select, insert, update, delete on public.campaigns to authenticated;
grant execute on function public.clock_in(), public.clock_out() to authenticated;
grant execute on function public.marketing_channels(date, date) to authenticated;
grant select, insert, update, delete on public.bill_items to authenticated;
grant select on public.activity_log to authenticated;
grant execute on function public.my_role(), public.my_doctor_id() to authenticated, anon;
grant execute on function public.log_event(text, text) to authenticated;
grant execute on function public.clinical_notes(bigint[]) to authenticated;
grant execute on function public.marketing_summary(date, date) to authenticated;
grant execute on function public.activity_summary(timestamptz, timestamptz) to authenticated;
grant execute on function public.book_appointment(text, text, int, text, bigint, date, text, boolean, text, time) to anon, authenticated;
grant execute on function public.doctor_slots(bigint, date) to anon, authenticated;

-- ---------- seed ----------
insert into public.admin_emails (email) values ('jadhavshreyas0145@gmail.com');

insert into public.doctors (speciality, name, qualification, timing, sort) values
 ('Physician','Dr. Hussain Ahmed Siddiqui','MBBS, MD, DNB','Mon–Sat: 3–5 pm; 8–10 pm by appointment',1),
 ('Physician','Dr. Nazia Bhatti','MBBS, MD (Medicine)','Mon–Sat: 6–7 pm',2),
 ('General Surgery','Dr. Rajeev Naik','MBBS, MS (Gen. Surgery), FICS, FIAGES','Mon–Sat: 9–10 pm',3),
 ('General Surgery','Dr. Sonam Devlekar','MBBS, MS, DNB (Gen. Surgery), FIAGES, FMAS','Mon–Sat: 4:30–5:30 pm',4),
 ('General Surgery','Dr. Suyog Shetye','MBBS, MS (Gen. Surgery), FICS, FIAGES','Mon, Tue & Thu: 7–8 pm',5),
 ('General Surgery','Dr. Swapnadeep S. Thale','MBBS, MS (General Surgery); laparoscopic surgeon','Mon–Sat: 4:30–6 pm; Tue: 1–2 pm',6),
 ('Gynecology','Dr. Disha Jain','MBBS, MS (OBGY), DNB (OBGY); laparoscopy surgeon','Mon–Sat: 3–5 pm',7),
 ('Gynecology','Dr. Vinit R. Dhadke','MS (Obstetrics & Gynecology), FMAS; laparoscopy surgeon','2–3 pm by appointment',8),
 ('Dermatology','Dr. Snehal Hadawale','Skin, aesthetics & trichology','Mon–Sat: 2–3 pm by appointment',9),
 ('Orthopedic Surgery','Dr. Swapnil Tambe','Orthopedic surgeon','Mon–Sat: 9:30–10:30 pm',10),
 ('Orthopedic Surgery','Dr. Amey Adate','DNB (Ortho), MRCS (Edinburgh), FIJR, FISS','Mon–Sat: 7–8 pm',11),
 ('Chest Physician','Dr. Neel S. Mehta','MBBS, DNB (Chest), DTCD','Mon–Sat: by appointment',12),
 ('Chest Physician','Dr. Tanvi Bhatt','MBBS, MD, DNB (Chest)','Mon–Sat: by appointment',13),
 ('ENT','Dr. Kishorilal D. Gyani','','Mon–Sat: 8–9 pm',14),
 ('Pediatrics','Dr. Prashant Jain','MBBS, MD (Pediatrics)','Mon–Sat: 6–7 pm',15),
 ('Pediatric Surgery','Dr. Mehta','MBBS, DNB (Gen. Surgery), MCh (Paediatric Surgery), MNAMS','Mon–Sat: 5:30–6:30 pm',16),
 ('Cardiology','Dr. Deepak Shejol','MBBS, MD, DM, DNB','Mon–Sat: by appointment',17),
 ('Nephrology','Dr. Amjad Pathan','MD','Mon–Sat: by appointment',18),
 ('Nephrology','Dr. Sandeep Bhurke','MBBS, MD, DNB','Mon–Sat: 6–7 pm by appointment',19),
 ('Physiotherapy','Dr. Meeta Sharma','BPTh (Mumbai)','Mon–Sat: 9–10 am',20),
 ('Psychiatry','Dr. Aslam Khan','MBBS, DPM','Mon–Sat: 12:30–1:30 pm',21),
 ('Urology','Dr. Rushab Daga','','Daily by appointment',22),
 ('Gastroenterology','Dr. Rishikesh N. Malokar','MBBS, MD, DNB','Mon–Sat: by appointment',23),
 ('Gastroenterology','Dr. Sachet Chandak','MBBS, MD, DM','Mon–Sat: by appointment',24),
 ('Neuro & Spine Surgery','Dr. Mazhar Khan Mulla','MBBS, MS, MCh (Neurosurgery)','Mon–Sat: by appointment',25),
 ('Neuro & Spine Surgery','Dr. Prakash Palave','MBBS, MS, MCh (Neurosurgery)','Mon–Sat: by appointment',26),
 ('Oncology','Dr. Deep Vora','MBBS; medical oncologist & hemato-oncologist','Mon–Sat: by appointment',27);

update public.doctors set on_call = true where timing ilike '%on call%';

-- price list: the admin sets the rates in the portal
insert into public.services (name) values
 ('Registration'),('Follow-up consultation'),('Dressing'),('Injection'),('ECG'),('X-Ray'),
 ('Blood test'),('Physiotherapy session'),('Procedure charges');

insert into public.settings (key, value) values ('discount_limit_pct', 20);

-- ASSUMED wards, beds and rates (the hospital has not confirmed these): change them in Doctors & prices
insert into public.wards (name, kind, daily_rate) values ('General ward', 'general', 1000), ('Private room', 'private', 2500), ('ICU', 'icu', 5000);
insert into public.beds (ward_id, label) select 1, 'G' || g from generate_series(1, 10) g;
insert into public.beds (ward_id, label) select 2, 'P' || g from generate_series(1, 4) g;
insert into public.beds (ward_id, label) select 3, 'ICU' || g from generate_series(1, 2) g;
