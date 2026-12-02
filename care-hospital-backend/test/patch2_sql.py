def rep(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:80])
    return s.replace(a, b)

p = 'supabase/schema.sql'; s = open(p, encoding='utf-8').read()

# ---------- 01.09 time slots ----------
s = rep(s, """  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);""", """  start_time time not null,
  end_time time not null,
  slot_minutes smallint not null default 15 check (slot_minutes between 5 and 120),
  check (end_time > start_time)
);""")
s = rep(s, """  appt_time text check (char_length(appt_time) <= 20),""", """  appt_time text check (char_length(appt_time) <= 20),
  slot_time time,                                 -- set when the doctor has fixed time slots""")
s = rep(s, """create index appointments_patient_idx on public.appointments(patient_id);""", """create index appointments_patient_idx on public.appointments(patient_id);
-- one patient per doctor per time slot; this also stops two people booking the same slot at the same moment
create unique index appt_slot_uniq on public.appointments(doctor_id, appt_date, slot_time)
  where slot_time is not null and status not in ('cancelled','no_show');""")
s = rep(s, """    perform public.check_doctor_available(new.doctor_id, new.appt_date, coalesce(r::text, '') = 'admin');
    return new;
  end if;""", """    perform public.check_doctor_available(new.doctor_id, new.appt_date, coalesce(r::text, '') = 'admin');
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
  end if;""")
s = rep(s, """    if (new.doctor_id, new.appt_date, new.appt_time) is distinct from (old.doctor_id, old.appt_date, old.appt_time) then
      if r <> 'reception' then raise exception 'Only the front desk can reschedule'; end if;
      if old.status not in ('requested','confirmed') then raise exception 'Cannot reschedule after check-in'; end if;
    end if;""", """    if (new.doctor_id, new.appt_date, new.appt_time, new.slot_time) is distinct from (old.doctor_id, old.appt_date, old.appt_time, old.slot_time) then
      if r <> 'reception' then raise exception 'Only the front desk can reschedule'; end if;
      if old.status not in ('requested','confirmed') then raise exception 'Cannot reschedule after check-in'; end if;
    end if;
    if new.slot_time is not null and (new.doctor_id, new.appt_date, new.slot_time) is distinct from (old.doctor_id, old.appt_date, old.slot_time)
       and not exists (select 1 from public.doctor_sessions s where s.doctor_id = new.doctor_id
              and s.weekday = extract(dow from new.appt_date)::int
              and new.slot_time >= s.start_time and new.slot_time < s.end_time) then
      raise exception 'That time is outside the doctor''s sitting hours';
    end if;""")
s = rep(s, """  if (new.doctor_id, new.appt_date) is distinct from (old.doctor_id, old.appt_date) then
    perform public.check_doctor_available(new.doctor_id, new.appt_date, r = 'admin');
  end if;
""", """  if (new.doctor_id, new.appt_date) is distinct from (old.doctor_id, old.appt_date) then
    perform public.check_doctor_available(new.doctor_id, new.appt_date, r = 'admin');
  end if;
  if new.slot_time is not null and new.slot_time is distinct from old.slot_time then
    new.appt_time := ltrim(to_char(new.slot_time, 'HH12:MI am'), '0');
  end if;
""")

# booking with slot
s = rep(s, """  p_consent boolean default false, p_heard text default null
) returns bigint""", """  p_consent boolean default false, p_heard text default null, p_slot time default null
) returns bigint""")
s = rep(s, """  insert into public.appointments (patient_id, doctor_id, appt_date, reason, source, heard_from, status)
  values (pid, p_doctor_id, p_date, left(btrim(coalesce(p_reason, '')), 300), 'website', p_heard, 'requested')
  returning id into aid;
  return aid;""", """  begin
    insert into public.appointments (patient_id, doctor_id, appt_date, slot_time, reason, source, heard_from, status)
    values (pid, p_doctor_id, p_date, p_slot, left(btrim(coalesce(p_reason, '')), 300), 'website', p_heard, 'requested')
    returning id into aid;
  exception when unique_violation then
    raise exception 'That time was just booked by someone else. Please choose another time';
  end;
  return aid;""")
