-- Zahir & Associate: Consultation Booking System
-- STATUS: PROPOSED. Not executed. Requires explicit approval before running.
-- All access goes through server-side routes using the service role.
-- anon/authenticated roles get no grants and no policies (deny by default).

begin;

create sequence if not exists public.consultation_ref_seq start 1;

create table if not exists public.consultation_requests (
  id uuid primary key default gen_random_uuid(),
  request_ref text not null unique default (
    'ZA-' || to_char(now() at time zone 'Asia/Dhaka', 'YYMMDD') || '-' ||
    lpad(nextval('public.consultation_ref_seq')::text, 5, '0')
  ),
  full_name text not null check (char_length(full_name) between 2 and 120),
  company_name text check (company_name is null or char_length(company_name) <= 160),
  mobile_number text not null check (mobile_number ~ '^\+8801[3-9][0-9]{8}$'),
  email text check (email is null or (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  service text not null check (service in (
    'Tax Compliance','VAT Compliance','Accounts Preparation','RJSC Services','SME 360°','Other Consultation'
  )),
  consultation_method text not null check (consultation_method in (
    'Phone Call','Online Meeting','In-person Meeting'
  )),
  preferred_date date,
  preferred_time time,
  requirements text check (requirements is null or char_length(requirements) <= 1500),
  privacy_consent boolean not null check (privacy_consent = true),
  status text not null default 'New' check (status in (
    'New','Contacted','Scheduled','Completed','Converted','Cancelled'
  )),
  source text not null default 'website' check (source in ('website','chatbot','admin')),
  assigned_staff text check (assigned_staff is null or char_length(assigned_staff) <= 120),
  internal_remarks text check (internal_remarks is null or char_length(internal_remarks) <= 4000),
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 100),
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists consultation_requests_status_idx on public.consultation_requests (status);
create index if not exists consultation_requests_created_idx on public.consultation_requests (created_at desc);
create index if not exists consultation_requests_dupe_idx on public.consultation_requests (mobile_number, service, created_at desc);
create index if not exists consultation_requests_ip_idx on public.consultation_requests (ip_hash, created_at desc);

create table if not exists public.consultation_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.consultation_requests(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid,
  changed_by_email text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists consultation_status_history_req_idx on public.consultation_status_history (request_id, created_at desc);

-- Allow-list of staff who may use the admin dashboard. Managed manually by the owner.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'staff' check (role in ('owner','admin','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Attempt log used for atomic, database-level rate limiting (hashed IPs only).
create table if not exists public.consultation_rate_events (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists consultation_rate_events_idx on public.consultation_rate_events (ip_hash, created_at desc);

create or replace function public.touch_consultation_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists consultation_requests_touch on public.consultation_requests;
create trigger consultation_requests_touch
  before update on public.consultation_requests
  for each row execute function public.touch_consultation_updated_at();

-- Database-level duplicate guard: same mobile number + same service within 24 hours
-- (Cancelled requests do not block a new one). A transaction-scoped advisory lock keyed on
-- mobile+service serialises concurrent inserts, so two simultaneous submissions can never
-- both pass the check. This fires for every insert, including direct ones.
create or replace function public.guard_consultation_duplicate()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('consultation:' || new.mobile_number || ':' || new.service, 0));
  if new.status <> 'Cancelled' and exists (
    select 1 from public.consultation_requests r
     where r.mobile_number = new.mobile_number
       and r.service = new.service
       and r.status <> 'Cancelled'
       and r.created_at > now() - interval '24 hours'
  ) then
    raise exception 'duplicate_consultation' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists consultation_requests_dupe_guard on public.consultation_requests;
create trigger consultation_requests_dupe_guard
  before insert on public.consultation_requests
  for each row execute function public.guard_consultation_duplicate();

-- Single atomic entry point for public submissions. Idempotent on p_idempotency_key and
-- duplicate-safe under concurrency. Returns the existing reference when a retry or a
-- 24-hour duplicate is detected.
create or replace function public.submit_consultation_request(
  p_idempotency_key text,
  p_full_name text,
  p_company_name text,
  p_mobile_number text,
  p_email text,
  p_service text,
  p_consultation_method text,
  p_preferred_date date,
  p_preferred_time time,
  p_requirements text,
  p_privacy_consent boolean,
  p_source text,
  p_ip_hash text
) returns table (out_ref text, out_duplicate boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_ref text;
  v_count integer;
begin
  if p_idempotency_key is null or char_length(p_idempotency_key) < 16 then
    raise exception 'idempotency_key_required' using errcode = '22023';
  end if;

  select r.request_ref into v_ref from public.consultation_requests r
   where r.idempotency_key = p_idempotency_key;
  if found then
    return query select v_ref, true;
    return;
  end if;

  -- Atomic rate limit: serialise per ip_hash, then count + record in one transaction.
  if p_ip_hash is null or char_length(p_ip_hash) < 16 then
    raise exception 'ip_hash_required' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('ratelimit:' || p_ip_hash, 0));
  delete from public.consultation_rate_events where created_at < now() - interval '1 hour';
  select count(*) into v_count from public.consultation_rate_events
   where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes';
  if v_count >= 5 then
    raise exception 'rate_limited' using errcode = 'RL001';
  end if;
  insert into public.consultation_rate_events (ip_hash) values (p_ip_hash);

  begin
    insert into public.consultation_requests (
      idempotency_key, full_name, company_name, mobile_number, email, service,
      consultation_method, preferred_date, preferred_time, requirements,
      privacy_consent, source, ip_hash
    ) values (
      p_idempotency_key, p_full_name, p_company_name, p_mobile_number, p_email, p_service,
      p_consultation_method, p_preferred_date, p_preferred_time, p_requirements,
      p_privacy_consent, p_source, p_ip_hash
    ) returning request_ref into v_ref;
    return query select v_ref, false;
    return;
  exception when unique_violation then
    -- Lost a race: either the same key or the same mobile+service within 24h.
    select r.request_ref into v_ref from public.consultation_requests r
     where r.idempotency_key = p_idempotency_key;
    if found then
      -- Same client retry: the key is a secret held only by the submitter, so its own reference is safe to return.
      return query select v_ref, true;
      return;
    end if;
    if exists (
      select 1 from public.consultation_requests r
       where r.mobile_number = p_mobile_number
         and r.service = p_service
         and r.status <> 'Cancelled'
         and r.created_at > now() - interval '24 hours'
    ) then
      -- Someone else's (or an earlier) request: never disclose its reference.
      return query select null::text, true;
      return;
    end if;
    raise;
  end;
end;
$$;

-- Atomic admin update + audit trail.
create or replace function public.admin_update_consultation(
  p_id uuid,
  p_status text,
  p_assigned_staff text,
  p_internal_remarks text,
  p_actor uuid,
  p_actor_email text
) returns public.consultation_requests
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.consultation_requests;
  v_new public.consultation_requests;
  v_email text;
begin
  -- Defence in depth: the function itself verifies the actor is an ACTIVE admin.
  select a.email into v_email from public.admin_users a
   where a.user_id = p_actor and a.is_active = true;
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_old from public.consultation_requests where id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update public.consultation_requests
     set status = coalesce(p_status, status),
         assigned_staff = p_assigned_staff,
         internal_remarks = p_internal_remarks
   where id = p_id
   returning * into v_new;

  if p_status is not null and p_status <> v_old.status then
    insert into public.consultation_status_history (request_id, from_status, to_status, changed_by, changed_by_email)
    values (p_id, v_old.status, p_status, p_actor, v_email);
  end if;

  return v_new;
end;
$$;

alter table public.consultation_requests enable row level security;
alter table public.consultation_status_history enable row level security;
alter table public.admin_users enable row level security;
alter table public.consultation_rate_events enable row level security;
revoke all on public.consultation_rate_events from anon, authenticated;

revoke all on public.consultation_requests from anon, authenticated;
revoke all on public.consultation_status_history from anon, authenticated;
revoke all on public.admin_users from anon, authenticated;
revoke all on sequence public.consultation_ref_seq from anon, authenticated;
revoke all on function public.admin_update_consultation(uuid, text, text, text, uuid, text) from public, anon, authenticated;

grant select, insert, update on public.consultation_requests to service_role;
grant select, insert on public.consultation_status_history to service_role;
grant select on public.admin_users to service_role;
grant usage on sequence public.consultation_ref_seq to service_role;
grant execute on function public.admin_update_consultation(uuid, text, text, text, uuid, text) to service_role;

revoke all on function public.submit_consultation_request(text, text, text, text, text, text, text, date, time, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.submit_consultation_request(text, text, text, text, text, text, text, date, time, text, boolean, text, text) to service_role;
revoke all on function public.guard_consultation_duplicate() from public, anon, authenticated;
revoke all on function public.touch_consultation_updated_at() from public, anon, authenticated;

-- No RLS policies are created on purpose: anon and authenticated users cannot read,
-- insert, update or delete any consultation data. The service role bypasses RLS and is
-- only used inside server-side route handlers after validation / admin authorization.

-- Register the EXISTING Supabase Auth user as the first owner. No Auth user is created;
-- if the account does not exist the whole migration aborts and nothing is applied.
do $$
declare
  v_id uuid;
  v_email text;
begin
  select id, email into v_id, v_email from auth.users
   where lower(email) = 'zahirassociate2027@gmail.com';
  if v_id is null then
    raise exception 'Auth user zahirassociate2027@gmail.com not found; create it via Supabase Auth first';
  end if;
  insert into public.admin_users (user_id, email, full_name, role, is_active)
  values (v_id, v_email, 'Zahir & Associate', 'owner', true)
  on conflict (user_id) do update set role = 'owner', is_active = true;
end;
$$;

commit;
