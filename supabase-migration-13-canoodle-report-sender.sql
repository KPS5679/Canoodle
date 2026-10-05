-- ============================================================================
-- Canoodle — report alert sender name
--
-- Run this once in the Supabase dashboard: Project > SQL Editor > New query,
-- paste this whole file, and click "Run". Safe to re-run.
--
-- Report alert emails (from migration 12) now come from "Canoodle Reports"
-- instead of "Shagg Reports". Nothing else about the alerts changes, and the
-- existing trigger keeps using this function.
-- ============================================================================

create or replace function public.send_report_alert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Resend's shared test sender; replace once you verify your own domain.
  alert_from constant text := 'Canoodle Reports <onboarding@resend.dev>';
  api_key text;
  alert_to text;
  reporter_name text;
  reported_name text;
  what text;
begin
  select decrypted_secret into api_key from vault.decrypted_secrets where name = 'resend_api_key';
  select decrypted_secret into alert_to from vault.decrypted_secrets where name = 'report_alert_email';
  -- Not configured yet: report still saves, just no email.
  if api_key is null or alert_to is null then
    return new;
  end if;

  select username into reporter_name from profiles where id = new.reporter_id;
  select username into reported_name from profiles where id = new.reported_id;
  what := case
    when new.content_type is not null then initcap(new.content_type) || ' ' || new.content_id || ' (hidden pending review)'
    else 'User account'
  end;

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || api_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', alert_from,
      'to', jsonb_build_array(alert_to),
      'subject', 'New report: ' || coalesce(new.reason, 'no reason given'),
      'text',
        'A new report needs review.' || E'\n\n' ||
        'Reported: ' || what || E'\n' ||
        'Reported user: ' || coalesce(reported_name, '?') || ' (' || new.reported_id || ')' || E'\n' ||
        'Reported by: ' || coalesce(reporter_name, '?') || ' (' || new.reporter_id || ')' || E'\n' ||
        'Reason: ' || coalesce(new.reason, '') || E'\n' ||
        'Details: ' || coalesce(nullif(new.details, ''), '-') || E'\n\n' ||
        'Review it in Supabase: Table Editor > reports. To restore hidden content, set is_hidden = false on the pin or post.'
    )
  );
  return new;
exception when others then
  -- Never let an email problem block the report itself.
  return new;
end;
$$;

notify pgrst, 'reload schema';
