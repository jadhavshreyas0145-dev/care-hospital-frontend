def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)
def cut(s, start, end, new):
    i = s.index(start); j = s.index(end, i); return s[:i] + new + s[j:]

p = 'supabase/schema.sql'; s = open(p, encoding='utf-8').read()

# ---------- tables ----------
s = rep(s, "  status text not null default 'unpaid' check (status in ('unpaid','paid','cancelled')),",
        """  paid_total numeric(10,2) not null default 0,   -- payments minus refunds, kept by the system
  due numeric(10,2) generated always as (greatest(greatest(subtotal - discount, 0) - paid_total, 0)) stored,
  status text not null default 'unpaid' check (status in ('unpaid','partial','paid','cancelled')),""")
s = rep(s, "  daily_capacity int check (daily_capacity > 0),", "  daily_capacity int check (daily_capacity > 0),\n  payout_pct numeric(5,2) not null default 0 check (payout_pct between 0 and 100),")

s = rep(s, "-- 02.11 attendance, shifts, tasks", """-- 02.03 payments: every rupee in or out is its own row; rows are never edited or deleted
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

-- 02.11 attendance, shifts, tasks""")

# ---------- check-out rule: admin may approve check-out with dues ----------
s = rep(s, """    if new.status = 'checked_out' and not exists (
         select 1 from public.bills b where b.appointment_id = new.id and b.status = 'paid') then
      raise exception 'Bill must be paid before check-out';
    end if;""", """    if new.status = 'checked_out' then
      if not exists (select 1 from public.bills b where b.appointment_id = new.id and b.status <> 'cancelled') then
        raise exception 'Make the bill before check-out';
      end if;
      if r is distinct from 'admin' and not exists (
           select 1 from public.bills b where b.appointment_id = new.id and b.status = 'paid') then
        raise exception 'Bill must be paid before check-out. An admin can approve check-out with dues';
      end if;
    end if;""")

# ---------- bill guard: status is worked out by the system from payments ----------
old = s[s.index("  new.subtotal := (select coalesce(sum(i.amount), 0) from public.bill_items i where i.bill_id = old.id);"):s.index("create trigger bill_guard_trg before insert or update on public.bills")]
new = """  new.subtotal := (select coalesce(sum(i.amount), 0) from public.bill_items i where i.bill_id = old.id);
  new.paid_total := (select coalesce(sum(case when y.kind = 'payment' then y.amount else -y.amount end), 0)
                       from public.payments y where y.bill_id = old.id);
  new.bill_no := old.bill_no; new.appointment_id := old.appointment_id; new.patient_id := old.patient_id;
  new.created_at := old.created_at; new.created_by := old.created_by;

  if new.discount is distinct from old.discount then
    if old.status <> 'unpaid' and r is distinct from 'admin' then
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
"""
s = s.replace(old, new)
s = rep(s, """  st public.appt_status;
  pid bigint;
begin
  if uid is null then r := 'admin'; end if;
  if tg_op = 'INSERT' then
    select a.status, a.patient_id into st, pid""", """  st public.appt_status;
  pid bigint;
  lim numeric;
  total numeric;
begin
  if uid is null then r := 'admin'; end if;
  if tg_op = 'INSERT' then
    select a.status, a.patient_id into st, pid""")
s = rep(s, """    new.status := 'unpaid';
    new.subtotal := 0;""", """    new.status := 'unpaid';
    new.subtotal := 0; new.paid_total := 0; new.discount := 0;""")

# ---------- new functions ----------
s = rep(s, "create function public.bill_add_fee() returns trigger", """create function public.payment_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.staff_role := public.my_role(); b record;
begin
  if r is null or r not in ('reception','billing','admin') then raise exception 'Not allowed'; end if;
  select x.status, greatest(x.subtotal - x.discount, 0) as total, x.paid_total into b
    from public.bills x where x.id = new.bill_id for update;          -- one payment at a time per bill
  if b.status is null then raise exception 'Bill not found'; end if;
  if b.status = 'cancelled' then raise exception 'This bill is cancelled'; end if;
  new.by := auth.uid(); new.at := now();
  if new.kind = 'payment' then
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

create function public.bill_add_fee() returns trigger""")

