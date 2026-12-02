-- Care Multispeciality Hospital: second step of the database.
-- Run AFTER schema.sql. Adds: patient accounts, booking references, online (Razorpay) payments,
-- message outbox + reminders, chatbot FAQs, website content, specialities with Hindi/Marathi names.
-- Nothing in schema.sql is dropped. Two functions are replaced (handle_new_user, patient_guard)
-- and two CHECK lists get one more value ('online' as a payment mode).

-- ============================================================ settings
insert into public.settings (key, value) values
  ('online_pay_enabled', 0),         -- turn to 1 only after the Razorpay keys are set
  ('auto_confirm_on_payment', 1),    -- a paid request becomes a confirmed appointment
  ('advance_booking_days', 30),
  ('booking_cutoff_minutes', 30),    -- a same-day time slot must be at least this far ahead
  ('cancel_cutoff_hours', 2)         -- patients can cancel / ask to move up to this long before the slot
on conflict (key) do nothing;

-- ============================================================ rate limits
create table public.rate_limits (
  key text not null,
  bucket timestamptz not null,
  hits int not null default 0,
  primary key (key, bucket)
);

create function public.req_ip() returns text
language sql stable set search_path = '' as $$
  select md5(coalesce(nullif(btrim(split_part(
           coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), ''), 'unknown'))
$$;

-- true = allowed, false = over the limit
create function public.rate_hit(p_key text, p_limit int, p_window_secs int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int; b timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_secs) * p_window_secs);
begin
  insert into public.rate_limits as r (key, bucket, hits) values (left(p_key, 120), b, 1)
    on conflict (key, bucket) do update set hits = r.hits + 1 returning r.hits into n;
  if random() < 0.02 then delete from public.rate_limits where bucket < now() - interval '2 days'; end if;
  return n <= p_limit;
end $$;

-- ============================================================ specialities + doctor profile fields
create table public.specialities (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(name) between 2 and 60),
  description text check (char_length(description) <= 600),
  image text check (char_length(image) <= 300),
  is_active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
-- Hindi / Marathi wording. reviewed = false until the hospital has checked it.
create table public.speciality_i18n (
  speciality_id bigint not null references public.specialities(id) on delete cascade,
  language text not null check (language in ('hi','mr')),
  name text not null check (char_length(name) between 2 and 60),
  description text check (char_length(description) <= 600),
  reviewed boolean not null default false,
  primary key (speciality_id, language)
);

insert into public.specialities (name, sort)
  select d.speciality, min(d.sort) from public.doctors d group by d.speciality order by 2;

alter table public.doctors
  add column speciality_id bigint references public.specialities(id),
  add column experience_years int check (experience_years between 0 and 70),
  add column description text check (char_length(description) <= 1000),
  add column profile_image text check (char_length(profile_image) <= 300),
  add column languages text[],
  add column updated_at timestamptz;
update public.doctors d set speciality_id = s.id from public.specialities s where s.name = d.speciality;
create index doctors_speciality_idx on public.doctors(speciality_id);

-- the website still reads doctors.speciality (text); keep text and id in step
create function public.doctor_spec_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  if tg_op = 'UPDATE' and new.speciality_id is distinct from old.speciality_id and new.speciality_id is not null then
    select s.name into new.speciality from public.specialities s where s.id = new.speciality_id;
  else
    select s.id into new.speciality_id from public.specialities s where lower(s.name) = lower(btrim(new.speciality));
    if new.speciality_id is null then
      insert into public.specialities (name) values (btrim(new.speciality)) returning id into new.speciality_id;
    end if;
  end if;
  return new;
end $$;
create trigger doctor_spec_sync_trg before insert or update on public.doctors
  for each row execute function public.doctor_spec_sync();

