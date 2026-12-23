-- =============================================================================
-- Magical Minds: demo requests from the website's booking form (website Phase 8)
--
-- Drafted in the website repo (magical-minds-website: docs/portal/demo-requests.sql,
-- docs/PLAN.md Phase 8, D36-D43). Copy it into the portal repo as
-- supabase/migrations/<timestamp>_demo_requests.sql, then
-- Run by hand in the Supabase SQL Editor, AFTER:
--   * 20261125174525_profiles.sql            (is_admin)
--   * 20261127180000_classes_attendance.sql  (enables pg_cron / Supabase Cron)
-- and AFTER the by-hand step below (the website secret's hash in Vault).
-- docs/portal/SETUP.md in the website repo walks through every step.
-- Safe to run more than once: "if not exists", "create or replace",
-- "drop ... if exists" before every "create trigger" / "create policy",
-- "revoke" and "grant"; cron.schedule() with an existing job name replaces
-- that job.
--
-- What this adds:
--   * public.demo_requests            one row per request from the website's
--                                     "Book a free demo" form
--   * submit_demo_request(...)        the website's ONLY way in (see below)
--   * demo_requests_stamp()           trigger: stamps contacted_at / closed_at
--                                     when an admin changes the status
--   * delete_expired_demo_requests()  the retention rule (D43), and one
--                                     Supabase Cron job that runs it nightly:
--                                     'magicalminds-delete-demo-requests'
--
-- Who can do what:
--   * anon (the website's server, with the publishable key): execute
--     submit_demo_request, and nothing else. No table access at all. The
--     publishable key is public (the portal's own pages ship it), so the
--     function also needs the website's own secret, DEMO_SUBMIT_SECRET.
--     Vault keeps only its SHA-256; the secret itself lives only in Vercel.
--   * authenticated: admins (is_admin()) read requests, change their status,
--     and delete them. Students and parents get nothing.
--   * service_role: nothing (like the portal's other tables).
--
-- What the website sends and gets back: the parent's name (2 to 60
-- characters), an Indian mobile as +91 and 10 digits, the child's age band,
-- the best time (or null), the privacy notice's and the consent box's
-- versions, and whether Turnstile passed (false when the form was sent
-- without JavaScript: D39). The function answers 'stored', 'duplicate' (the
-- same phone within 24 hours: no second row) or 'busy' (30 requests already
-- in the last hour, or 5 unverified ones for an unverified request). It
-- returns no row and no id. No IP address is stored.
--
-- Logs: keep the database setting log_parameter_max_length_on_error at its
-- default (0), so a failed call never writes its arguments (the secret, the
-- name, the phone) into the Postgres logs.
--
-- Changing the age bands (D36 is provisional): edit AGE_BANDS in the website
-- (src/content/demo-form.ts) and this file's demo_requests_child_age_band_check
-- together (a unit test holds them together), then, since "create table if
-- not exists" changes nothing on a table that exists, write a new migration:
--   alter table public.demo_requests drop constraint demo_requests_child_age_band_check;
--   alter table public.demo_requests add constraint demo_requests_child_age_band_check
--     check (child_age_band in (...));
--
-- The portal's "Demo requests" page is portal work: see the end of this file.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- DO THIS BY HAND ONCE (before running this file), in the SQL Editor.
--
-- On your own computer (NOT in Supabase), make the website's secret and its
-- hash. docs/portal/SETUP.md has the exact commands. The secret goes to
-- Vercel as DEMO_SUBMIT_SECRET; only the hash (64 hex characters) comes here.
-- Never paste the secret itself into Supabase or into a file.
--
-- select vault.create_secret('<the-64-character-hash>', 'demo_submit_secret_sha256',
--   'SHA-256 (hex) of the website''s DEMO_SUBMIT_SECRET, checked by submit_demo_request');
--
-- Rotating the secret later? Make a new secret and hash, update Vault, then
-- set the new secret on Vercel and redeploy (requests fail in between):
-- select vault.update_secret(
--   (select id from vault.secrets where name = 'demo_submit_secret_sha256'), '<the-new-hash>');
--
-- Check that it exists (shows the name only, not the value):
-- select name, created_at, updated_at from vault.secrets
--   where name = 'demo_submit_secret_sha256';
-- -----------------------------------------------------------------------------


-- -----------------------------------------------------------------------------
-- 1. The table
--
-- The choices, the phone's form and the name's length mirror the website's
-- checks exactly (src/lib/demo/schema.ts). For the name's content the website
-- refuses more (digits, links, direction marks); the table adds what keeps it
-- safe to read and to export: no control characters, and no leading = + - @
-- (a spreadsheet would run the name as a formula).
-- -----------------------------------------------------------------------------
create table if not exists public.demo_requests (
  id               uuid        primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  parent_name      text        not null
    constraint demo_requests_parent_name_check
      check (char_length(parent_name) between 2 and 60
             and parent_name !~ '^[-=+@]'
             and parent_name !~ '[[:cntrl:]]'),
  phone            text        not null
    constraint demo_requests_phone_check check (phone ~ '^\+91[6-9][0-9]{9}$'),
  child_age_band   text        not null
    constraint demo_requests_child_age_band_check
      check (child_age_band in ('4-or-younger', '5-6', '7-8', '9-10', '11-12', '13-or-older')),
  best_time        text
    constraint demo_requests_best_time_check
      check (best_time in ('morning', 'afternoon', 'evening', 'any')),
  consented_at     timestamptz not null default now(),
  privacy_version  text        not null
    constraint demo_requests_privacy_version_check check (char_length(privacy_version) between 1 and 40),
  consent_version  text        not null
    constraint demo_requests_consent_version_check check (char_length(consent_version) between 1 and 40),
  verified         boolean     not null,
  status           text        not null default 'new'
    constraint demo_requests_status_check check (status in ('new', 'contacted', 'closed')),
  contacted_at     timestamptz,
  closed_at        timestamptz
);

comment on table public.demo_requests is
  'Requests for a free demo class from the website''s booking form. Written only by submit_demo_request; read, updated (status) and deleted by admins. Deleted after 6 months, or a day after being closed (D43).';
comment on column public.demo_requests.verified is
  'Cloudflare Turnstile passed. False when the form was sent without JavaScript (D39): the website''s email says "Not spam-checked".';
comment on column public.demo_requests.privacy_version is
  'The privacy notice''s version the parent agreed to (PRIVACY_VERSION in the website''s src/content/legal.ts).';
comment on column public.demo_requests.consent_version is
  'The consent box''s version (CONSENT_VERSION in the website''s src/content/demo-form.ts).';

-- The duplicate check (same phone, last 24 hours), and the hourly count,
-- the retention job and the admin list (newest first).
create index if not exists demo_requests_phone_created_idx on public.demo_requests (phone, created_at desc);
create index if not exists demo_requests_created_idx       on public.demo_requests (created_at desc);


-- -----------------------------------------------------------------------------
-- 2. Status times
--
-- Admins change only the status (the grant below names that column alone);
-- this trigger keeps contacted_at and closed_at in step. Reopening a closed
-- request clears closed_at, so the retention job keeps it.
-- -----------------------------------------------------------------------------
create or replace function public.demo_requests_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if new.status in ('contacted', 'closed') and new.contacted_at is null then
      new.contacted_at := now();
    end if;
    if new.status = 'closed' then
      new.closed_at := now();
    else
      new.closed_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists demo_requests_stamp on public.demo_requests;
create trigger demo_requests_stamp
  before update on public.demo_requests
  for each row execute function public.demo_requests_stamp();


-- -----------------------------------------------------------------------------
-- 3. submit_demo_request: the website's only way in
--
-- SECURITY DEFINER, because anon has no privilege on the table. In order:
--   1. the website's secret: its SHA-256 must equal the hash in Vault, or the
--      call fails with 42501 (PostgREST answers 401) and nothing is read;
--   2. one call at a time (a transaction-level advisory lock), so two
--      requests at once cannot both pass the limits below;
--   3. the same phone within 24 hours: 'duplicate', no second row (this also
--      absorbs a double click and a resubmit);
--   4. 30 requests already in the last hour: 'busy' (a distributed flood);
--      and for an unverified request (no Turnstile token), 5 unverified ones
--      already in the last hour: 'busy', so a script that leaves the token
--      out can fill at most 5 of the 30 and never turn every parent away;
--   5. the insert (the table's checks refuse anything malformed: PostgREST
--      answers 400) and 'stored'.
-- The website maps every failure to "please try again" and logs only a code.
-- -----------------------------------------------------------------------------
create or replace function public.submit_demo_request(
  p_secret          text,
  p_parent_name     text,
  p_phone           text,
  p_child_age_band  text,
  p_best_time       text,
  p_privacy_version text,
  p_consent_version text,
  p_verified        boolean
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_expected text;
begin
  select ds.decrypted_secret into v_expected
    from vault.decrypted_secrets ds
    where ds.name = 'demo_submit_secret_sha256';

  if v_expected is null
     or p_secret is null
     or encode(sha256(convert_to(p_secret, 'UTF8')), 'hex') <> lower(btrim(v_expected)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.submit_demo_request'));

  if exists (
    select 1 from public.demo_requests r
    where r.phone = p_phone
      and r.created_at > now() - interval '24 hours'
  ) then
    return 'duplicate';
  end if;

  if (select count(*) from public.demo_requests r where r.created_at > now() - interval '1 hour') >= 30
     or (p_verified is not true and (
           select count(*) from public.demo_requests r
           where r.created_at > now() - interval '1 hour' and not r.verified
         ) >= 5) then
    return 'busy';
  end if;

  insert into public.demo_requests
    (parent_name, phone, child_age_band, best_time, privacy_version, consent_version, verified)
  values
    (p_parent_name, p_phone, p_child_age_band, p_best_time, p_privacy_version, p_consent_version, p_verified);

  return 'stored';
end;
$$;


-- -----------------------------------------------------------------------------
-- 4. Retention (D43): a request goes 6 months after it arrives, or a day
--    after an admin closes it (a day, so a close by mistake can be undone).
--    An admin deletes it sooner on a parent's request, or once the child's
--    student account exists. Run nightly by Supabase Cron, as postgres.
-- -----------------------------------------------------------------------------
create or replace function public.delete_expired_demo_requests()
returns integer
language sql
set search_path = ''
as $$
  with gone as (
    delete from public.demo_requests r
    where r.created_at < now() - interval '6 months'
       or (r.status = 'closed' and r.closed_at < now() - interval '1 day')
    returning 1
  )
  select count(*)::integer from gone;
$$;

-- Cron times are UTC. 03:00 India = 21:30 UTC on the PREVIOUS day:
-- '30 21 * * *'. Clear of the portal's other jobs (00:05 and 01:05 India).
select cron.schedule(
  'magicalminds-delete-demo-requests',
  '30 21 * * *',
  $cron$select public.delete_expired_demo_requests();$cron$
);


-- -----------------------------------------------------------------------------
-- 5. Row Level Security and privileges
--
-- Supabase grants every new table and function in "public" to anon,
-- authenticated and service_role by default, so each is revoked here first,
-- then only what is needed is granted back.
-- -----------------------------------------------------------------------------
alter table public.demo_requests enable row level security;

drop policy if exists "Admins can read demo requests" on public.demo_requests;
create policy "Admins can read demo requests"
  on public.demo_requests for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admins can update demo requests" on public.demo_requests;
create policy "Admins can update demo requests"
  on public.demo_requests for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins can delete demo requests" on public.demo_requests;
create policy "Admins can delete demo requests"
  on public.demo_requests for delete to authenticated
  using ((select public.is_admin()));

revoke all on table public.demo_requests from public, anon, authenticated, service_role;
grant select, delete on table public.demo_requests to authenticated;
grant update (status) on table public.demo_requests to authenticated;

revoke all on function public.submit_demo_request(text, text, text, text, text, text, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_demo_request(text, text, text, text, text, text, text, boolean) to anon;

-- Run only by the trigger and by the cron job (as postgres).
revoke all on function public.demo_requests_stamp()          from public, anon, authenticated, service_role;
revoke all on function public.delete_expired_demo_requests() from public, anon, authenticated, service_role;

-- PostgREST picks up the new function.
notify pgrst, 'reload schema';


-- =============================================================================
-- Checks to run after this file (optional, read-only unless marked):
--
-- -- RLS on, and the three admin policies:
-- select relname, relrowsecurity from pg_class where oid = 'public.demo_requests'::regclass;
-- select policyname, cmd from pg_policies where tablename = 'demo_requests' order by cmd;
--
-- -- Privileges: authenticated has SELECT and DELETE (and UPDATE of status);
-- -- anon and service_role have nothing on the table:
-- select grantee, privilege_type from information_schema.role_table_grants
--   where table_schema = 'public' and table_name = 'demo_requests' order by grantee;
-- select grantee, column_name, privilege_type from information_schema.column_privileges
--   where table_schema = 'public' and table_name = 'demo_requests' and privilege_type = 'UPDATE';
--
-- -- Only anon may call the function (expect true, false, false):
-- select has_function_privilege('anon',          'public.submit_demo_request(text,text,text,text,text,text,text,boolean)', 'execute'),
--        has_function_privilege('authenticated', 'public.submit_demo_request(text,text,text,text,text,text,text,boolean)', 'execute'),
--        has_function_privilege('service_role',  'public.submit_demo_request(text,text,text,text,text,text,text,boolean)', 'execute');
--
-- -- A wrong secret is refused (expect: ERROR 42501 "not allowed", no row):
-- select public.submit_demo_request('not-the-secret', 'Test Parent', '+919999999999', '7-8', null, 'test', 'test', false);
--
-- -- The job (schedule '30 21 * * *'):
-- select jobid, jobname, schedule, active, command from cron.job
--   where jobname = 'magicalminds-delete-demo-requests';
--
-- -- Recent runs of the job:
-- select d.status, d.return_message, d.start_time
--   from cron.job_run_details d
--   join cron.job j on j.jobid = d.jobid
--   where j.jobname = 'magicalminds-delete-demo-requests'
--   order by d.start_time desc limit 5;
--
-- -- The real end-to-end check is the website's: send the form on a preview
-- -- deployment set up as Production (docs/portal/SETUP.md, "Check it works").
-- =============================================================================


-- =============================================================================
-- To undo this file (DELETES EVERY REQUEST; run only if you mean it):
--
-- select cron.unschedule('magicalminds-delete-demo-requests');
-- drop function if exists public.submit_demo_request(text, text, text, text, text, text, text, boolean);
-- drop function if exists public.delete_expired_demo_requests();
-- drop table if exists public.demo_requests;          -- drops its trigger too
-- drop function if exists public.demo_requests_stamp();
-- delete from vault.secrets where name = 'demo_submit_secret_sha256';
-- notify pgrst, 'reload schema';
-- =============================================================================


-- =============================================================================
-- The portal's "Demo requests" page (portal work, outside the website repo)
--
-- Route: /admin/demo-requests. The website's email links there
-- (PORTAL_DEMO_REQUESTS_PATH in src/lib/demo/notify.ts): if the portal uses
-- another path, change that constant too.
--
--   * Admins only, like the other /admin pages; reads the table with the
--     signed-in admin's session (RLS does the rest). No new function needed.
--   * A list, newest first, filtered by status (New first; Contacted;
--     Closed): the parent's name, the phone with Call (tel:) and WhatsApp
--     (wa.me) buttons, the child's age band, the best time, when it arrived,
--     and a "Not spam-checked" tag where verified is false.
--   * Per request: Mark contacted, Close, Reopen (update status only), and
--     Delete (with a confirm: "Deleted for good").
--   * A line on the page: "Requests are deleted 6 months after they arrive,
--     or a day after you close them. Delete one now if a parent asks, or once
--     the child has a student account."
--   * Optional: a count of New requests on the admin home page.
-- =============================================================================