s = rep(s, "-- marketing: bookings, visits, spend and cost per visit by channel (numbers only)", """-- doctor payout = the doctor's share of money actually collected for their visits
create function public.doctor_payouts(p_from date, p_to date)
returns table (doctor_id bigint, doctor text, speciality text, visits bigint, collected numeric, payout_pct numeric, payout numeric)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name, d.speciality,
         (select count(*) from public.appointments a where a.doctor_id = d.id and a.appt_date between p_from and p_to and a.checked_in_at is not null),
         coalesce(c.amt, 0), d.payout_pct, round(coalesce(c.amt, 0) * d.payout_pct / 100, 2)
    from public.doctors d
    left join (select a.doctor_id, sum(case when y.kind = 'payment' then y.amount else -y.amount end) as amt
                 from public.payments y join public.bills b on b.id = y.bill_id join public.appointments a on a.id = b.appointment_id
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
  bl as (   -- revenue: what was billed in the period
    select b.id, ap.doctor_id, greatest(b.subtotal - b.discount, 0) as total, b.due
      from public.bills b join ap on ap.id = b.appointment_id
     where b.status <> 'cancelled' and (b.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
  py as (   -- cash in: money received in the period, whenever the bill was made
    select (y.at at time zone 'Asia/Kolkata')::date as day, ap.doctor_id, y.mode,
           case when y.kind = 'payment' then y.amount else -y.amount end as v
      from public.payments y join public.bills b on b.id = y.bill_id join ap on ap.id = b.appointment_id
     where (y.at at time zone 'Asia/Kolkata')::date between p_from and p_to),
  ex as (
    select e.category, e.amount from public.expenses e
     where e.approved and e.exp_date between p_from and p_to and p_doctor is null and p_speciality is null),
  due_all as (   -- money still owed on every open bill, not only this period
    select coalesce(sum(b.due), 0) as v from public.bills b join ap on ap.id = b.appointment_id where b.status in ('unpaid','partial') and b.subtotal > 0)
  select jsonb_build_object(
    'bookings', (select count(*) from ap where appt_date between p_from and p_to),
    'online_requests', (select count(*) from ap where appt_date between p_from and p_to and source = 'website'),
    'visits', (select count(*) from ap where appt_date between p_from and p_to and checked_in_at is not null),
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
            or exists (select 1 from py where py.doctor_id = d.id)) q)
  ) into res;
  return res;
end $$;

-- website "call me back" form
create function public.submit_enquiry(p_name text, p_phone text, p_interest text, p_consent boolean default false) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\\s+', ' ', 'g'));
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

-- marketing: bookings, visits, spend and cost per visit by channel (numbers only)""")

# marketing_channels: add enquiries
old = s[s.index("create function public.marketing_channels(p_from date, p_to date)"):s.index("-- full-range totals per person for the admin activity screen")]
new = """create function public.marketing_channels(p_from date, p_to date)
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

"""
s = s.replace(old, new)

# audit
s = rep(s, "create trigger audit_services after insert or update or delete on public.services for each row execute function public.audit();",
        """create trigger audit_services after insert or update or delete on public.services for each row execute function public.audit();
create trigger audit_payments after insert or update or delete on public.payments for each row execute function public.audit();
create trigger audit_shifts after insert or update or delete on public.cash_shifts for each row execute function public.audit();
create trigger audit_expenses after insert or update or delete on public.expenses for each row execute function public.audit();
create trigger audit_leads after insert or update or delete on public.leads for each row execute function public.audit();
create trigger audit_camps after insert or update or delete on public.camps for each row execute function public.audit();
create trigger audit_settings after insert or update or delete on public.settings for each row execute function public.audit();""")
# audit summary: say "payment" for the payments table
s = rep(s, "    n := to_jsonb(new); diff := n; summ := 'created';", "    n := to_jsonb(new); diff := n;\n    summ := case when tg_table_name = 'payments' then (n ->> 'kind') || ' ' || (n ->> 'amount') || ' ' || (n ->> 'mode') else 'created' end;")

# RLS
s = rep(s, "alter table public.attendance enable row level security;", """alter table public.payments enable row level security;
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

alter table public.attendance enable row level security;""")

s = rep(s, "grant select on public.attendance to authenticated;", """grant select, insert on public.payments to authenticated;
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
grant select on public.attendance to authenticated;""")

s = s.rstrip() + "\n\ninsert into public.settings (key, value) values ('discount_limit_pct', 20);\n"
open(p, 'w', encoding='utf-8').write(s)
print('schema patched')
