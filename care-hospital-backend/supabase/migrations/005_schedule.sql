-- Scheduler: sends queued messages every 5 minutes and queues tomorrow's reminders once a day.
-- Needs the pg_cron and pg_net extensions (Database > Extensions in Supabase).
-- Replace the two values in CAPITALS before running. Not run in the local tests.
--   PROJECT-REF   the project's reference, as in https://PROJECT-REF.supabase.co
--   CRON-SECRET   the same long random value set as CRON_SECRET for the send-notifications function

select cron.schedule('care-send-messages', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://PROJECT-REF.supabase.co/functions/v1/send-notifications',
    headers := '{"Authorization": "Bearer CRON-SECRET", "Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb);
$job$);

-- 12:30 UTC = 6:00 pm in India: reminders for tomorrow's confirmed appointments
select cron.schedule('care-reminders', '30 12 * * *', $job$
  select net.http_post(
    url := 'https://PROJECT-REF.supabase.co/functions/v1/send-notifications?reminders=1',
    headers := '{"Authorization": "Bearer CRON-SECRET", "Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb);
$job$);

-- housekeeping: old rate-limit counters and handled webhook ids
select cron.schedule('care-cleanup', '15 20 * * *', $job$
  delete from public.rate_limits where bucket < now() - interval '2 days';
  delete from public.webhook_events where received_at < now() - interval '90 days';
$job$);