-- ============================================================ patient accounts
alter table public.patients
  add column auth_user_id uuid unique references auth.users(id) on delete set null,
  add column email text check (email is null or (char_length(email) <= 120 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  add column lang text not null default 'en' check (lang in ('en','hi','mr')),
  add column notify_channel text not null default 'whatsapp' check (notify_channel in ('whatsapp','sms','email','none')),
  add column updated_at timestamptz;

-- A login made on the patient page (or with a phone number) is a patient, never staff.
-- Staff logins still wait for an admin to give them a role.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or coalesce(new.raw_user_meta_data ->> 'kind', '') = 'patient' then
    return new;
  end if;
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

-- the link between a login and a patient record is set by the system only
create or replace function public.patient_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare linking boolean := coalesce(current_setting('care.link', true), '') = '1';
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid(); new.created_at := now();
    if not linking then new.auth_user_id := null; end if;
  else
    new.created_by := old.created_by; new.created_at := old.created_at; new.updated_at := now();
    if not linking then new.auth_user_id := old.auth_user_id; end if;
  end if;
  return new;
end $$;

create function public.my_patient_id() returns bigint
language sql stable security definer set search_path = '' as $$
  select p.id from public.patients p where p.auth_user_id = (select auth.uid())
$$;

-- first visit to the patient page: make my own record. It never attaches to an older record
-- with the same phone number, because the phone number typed here is not proven to be mine.
-- The front desk can join the two after checking identity (link_patient_account).
create function public.patient_register(
  p_name text, p_phone text, p_age int default null, p_gender text default null,
  p_consent boolean default false, p_lang text default 'en'
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_email text; pid bigint;
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select p.id into pid from public.patients p where p.auth_user_id = uid;
  if pid is not null then return pid; end if;
  if char_length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := right(v_phone, 10); end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter your name'; end if;
  if v_phone !~ '^[6-9][0-9]{9}$' then raise exception 'Please enter a valid 10 digit mobile number'; end if;
  if p_age is not null and p_age not between 0 and 120 then raise exception 'Please check the age'; end if;
  if p_gender is not null and p_gender not in ('M','F','O') then p_gender := null; end if;
  if p_lang is null or p_lang not in ('en','hi','mr') then p_lang := 'en'; end if;
  select u.email into v_email from auth.users u where u.id = uid;
  perform set_config('care.link', '1', true);
  insert into public.patients (full_name, phone, age, gender, comm_consent, consent_at, auth_user_id, email, lang)
  values (v_name, v_phone, p_age, p_gender, coalesce(p_consent, false), case when p_consent then now() end, uid, v_email, p_lang)
  returning id into pid;
  perform set_config('care.link', '', true);
  return pid;
end $$;

create function public.my_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'phone', p.phone, 'email', p.email, 'age', p.age,
           'gender', p.gender, 'address', p.address, 'lang', p.lang, 'notify_channel', p.notify_channel,
           'comm_consent', p.comm_consent)
    from public.patients p where p.auth_user_id = (select auth.uid())
$$;

-- the mobile number is the identity at the front desk, so a patient cannot change it here
create function public.patient_update_profile(
  p_name text, p_age int, p_gender text, p_address text, p_lang text, p_channel text, p_consent boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare pid bigint := public.my_patient_id();
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if pid is null then raise exception 'Please finish your profile first'; end if;
  if char_length(v_name) not between 2 and 80 then raise exception 'Please enter your name'; end if;
  if p_age is not null and p_age not between 0 and 120 then raise exception 'Please check the age'; end if;
  if p_gender is not null and p_gender not in ('M','F','O') then p_gender := null; end if;
  if p_lang is null or p_lang not in ('en','hi','mr') then p_lang := 'en'; end if;
  if p_channel is null or p_channel not in ('whatsapp','sms','email','none') then p_channel := 'whatsapp'; end if;
  update public.patients set full_name = v_name, age = p_age, gender = p_gender,
         address = nullif(left(btrim(coalesce(p_address, '')), 200), ''), lang = p_lang, notify_channel = p_channel,
         comm_consent = coalesce(p_consent, false),
         consent_at = case when p_consent then coalesce(consent_at, now()) end
   where id = pid;
end $$;

-- front desk, after checking identity: join a login to the record the hospital already has
create function public.link_patient_account(p_patient bigint, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid; other bigint;
begin
  if public.my_role() is null or public.my_role() not in ('reception','admin') then raise exception 'Not allowed'; end if;
  select u.id into uid from auth.users u where lower(u.email) = lower(btrim(p_email));
  if uid is null then raise exception 'No login found with that email. Ask the patient to sign in on the website once'; end if;
  if exists (select 1 from public.staff s where s.id = uid) then raise exception 'That email belongs to a staff login'; end if;
  if not exists (select 1 from public.patients p where p.id = p_patient) then raise exception 'Patient not found'; end if;
  select p.id into other from public.patients p where p.auth_user_id = uid;
  if other = p_patient then return; end if;
  perform set_config('care.link', '1', true);
  if other is not null then update public.patients set auth_user_id = null where id = other; end if;
  update public.patients set auth_user_id = uid, email = lower(btrim(p_email)) where id = p_patient;
  perform set_config('care.link', '', true);
end $$;

-- ============================================================ booking reference
alter table public.appointments add column booking_ref text unique;

create function public.appt_ref() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  if tg_op = 'UPDATE' then new.booking_ref := old.booking_ref; return new; end if;
  loop
    r := 'CMH' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' ||
         upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    exit when not exists (select 1 from public.appointments a where a.booking_ref = r);
  end loop;
  new.booking_ref := r;
  return new;
end $$;
create trigger appt_ref_trg before insert or update on public.appointments
  for each row execute function public.appt_ref();

-- ============================================================ online payments (Razorpay)
alter table public.payments drop constraint payments_mode_check;
alter table public.payments add constraint payments_mode_check check (mode in ('cash','upi','card','insurance','online','other'));
alter table public.bills drop constraint bills_payment_mode_check;
alter table public.bills add constraint bills_payment_mode_check check (payment_mode in ('cash','upi','card','insurance','online','other'));

-- one row per Razorpay order. No card numbers or other payment credentials are ever stored.
create table public.online_payments (
  id bigint generated always as identity primary key,
  appointment_id bigint not null references public.appointments(id),
  patient_id bigint not null references public.patients(id),
  amount numeric(10,2) not null check (amount > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  gateway text not null default 'razorpay' check (gateway = 'razorpay'),
  gateway_order_id text not null unique,
  gateway_payment_id text unique,
  method text check (char_length(method) <= 30),
  status text not null default 'created' check (status in ('created','paid','failed','refunded','partially_refunded')),
  refund_status text not null default 'none' check (refund_status in ('none','requested','processed','failed')),
  refunded_amount numeric(10,2) not null default 0 check (refunded_amount >= 0),
  needs_refund boolean not null default false,       -- paid, but the visit was cancelled: an admin must look at it
  applied_payment_id bigint references public.payments(id),   -- set when the money is put on the hospital bill
  applied_amount numeric(10,2),
  fail_reason text check (char_length(fail_reason) <= 200),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check (refunded_amount <= amount)
);
create index online_payments_appt_idx on public.online_payments(appointment_id);

create table public.online_refunds (
  id bigint generated always as identity primary key,
  online_id bigint not null references public.online_payments(id),
  gateway_refund_id text not null unique,
  amount numeric(10,2) not null check (amount > 0),
  status text not null default 'processed' check (status in ('pending','processed','failed')),
  note text check (char_length(note) <= 200),
  at timestamptz not null default now(),
  by uuid
);

-- every Razorpay webhook event is handled once
create table public.webhook_events (
  event_id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

create function public.webhook_claim(p_event text, p_type text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_event, '') = '' then raise exception 'Missing event id'; end if;
  insert into public.webhook_events (event_id, type) values (left(p_event, 100), left(coalesce(p_type, ''), 60))
    on conflict (event_id) do nothing;
  return found;
end $$;

-- if handling an event fails, let Razorpay's retry through
create function public.webhook_release(p_event text) returns void
language sql security definer set search_path = '' as $$
  delete from public.webhook_events where event_id = left(p_event, 100)
$$;

-- what the patient sees: unpaid, pending, paid, failed, refunded, partially_refunded
create function public.appt_payment_status(p_appt bigint) returns text
language plpgsql stable security definer set search_path = '' as $$
declare b record; o record; has_refund boolean;
begin
  select x.id, x.total, x.paid_total into b from public.bills x
   where x.appointment_id = p_appt and x.status <> 'cancelled';
  if b.id is not null then
    has_refund := exists (select 1 from public.payments y where y.bill_id = b.id and y.kind = 'refund');
    if b.total > 0 and b.paid_total >= b.total then return 'paid'; end if;
    if has_refund and b.paid_total <= 0 then return 'refunded'; end if;
    if has_refund then return 'partially_refunded'; end if;
    if b.paid_total > 0 then return 'pending'; end if;
  end if;
  select y.status, y.amount, y.refunded_amount into o from public.online_payments y
   where y.appointment_id = p_appt
   order by (y.status in ('paid','partially_refunded','refunded')) desc, y.id desc limit 1;
  if o.status is null then return 'unpaid'; end if;
  if o.status = 'created' then return 'pending'; end if;
  return o.status;
end $$;

-- how much may be paid online for this appointment, checked on the server every time
create function public._pay_intent(p_appt bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a record; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if coalesce((select s.value from public.settings s where s.key = 'online_pay_enabled'), 0) <> 1 then
    raise exception 'Online payment is not available yet. Please pay at the hospital';
  end if;
  select x.id, x.status, x.appt_date, x.booking_ref, x.patient_id, d.fee, d.name as doctor, p.full_name, p.phone, p.email
    into a
    from public.appointments x join public.doctors d on d.id = x.doctor_id join public.patients p on p.id = x.patient_id
   where x.id = p_appt;
  if a.id is null then raise exception 'Appointment not found'; end if;
  if a.status not in ('requested','confirmed') or a.appt_date < today then
    raise exception 'This appointment can no longer be paid online';
  end if;
  if a.fee <= 0 then raise exception 'The fee for this doctor is paid at the hospital'; end if;
  if public.appt_payment_status(p_appt) in ('paid','refunded','partially_refunded') then
    raise exception 'This appointment is already paid';
  end if;
  return jsonb_build_object('appointment_id', a.id, 'patient_id', a.patient_id, 'ref', a.booking_ref,
           'amount_paise', (a.fee * 100)::bigint, 'doctor', a.doctor, 'name', a.full_name, 'phone', a.phone, 'email', a.email);
end $$;

create function public.pay_intent(p_appt bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pid bigint := public.my_patient_id();
begin
  if pid is null or not exists (select 1 from public.appointments a where a.id = p_appt and a.patient_id = pid) then
    raise exception 'Appointment not found';
  end if;
  return public._pay_intent(p_appt);
end $$;

-- for people who booked without a login: booking reference + the mobile number used
create function public._appt_by_ref(p_ref text, p_phone text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'); aid bigint;
begin
  -- the server functions count tries per visitor themselves; direct calls are counted here
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role', '') <> 'service_role'
     and not public.rate_hit('ref:' || public.req_ip(), 20, 3600) then
    raise exception 'Too many tries. Please call the hospital';
  end if;
  if char_length(v_phone) = 12 and left(v_phone, 2) = '91' then v_phone := right(v_phone, 10); end if;
  select a.id into aid from public.appointments a join public.patients p on p.id = a.patient_id
   where a.booking_ref = upper(btrim(coalesce(p_ref, ''))) and p.phone = v_phone;
  if aid is null then raise exception 'We could not find a booking with that reference and mobile number'; end if;
  return aid;
end $$;

create function public.pay_intent_by_ref(p_ref text, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return public._pay_intent(public._appt_by_ref(p_ref, p_phone));
end $$;

create function public.booking_lookup(p_ref text, p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare aid bigint := public._appt_by_ref(p_ref, p_phone);
begin
  return (select jsonb_build_object('ref', a.booking_ref, 'doctor', d.name, 'speciality', d.speciality,
                   'date', a.appt_date, 'time', a.appt_time, 'status', a.status, 'fee', d.fee,
                   'payment_status', public.appt_payment_status(a.id))
            from public.appointments a join public.doctors d on d.id = a.doctor_id where a.id = aid);
end $$;

-- ---- called only by the server functions (service role) ----
create function public.online_order_record(p_appt bigint, p_order text, p_amount_paise bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare i jsonb := public._pay_intent(p_appt); oid bigint;
begin
  if (i ->> 'amount_paise')::bigint <> p_amount_paise then raise exception 'AMOUNT_MISMATCH'; end if;
  insert into public.online_payments (appointment_id, patient_id, amount, gateway_order_id)
  values (p_appt, (i ->> 'patient_id')::bigint, p_amount_paise / 100.0, p_order) returning id into oid;
  return oid;
end $$;

-- safe to call many times for the same payment (browser callback + webhook both call it)
create function public.online_payment_confirm(p_order text, p_payment text, p_amount_paise bigint, p_method text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o record; st public.appt_status;
begin
  select * into o from public.online_payments x where x.gateway_order_id = p_order for update;
  if o.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  if coalesce(p_payment, '') = '' then raise exception 'PAYMENT_ID_MISSING'; end if;
  if (o.amount * 100)::bigint <> p_amount_paise then raise exception 'AMOUNT_MISMATCH'; end if;
  if o.status in ('paid','refunded','partially_refunded') then
    if o.gateway_payment_id = p_payment then
      return jsonb_build_object('already', true, 'appointment_id', o.appointment_id);
    end if;
    raise exception 'ORDER_ALREADY_PAID';
  end if;
  update public.online_payments set status = 'paid', gateway_payment_id = p_payment, method = left(p_method, 30),
         paid_at = now(), fail_reason = null where id = o.id;
  select a.status into st from public.appointments a where a.id = o.appointment_id for update;
  if st = 'requested' and coalesce((select s.value from public.settings s where s.key = 'auto_confirm_on_payment'), 0) = 1 then
    update public.appointments set status = 'confirmed' where id = o.appointment_id;
  elsif st in ('cancelled','no_show') then
    update public.online_payments set needs_refund = true where id = o.id;
  end if;
  perform public.notify_enqueue(o.appointment_id, 'payment_success', p_payment);
  return jsonb_build_object('already', false, 'appointment_id', o.appointment_id);
end $$;

create function public.online_payment_failed(p_order text, p_payment text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  select * into o from public.online_payments x where x.gateway_order_id = p_order for update;
  if o.id is null or o.status <> 'created' then return; end if;   -- never downgrade a paid order
  update public.online_payments set status = 'failed', fail_reason = left(coalesce(p_reason, ''), 200) where id = o.id;
  perform public.notify_enqueue(o.appointment_id, 'payment_failed', coalesce(p_payment, p_order));
end $$;

-- a refund made straight from the Razorpay dashboard, or the final status of one we asked for
create function public.online_refund_webhook(p_payment text, p_refund text, p_amount_paise bigint, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare o record; v_status text := case when p_status in ('processed','failed','pending') then p_status else 'pending' end;
  known boolean;
begin
  select * into o from public.online_payments x where x.gateway_payment_id = p_payment for update;
  if o.id is null then return; end if;
  known := exists (select 1 from public.online_refunds r where r.gateway_refund_id = p_refund);
  if known then
    update public.online_refunds set status = v_status where gateway_refund_id = p_refund;
  else
    insert into public.online_refunds (online_id, gateway_refund_id, amount, status, note)
    values (o.id, p_refund, p_amount_paise / 100.0, v_status, 'Seen from Razorpay');
    if v_status <> 'failed' then
      update public.online_payments set refunded_amount = least(amount, refunded_amount + p_amount_paise / 100.0),
             needs_refund = (applied_payment_id is not null)       -- the hospital bill still needs the refund entry
       where id = o.id;
    end if;
  end if;
  update public.online_payments x set
         status = case when x.refunded_amount >= x.amount then 'refunded' when x.refunded_amount > 0 then 'partially_refunded' else x.status end,
         refund_status = case when v_status = 'failed' then 'failed' when v_status = 'processed' then 'processed' else x.refund_status end
   where x.id = o.id;
end $$;

-- ---- refunds: only an admin starts one ----
create function public.online_refund_begin(p_online bigint, p_amount numeric, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o record;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Only an admin can approve a refund'; end if;
  select * into o from public.online_payments x where x.id = p_online for update;
  if o.id is null or o.status not in ('paid','partially_refunded') then raise exception 'This payment cannot be refunded'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.amount - o.refunded_amount then
    raise exception 'Refund is more than what is left of this payment (%)', o.amount - o.refunded_amount;
  end if;
  update public.online_payments set refund_status = 'requested' where id = o.id;
  return jsonb_build_object('payment_id', o.gateway_payment_id, 'amount_paise', (p_amount * 100)::bigint);
end $$;

create function public.online_refund_done(p_online bigint, p_refund text, p_amount numeric, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o record; paid numeric;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Only an admin can approve a refund'; end if;
  select * into o from public.online_payments x where x.id = p_online for update;
  if o.id is null then raise exception 'Payment not found'; end if;
  if exists (select 1 from public.online_refunds r where r.gateway_refund_id = p_refund) then return; end if;   -- already recorded
  if p_amount is null or p_amount <= 0 or p_amount > o.amount - o.refunded_amount then raise exception 'Refund amount is wrong'; end if;
  insert into public.online_refunds (online_id, gateway_refund_id, amount, status, note, by)
  values (o.id, p_refund, p_amount, 'processed', left(p_note, 200), auth.uid());
  update public.online_payments set refunded_amount = refunded_amount + p_amount, refund_status = 'processed', needs_refund = false,
         status = case when refunded_amount + p_amount >= amount then 'refunded' else 'partially_refunded' end
   where id = o.id;
  if o.applied_payment_id is not null then            -- the money was already on a hospital bill: take it off there too
    select b.paid_total into paid from public.bills b join public.payments y on y.bill_id = b.id where y.id = o.applied_payment_id;
    if least(p_amount, coalesce(paid, 0)) > 0 then
      insert into public.payments (bill_id, kind, amount, mode, note)
      select y.bill_id, 'refund', least(p_amount, paid), 'online', 'Online refund ' || p_refund
        from public.payments y where y.id = o.applied_payment_id;
    end if;
  end if;
end $$;

-- money paid online is put on the hospital bill the moment the bill is made at the desk
create function public._online_credit(p_bill bigint, p_appt bigint) returns int
language plpgsql security definer set search_path = '' as $$
declare o record; v_due numeric; amt numeric; pay_id bigint; n int := 0;
begin
  for o in select x.id, x.amount, x.refunded_amount, x.gateway_payment_id from public.online_payments x
            where x.appointment_id = p_appt and x.status in ('paid','partially_refunded') and x.applied_payment_id is null
            order by x.id for update
  loop
    select b.due into v_due from public.bills b where b.id = p_bill;
    amt := least(o.amount - o.refunded_amount, coalesce(v_due, 0));
    if amt > 0 then
      insert into public.payments (bill_id, kind, amount, mode, note)
      values (p_bill, 'payment', amt, 'online', 'Paid online ' || o.gateway_payment_id) returning id into pay_id;
      update public.online_payments set applied_payment_id = pay_id, applied_amount = amt,
             needs_refund = needs_refund or (amt < amount - refunded_amount) where id = o.id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create function public.bill_online_credit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.appointment_id is not null then perform public._online_credit(new.id, new.appointment_id); end if;
  return null;
end $$;
-- name sorts after bill_add_fee_trg, so the consultation fee is already on the bill
create trigger bill_online_credit_trg after insert on public.bills
  for each row execute function public.bill_online_credit();

-- desk button for the rare case where the patient paid online after the bill was made
create function public.apply_online_payment(p_appt bigint) returns int
language plpgsql security definer set search_path = '' as $$
declare bid bigint;
begin
  if public.my_role() is null or public.my_role() not in ('reception','billing','admin') then raise exception 'Not allowed'; end if;
  select b.id into bid from public.bills b where b.appointment_id = p_appt and b.status <> 'cancelled';
  if bid is null then raise exception 'Make the bill first'; end if;
  return public._online_credit(bid, p_appt);
end $$;

-- ============================================================ messages (outbox) + reminders
create table public.message_templates (
  type text not null check (type in ('requested','confirmed','cancelled','rescheduled','reschedule_rejected','reminder','payment_success','payment_failed')),
  lang text not null check (lang in ('en','hi','mr')),
  body text not null check (char_length(body) between 10 and 600),
  reviewed boolean not null default false,
  primary key (type, lang)
);

create table public.notifications (
  id bigint generated always as identity primary key,
  patient_id bigint not null references public.patients(id),
  appointment_id bigint references public.appointments(id),
  type text not null,
  channel text not null check (channel in ('whatsapp','sms','email')),
  lang text not null default 'en',
  to_addr text not null,
  message text not null,
  params jsonb not null default '{}'::jsonb,       -- for WhatsApp templates that take the values separately
  status text not null default 'queued' check (status in ('queued','sending','sent','failed')),
  attempts int not null default 0,
  last_error text,
  dedupe_key text not null unique,                 -- the same message is never queued twice
  send_after timestamptz not null default now(),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notifications_queue_idx on public.notifications(status, send_after);
create index notifications_patient_idx on public.notifications(patient_id, id desc);

-- These are messages about the patient's own visit, so they go out even without marketing consent.
-- A patient who chose "none" gets nothing.
create function public.notify_enqueue(p_appt bigint, p_type text, p_extra text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare a record; body text; v_channel text; v_to text; prm jsonb;
begin
  select x.id, x.appt_date, x.slot_time, x.appt_time, x.booking_ref, x.patient_id,
         p.full_name, p.phone, p.email, p.lang, p.notify_channel, d.name as doctor
    into a
    from public.appointments x join public.patients p on p.id = x.patient_id join public.doctors d on d.id = x.doctor_id
   where x.id = p_appt;
  if a.id is null or a.notify_channel = 'none' then return; end if;
  v_channel := a.notify_channel;
  if v_channel = 'email' and a.email is null then v_channel := 'whatsapp'; end if;
  v_to := case when v_channel = 'email' then a.email else '91' || a.phone end;
  select t.body into body from public.message_templates t where t.type = p_type and t.lang = a.lang;
  if body is null then select t.body into body from public.message_templates t where t.type = p_type and t.lang = 'en'; end if;
  if body is null then return; end if;
  prm := jsonb_build_object('name', a.full_name, 'doctor', a.doctor, 'date', to_char(a.appt_date, 'DD Mon YYYY'),
           'time', coalesce(a.appt_time, ''), 'ref', coalesce(a.booking_ref, ''));
  body := replace(replace(replace(replace(replace(body, '{name}', prm ->> 'name'), '{doctor}', prm ->> 'doctor'),
            '{date}', prm ->> 'date'), '{time}', case when prm ->> 'time' = '' then '' else ' ' || (prm ->> 'time') end), '{ref}', prm ->> 'ref');
  insert into public.notifications (patient_id, appointment_id, type, channel, lang, to_addr, message, params, dedupe_key)
  values (a.patient_id, a.id, p_type, v_channel, a.lang, v_to, body, prm,
          p_type || ':' || a.id || ':' || a.appt_date || ':' || coalesce(a.slot_time::text, '') || ':' || coalesce(p_extra, ''))
  on conflict (dedupe_key) do nothing;
end $$;

-- a message problem must never undo a booking or a payment
create function public.appt_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if tg_op = 'INSERT' then
      perform public.notify_enqueue(new.id, case when new.status = 'confirmed' then 'confirmed' else 'requested' end);
    elsif new.status is distinct from old.status then
      if new.status in ('confirmed','cancelled') then perform public.notify_enqueue(new.id, new.status::text); end if;
    elsif (new.appt_date, new.slot_time, new.doctor_id) is distinct from (old.appt_date, old.slot_time, old.doctor_id)
          and new.status in ('requested','confirmed') then
      perform public.notify_enqueue(new.id, 'rescheduled');
    end if;
  exception when others then null;
  end;
  return null;
end $$;
create trigger appt_notify_trg after insert or update on public.appointments
  for each row execute function public.appt_notify();

-- run once a day (scheduled): tomorrow's confirmed appointments get a reminder
create function public.enqueue_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0; tomorrow date := (now() at time zone 'Asia/Kolkata')::date + 1;
begin
  for r in select a.id from public.appointments a where a.appt_date = tomorrow and a.status = 'confirmed' loop
    perform public.notify_enqueue(r.id, 'reminder'); n := n + 1;
  end loop;
  return n;
end $$;

-- the sender takes a batch; two senders never take the same message
create function public.notifications_claim(p_limit int default 20)
returns table (id bigint, channel text, lang text, to_addr text, message text, type text, params jsonb, attempts int)
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications n set status = 'queued'
   where n.status = 'sending' and n.send_after < now() - interval '10 minutes';      -- a sender that died mid-way
  return query
    update public.notifications n set status = 'sending', attempts = n.attempts + 1, send_after = now()
     where n.id in (select q.id from public.notifications q
                     where q.status = 'queued' and q.send_after <= now()
                     order by q.id limit greatest(1, least(coalesce(p_limit, 20), 100)) for update skip locked)
    returning n.id, n.channel, n.lang, n.to_addr, n.message, n.type, n.params, n.attempts;
end $$;

create function public.notification_result(p_id bigint, p_ok boolean, p_error text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications n set
         status = case when p_ok then 'sent' when n.attempts >= 5 then 'failed' else 'queued' end,
         sent_at = case when p_ok then now() end,
         last_error = case when p_ok then null else left(coalesce(p_error, 'error'), 200) end,
         send_after = case when p_ok then n.send_after else now() + make_interval(mins => 5 * n.attempts) end
   where n.id = p_id and n.status = 'sending';
end $$;

-- ============================================================ patient portal
create function public._can_change(p_appt bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select a.status in ('requested','confirmed')
     and (a.appt_date > (now() at time zone 'Asia/Kolkata')::date
          or (a.appt_date = (now() at time zone 'Asia/Kolkata')::date and a.slot_time is not null
              and (a.appt_date + a.slot_time) > (now() at time zone 'Asia/Kolkata')
                    + make_interval(mins => (60 * coalesce((select s.value from public.settings s where s.key = 'cancel_cutoff_hours'), 2))::int)))
    from public.appointments a where a.id = p_appt
$$;

create function public.my_appointments()
returns table (id bigint, booking_ref text, doctor_id bigint, doctor text, speciality text, appt_date date, appt_time text,
               status text, fee numeric, payment_status text, can_change boolean, can_pay boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, a.booking_ref, a.doctor_id, d.name, d.speciality, a.appt_date, a.appt_time, a.status::text, d.fee,
         ps.v, coalesce(public._can_change(a.id), false),
         (a.status in ('requested','confirmed') and d.fee > 0 and ps.v in ('unpaid','pending','failed')
          and a.appt_date >= (now() at time zone 'Asia/Kolkata')::date
          and coalesce((select s.value from public.settings s where s.key = 'online_pay_enabled'), 0) = 1)
    from public.appointments a join public.doctors d on d.id = a.doctor_id
         cross join lateral (select public.appt_payment_status(a.id) as v) ps
   where a.patient_id = public.my_patient_id()
   order by a.appt_date desc, a.id desc
   limit 200
$$;

create function public.patient_book(p_doctor bigint, p_date date, p_slot time default null, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pid bigint := public.my_patient_id();
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
  today date := (now() at time zone 'Asia/Kolkata')::date;
  adv int := coalesce((select s.value from public.settings s where s.key = 'advance_booking_days'), 30)::int;
  cut int := coalesce((select s.value from public.settings s where s.key = 'booking_cutoff_minutes'), 30)::int;
  aid bigint; ref text;
begin
  if pid is null then raise exception 'Please finish your profile first'; end if;
  if p_date is null or p_date < today or p_date > today + adv then
    raise exception 'Please choose a date within the next % days', adv;
  end if;
  if not exists (select 1 from public.doctors d where d.id = p_doctor and d.active) then raise exception 'Please choose a doctor'; end if;
  if p_slot is not null and p_date + p_slot < now_ist + make_interval(mins => cut) then
    raise exception 'That time is too soon. Please choose a later time or call the hospital';
  end if;
  if (select count(*) from public.appointments a where a.patient_id = pid and a.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'Too many bookings today. Please call the hospital';
  end if;
  begin
    insert into public.appointments (patient_id, doctor_id, appt_date, slot_time, reason, source, heard_from, status)
    values (pid, p_doctor, p_date, p_slot, left(btrim(coalesce(p_reason, '')), 300), 'website', 'website', 'requested')
    returning id, booking_ref into aid, ref;
  exception when unique_violation then
    raise exception 'That time was just booked by someone else. Please choose another time';
  end;
  return jsonb_build_object('id', aid, 'ref', ref);
end $$;

create function public.patient_cancel(p_appt bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare pid bigint := public.my_patient_id();
begin
  if pid is null or not exists (select 1 from public.appointments a where a.id = p_appt and a.patient_id = pid) then
    raise exception 'Appointment not found';
  end if;
  if not coalesce(public._can_change(p_appt), false) then
    raise exception 'This appointment can no longer be cancelled online. Please call the hospital';
  end if;
  update public.appointments set status = 'cancelled' where id = p_appt;
  update public.online_payments set needs_refund = true
   where appointment_id = p_appt and status in ('paid','partially_refunded') and refunded_amount < amount;
  update public.reschedule_requests set status = 'rejected', decided_at = now() where appointment_id = p_appt and status = 'pending';
end $$;

create table public.reschedule_requests (
  id bigint generated always as identity primary key,
  appointment_id bigint not null references public.appointments(id),
  patient_id bigint not null references public.patients(id),
  new_date date not null,
  new_slot time,
  note text check (char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index reschedule_one_pending on public.reschedule_requests(appointment_id) where status = 'pending';

create function public.patient_request_reschedule(p_appt bigint, p_date date, p_slot time default null, p_note text default null)
returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  pid bigint := public.my_patient_id(); doc bigint; rid bigint;
  today date := (now() at time zone 'Asia/Kolkata')::date;
  adv int := coalesce((select s.value from public.settings s where s.key = 'advance_booking_days'), 30)::int;
begin
  select a.doctor_id into doc from public.appointments a where a.id = p_appt and a.patient_id = pid;
  if pid is null or doc is null then raise exception 'Appointment not found'; end if;
  if not coalesce(public._can_change(p_appt), false) then
    raise exception 'This appointment can no longer be changed online. Please call the hospital';
  end if;
  if p_date is null or p_date < today or p_date > today + adv then raise exception 'Please choose a date within the next % days', adv; end if;
  perform public.check_doctor_available(doc, p_date, false);
  if p_slot is not null and not exists (select 1 from public.doctor_slots(doc, p_date) s where s.slot = p_slot and s.free) then
    raise exception 'That time is not free. Please choose another time';
  end if;
  begin
    insert into public.reschedule_requests (appointment_id, patient_id, new_date, new_slot, note)
    values (p_appt, pid, p_date, p_slot, left(btrim(coalesce(p_note, '')), 200)) returning id into rid;
  exception when unique_violation then
    raise exception 'You already have a change request waiting for this appointment';
  end;
  return rid;
end $$;

create function public.decide_reschedule(p_id bigint, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare q record;
begin
  if public.my_role() is null or public.my_role() not in ('reception','admin') then raise exception 'Not allowed'; end if;
  select * into q from public.reschedule_requests x where x.id = p_id and x.status = 'pending' for update;
  if q.id is null then raise exception 'Request not found'; end if;
  if p_approve then
    begin
      update public.appointments set appt_date = q.new_date, slot_time = q.new_slot,
             appt_time = case when q.new_slot is null then null else appt_time end
       where id = q.appointment_id;
    exception when unique_violation then
      raise exception 'That time has been taken. Reject this request or choose another time with the patient';
    end;
  else
    perform public.notify_enqueue(q.appointment_id, 'reschedule_rejected', q.id::text);
  end if;
  update public.reschedule_requests set status = case when p_approve then 'approved' else 'rejected' end,
         decided_at = now(), decided_by = auth.uid() where id = q.id;
end $$;

create function public.my_payments()
returns table (at timestamptz, kind text, amount numeric, mode text, bill_no text, bill_id bigint, booking_ref text)
language sql stable security definer set search_path = '' as $$
  select y.at, y.kind, y.amount, y.mode, b.bill_no, b.id, a.booking_ref
    from public.payments y join public.bills b on b.id = y.bill_id
         left join public.appointments a on a.id = b.appointment_id
   where b.patient_id = public.my_patient_id()
  union all
  select coalesce(o.paid_at, o.created_at), 'online ' || o.status, o.amount, 'online', null, null, a.booking_ref
    from public.online_payments o join public.appointments a on a.id = o.appointment_id
   where o.patient_id = public.my_patient_id() and o.applied_payment_id is null and o.status <> 'created'
   order by 1 desc
   limit 200
$$;

create function public.my_receipt(p_bill bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'bill_no', b.bill_no, 'date', b.created_at, 'patient', p.full_name, 'status', b.status,
           'subtotal', b.subtotal, 'discount', b.discount, 'total', b.total, 'paid', b.paid_total, 'due', b.due,
           'doctor', d.name, 'booking_ref', a.booking_ref,
           'items', coalesce((select jsonb_agg(jsonb_build_object('description', i.description, 'qty', i.qty, 'rate', i.rate, 'amount', i.amount) order by i.id)
                                from public.bill_items i where i.bill_id = b.id), '[]'::jsonb),
           'payments', coalesce((select jsonb_agg(jsonb_build_object('at', y.at, 'kind', y.kind, 'amount', y.amount, 'mode', y.mode) order by y.id)
                                   from public.payments y where y.bill_id = b.id), '[]'::jsonb))
    from public.bills b join public.patients p on p.id = b.patient_id
         left join public.appointments a on a.id = b.appointment_id
         left join public.doctors d on d.id = a.doctor_id
   where b.id = p_bill and b.patient_id = public.my_patient_id()
$$;

create function public.my_notifications()
returns table (created_at timestamptz, type text, channel text, message text, status text)
language sql stable security definer set search_path = '' as $$
  select n.created_at, n.type, n.channel, n.message, n.status
    from public.notifications n where n.patient_id = public.my_patient_id()
   order by n.id desc limit 50
$$;

-- website form without a login: same checks as before, now also gives back the reference
create function public.book_appointment_v2(
  p_name text, p_phone text, p_age int, p_gender text, p_doctor_id bigint, p_date date, p_reason text,
  p_consent boolean default false, p_heard text default null, p_slot time default null, p_lang text default 'en'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare aid bigint; out jsonb;
  cut int := coalesce((select s.value from public.settings s where s.key = 'booking_cutoff_minutes'), 30)::int;
begin
  if p_slot is not null and p_date + p_slot < (now() at time zone 'Asia/Kolkata') + make_interval(mins => cut) then
    raise exception 'That time is too soon. Please choose a later time or call the hospital';
  end if;
  aid := public.book_appointment(p_name, p_phone, p_age, p_gender, p_doctor_id, p_date, p_reason, p_consent, p_heard, p_slot);
  if p_lang in ('hi','mr') then
    update public.patients set lang = p_lang
     where id = (select a.patient_id from public.appointments a where a.id = aid) and auth_user_id is null and lang = 'en';
    if found then        -- the first message was queued in English a moment ago: write it again in the chosen language
      delete from public.notifications where appointment_id = aid and type = 'requested' and status = 'queued';
      perform public.notify_enqueue(aid, 'requested');
    end if;
  end if;
  select jsonb_build_object('id', a.id, 'ref', a.booking_ref, 'fee', d.fee,
           'pay_online', d.fee > 0 and coalesce((select s.value from public.settings s where s.key = 'online_pay_enabled'), 0) = 1)
    into out from public.appointments a join public.doctors d on d.id = a.doctor_id where a.id = aid;
  return out;
end $$;

create function public.public_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'online_pay', coalesce((select s.value from public.settings s where s.key = 'online_pay_enabled'), 0) = 1,
    'advance_days', coalesce((select s.value from public.settings s where s.key = 'advance_booking_days'), 30))
$$;

-- ============================================================ chatbot knowledge + website content
create table public.chatbot_faqs (
  id bigint generated always as identity primary key,
  question text not null check (char_length(question) between 3 and 200),
  answer text not null check (char_length(answer) between 3 and 800),
  language text not null default 'en' check (language in ('en','hi','mr')),
  category text not null default 'general' check (char_length(category) <= 40),
  is_active boolean not null default true,
  reviewed boolean not null default false,
  updated_at timestamptz not null default now()
);
create index chatbot_faqs_lang_idx on public.chatbot_faqs(language) where is_active;

create table public.website_content (
  id bigint generated always as identity primary key,
  section text not null check (section ~ '^[a-z0-9_]{2,40}$'),
  title text check (char_length(title) <= 160),
  content text not null check (char_length(content) <= 4000),
  language text not null default 'en' check (language in ('en','hi','mr')),
  is_published boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (section, language)
);

create function public.content_touch() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_table_name = 'website_content' then new.updated_by := auth.uid(); end if;
  return new;
end $$;
create trigger faq_touch_trg before insert or update on public.chatbot_faqs for each row execute function public.content_touch();
create trigger content_touch_trg before insert or update on public.website_content for each row execute function public.content_touch();

-- everything the chatbot is allowed to know. Public facts only: no patient, staff or money data.
create function public.chat_knowledge(p_lang text default 'en') returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'hospital', coalesce((select jsonb_object_agg(c.section, c.content) from public.website_content c
                           where c.is_published and c.language = 'en' and c.section like 'info_%'), '{}'::jsonb),
    'doctors', coalesce((select jsonb_agg(jsonb_build_object('name', d.name, 'speciality', d.speciality,
                                 'qualification', d.qualification, 'timing', d.timing) order by d.sort)
                           from public.doctors d where d.active), '[]'::jsonb),
    'faqs', coalesce((select jsonb_agg(jsonb_build_object('q', f.question, 'a', f.answer) order by f.id)
                        from public.chatbot_faqs f
                       where f.is_active and f.language = case when exists (
                               select 1 from public.chatbot_faqs g where g.is_active and g.language = p_lang) then p_lang else 'en' end),
                     '[]'::jsonb))
$$;

-- ============================================================ audit
create trigger audit_online_payments after insert or update or delete on public.online_payments for each row execute function public.audit();
create trigger audit_online_refunds after insert or update or delete on public.online_refunds for each row execute function public.audit();
create trigger audit_reschedule after insert or update or delete on public.reschedule_requests for each row execute function public.audit();
create trigger audit_faqs after insert or update or delete on public.chatbot_faqs for each row execute function public.audit();
create trigger audit_content after insert or update or delete on public.website_content for each row execute function public.audit();
create trigger audit_specialities after insert or update or delete on public.specialities for each row execute function public.audit();
create trigger audit_templates after insert or update or delete on public.message_templates for each row execute function public.audit();

-- ============================================================ row level security
alter table public.rate_limits enable row level security;          -- no policies: system only
alter table public.webhook_events enable row level security;       -- no policies: system only
alter table public.specialities enable row level security;
alter table public.speciality_i18n enable row level security;
alter table public.online_payments enable row level security;
alter table public.online_refunds enable row level security;
alter table public.message_templates enable row level security;
alter table public.notifications enable row level security;
alter table public.reschedule_requests enable row level security;
alter table public.chatbot_faqs enable row level security;
alter table public.website_content enable row level security;

create policy spec_read on public.specialities for select to anon, authenticated using (is_active or (select public.my_role()) = 'admin');
create policy spec_ins on public.specialities for insert to authenticated with check ((select public.my_role()) = 'admin');
create policy spec_upd on public.specialities for update to authenticated using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy spec_i18n_read on public.speciality_i18n for select to anon, authenticated using (true);
create policy spec_i18n_ins on public.speciality_i18n for insert to authenticated with check ((select public.my_role()) in ('marketing','admin'));
create policy spec_i18n_upd on public.speciality_i18n for update to authenticated using ((select public.my_role()) in ('marketing','admin')) with check ((select public.my_role()) in ('marketing','admin'));

create policy online_read on public.online_payments for select to authenticated using ((select public.my_role()) in ('reception','billing','admin'));
create policy refunds_read on public.online_refunds for select to authenticated using ((select public.my_role()) in ('billing','admin'));
create policy notif_read on public.notifications for select to authenticated using ((select public.my_role()) in ('reception','admin'));
create policy resched_read on public.reschedule_requests for select to authenticated using ((select public.my_role()) in ('reception','admin'));

create policy tmpl_read on public.message_templates for select to authenticated using ((select public.my_role()) in ('marketing','admin'));
create policy tmpl_upd on public.message_templates for update to authenticated using ((select public.my_role()) in ('marketing','admin')) with check ((select public.my_role()) in ('marketing','admin'));

create policy faq_read on public.chatbot_faqs for select to anon, authenticated using (is_active or (select public.my_role()) in ('marketing','admin'));
create policy faq_ins on public.chatbot_faqs for insert to authenticated with check ((select public.my_role()) in ('marketing','admin'));
create policy faq_upd on public.chatbot_faqs for update to authenticated using ((select public.my_role()) in ('marketing','admin')) with check ((select public.my_role()) in ('marketing','admin'));
create policy faq_del on public.chatbot_faqs for delete to authenticated using ((select public.my_role()) in ('marketing','admin'));

create policy content_read on public.website_content for select to anon, authenticated using (is_published or (select public.my_role()) in ('marketing','admin'));
create policy content_ins on public.website_content for insert to authenticated with check ((select public.my_role()) in ('marketing','admin'));
create policy content_upd on public.website_content for update to authenticated using ((select public.my_role()) in ('marketing','admin')) with check ((select public.my_role()) in ('marketing','admin'));
create policy content_del on public.website_content for delete to authenticated using ((select public.my_role()) in ('marketing','admin'));

-- ============================================================ grants
revoke all on public.rate_limits, public.webhook_events, public.specialities, public.speciality_i18n, public.online_payments,
              public.online_refunds, public.message_templates, public.notifications, public.reschedule_requests,
              public.chatbot_faqs, public.website_content from anon, authenticated;

grant select on public.specialities, public.speciality_i18n to anon, authenticated;
grant insert, update on public.specialities, public.speciality_i18n to authenticated;
grant select on public.online_payments, public.online_refunds, public.notifications, public.reschedule_requests to authenticated;
grant select, update on public.message_templates to authenticated;
grant select on public.chatbot_faqs, public.website_content to anon, authenticated;
grant insert, update, delete on public.chatbot_faqs, public.website_content to authenticated;
grant select (booking_ref) on public.appointments to authenticated;

-- A doctor's payout share is business information. The public and patients read the doctor list
-- without it; the admin screen reads it through doctors_admin().
create function public.doctors_admin() returns setof public.doctors
language sql stable security definer set search_path = '' as $$
  select d.* from public.doctors d where public.my_role() = 'admin' order by d.sort, d.id
$$;
revoke select on public.doctors from anon, authenticated;
grant select (id, name, speciality, timing, qualification, fee, on_call, daily_capacity, active, sort, speciality_id,
              experience_years, description, profile_image, languages, updated_at) on public.doctors to anon, authenticated;

-- new functions are closed to everyone first, then opened one by one
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname = any (array[
              'req_ip','rate_hit','doctor_spec_sync','my_patient_id','patient_register','my_profile','patient_update_profile',
              'link_patient_account','appt_ref','webhook_claim','webhook_release','appt_payment_status','_pay_intent','pay_intent','_appt_by_ref',
              'pay_intent_by_ref','booking_lookup','online_order_record','online_payment_confirm','online_payment_failed',
              'online_refund_webhook','online_refund_begin','online_refund_done','_online_credit','bill_online_credit',
              'apply_online_payment','notify_enqueue','appt_notify','enqueue_reminders','notifications_claim','notification_result',
              '_can_change','my_appointments','patient_book','patient_cancel','patient_request_reschedule','decide_reschedule',
              'my_payments','my_receipt','my_notifications','book_appointment_v2','public_config','content_touch','chat_knowledge','doctors_admin'])
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- anyone on the website
grant execute on function public.book_appointment_v2(text, text, int, text, bigint, date, text, boolean, text, time, text),
                          public.booking_lookup(text, text), public.pay_intent_by_ref(text, text), public.public_config()
  to anon, authenticated;
-- signed-in patients (each function checks that the record is the caller's own)
grant execute on function public.my_patient_id(), public.patient_register(text, text, int, text, boolean, text), public.my_profile(),
                          public.patient_update_profile(text, int, text, text, text, text, boolean), public.my_appointments(),
                          public.patient_book(bigint, date, time, text), public.patient_cancel(bigint),
                          public.patient_request_reschedule(bigint, date, time, text), public.my_payments(), public.my_receipt(bigint),
                          public.my_notifications(), public.pay_intent(bigint)
  to authenticated;
-- staff (each function checks the role)
grant execute on function public.doctors_admin(), public.link_patient_account(bigint, text), public.decide_reschedule(bigint, boolean),
                          public.apply_online_payment(bigint), public.online_refund_begin(bigint, numeric, text),
                          public.online_refund_done(bigint, text, numeric, text)
  to authenticated;
-- server functions only
grant execute on function public.online_order_record(bigint, text, bigint), public.online_payment_confirm(text, text, bigint, text),
                          public.online_payment_failed(text, text, text), public.online_refund_webhook(text, text, bigint, text),
                          public.webhook_claim(text, text), public.webhook_release(text), public.enqueue_reminders(), public.notifications_claim(int),
                          public.notification_result(bigint, boolean, text), public.chat_knowledge(text),
                          public.rate_hit(text, int, int), public.pay_intent(bigint), public.pay_intent_by_ref(text, text)
  to service_role;