s = rep(s, "grant execute on function public.book_appointment(text, text, int, text, bigint, date, text, boolean, text) to anon, authenticated;",
        "grant execute on function public.book_appointment(text, text, int, text, bigint, date, text, boolean, text, time) to anon, authenticated;\ngrant execute on function public.doctor_slots(bigint, date) to anon, authenticated;")
s = rep(s, "priority, status, token_no,", "slot_time, priority, status, token_no,")

# ---------- new tables: attendance, tasks, campaigns ----------
s = rep(s, "-- ---------- helpers ----------", """-- 02.11 attendance, shifts, tasks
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

-- ---------- helpers ----------""")

s = rep(s, "-- full-range totals per person for the admin activity screen", """-- free / taken time slots for a doctor on a date (times only, no patient details)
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

-- marketing: bookings, visits, spend and cost per visit by channel (numbers only)
create function public.marketing_channels(p_from date, p_to date)
returns table (channel text, bookings bigint, visits bigint, spend numeric, cost_per_visit numeric)
language sql stable security definer set search_path = '' as $$
  with a as (
    select coalesce(x.heard_from, 'not asked') as ch, count(*) as b, count(*) filter (where x.checked_in_at is not null) as v
      from public.appointments x where x.appt_date between p_from and p_to group by 1),
  c as (  -- a campaign's spend is spread evenly over its days; only the days inside the period count
    select k.channel as ch,
           sum(k.spend * (least(k.to_date, p_to) - greatest(k.from_date, p_from) + 1)::numeric / (k.to_date - k.from_date + 1)) as s
      from public.campaigns k where k.from_date <= p_to and k.to_date >= p_from group by 1)
  select coalesce(a.ch, c.ch), coalesce(a.b, 0), coalesce(a.v, 0), round(coalesce(c.s, 0), 2),
         case when coalesce(a.v, 0) > 0 and c.s is not null then round(c.s / a.v, 2) end
    from a full join c on c.ch = a.ch
   where (select public.my_role()) in ('marketing','admin')
$$;

-- full-range totals per person for the admin activity screen""")

s = rep(s, "create trigger audit_doctors after insert or update or delete on public.doctors for each row execute function public.audit();",
        """create trigger audit_doctors after insert or update or delete on public.doctors for each row execute function public.audit();
create trigger audit_attendance after insert or update or delete on public.attendance for each row execute function public.audit();
create trigger audit_tasks after insert or update or delete on public.tasks for each row execute function public.audit();
create trigger audit_campaigns after insert or update or delete on public.campaigns for each row execute function public.audit();
create trigger audit_services after insert or update or delete on public.services for each row execute function public.audit();
create trigger audit_leave after insert or update or delete on public.doctor_leave for each row execute function public.audit();""")

s = rep(s, "create policy sessions_read on public.doctor_sessions", """alter table public.attendance enable row level security;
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

create policy sessions_read on public.doctor_sessions""")

s = rep(s, "grant select, insert, update on public.services to authenticated;", """grant select, insert, update on public.services to authenticated;
grant select on public.attendance to authenticated;
grant select, insert, update on public.tasks to authenticated;
grant select, insert, update, delete on public.campaigns to authenticated;
grant execute on function public.clock_in(), public.clock_out() to authenticated;
grant execute on function public.marketing_channels(date, date) to authenticated;""")
open(p, 'w', encoding='utf-8').write(s)

# ---------- tests ----------
p = 'test/test.mjs'; t = open(p, encoding='utf-8').read()
t = rep(t, "console.log('walk-in + activity log');", """console.log('time slots, double booking, payment retry');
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
await no('payment retry on a paid bill does nothing new', 'bill', `update bills set status='paid', payment_mode='cash' where appointment_id=1`);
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

console.log('walk-in + activity log');""")
open(p, 'w', encoding='utf-8').write(t)
print('sql + tests patched')
