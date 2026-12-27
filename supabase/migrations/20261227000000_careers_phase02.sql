-- Zahir & Associate: Career Opportunities — Phase 02
-- STATUS: PROPOSED. NOT EXECUTED. Requires explicit Manager approval before applying.
-- Designed for isolated local/test Supabase first, then production only after sign-off.
-- Security model:
--   • All access flows through server-side Next.js routes using service_role after validation / getAdmin().
--   • Row Level Security (RLS) is ENABLED on every table with ZERO policies for anon/authenticated (deny by default).
--   • Private Storage bucket `career-cvs-private` (public = false, 5 MB cap, PDF/DOC/DOCX MIME allow-list).
--   • Admin RPCs re-verify the actor is an active row in public.admin_users (defence in depth).
--   • Reuses existing public.admin_users table from 20260101000000_consultation_requests.sql.

begin;

create sequence if not exists public.career_talent_ref_seq start 1;
create sequence if not exists public.career_requirement_ref_seq start 1;

-- 1. Talent Pool profiles (private — never publicly readable)
create table if not exists public.career_talent_profiles (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'ZA-TP-' || to_char(now() at time zone 'Asia/Dhaka', 'YYMMDD') || '-' ||
    lpad(nextval('public.career_talent_ref_seq')::text, 5, '0')
  ),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  mobile text not null check (char_length(mobile) between 7 and 24 and mobile ~ '^[+\d\s\-()]{7,24}$'),
  category_key text not null check (category_key in ('accounting','internal-audit','tax-vat','corporate-compliance','other')),
  profession text not null check (char_length(profession) between 2 and 120),
  qualifications text not null check (char_length(qualifications) between 2 and 500),
  skills text not null check (char_length(skills) between 3 and 500),
  experience text not null check (experience in ('0–1 years','1–3 years','3–5 years','5–8 years','8+ years')),
  arrangements text[] not null check (cardinality(arrangements) between 1 and 5),
  availability text not null check (availability in ('Immediate','Within 2 weeks','Within 1 month','By project / flexible')),
  -- Consent & retention metadata
  consent_accepted boolean not null check (consent_accepted = true),
  consent_at timestamptz not null default now(),
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  retention_until timestamptz not null default (now() + interval '365 days'),
  -- Private CV metadata (bytes stored in private bucket only; zero public URLs)
  cv_bucket text not null default 'career-cvs-private',
  cv_storage_path text not null unique check (char_length(cv_storage_path) between 8 and 300),
  cv_safe_filename text not null check (char_length(cv_safe_filename) between 5 and 160),
  cv_mime_type text not null check (cv_mime_type in (
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  )),
  cv_size_bytes integer not null check (cv_size_bytes between 1 and 5242880),
  cv_sha256 text not null check (char_length(cv_sha256) = 64),
  cv_deleted_at timestamptz,
  -- ZA-only workflow fields
  status text not null default 'Received' check (status in ('Received','Shortlisted','Interview','Offered','Assigned','Closed')),
  internal_notes text check (internal_notes is null or char_length(internal_notes) <= 4000),
  -- Abuse prevention & idempotency
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 100),
  ip_hash text not null check (char_length(ip_hash) >= 16),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists career_talent_status_idx on public.career_talent_profiles (status) where deleted_at is null;
create index if not exists career_talent_category_idx on public.career_talent_profiles (category_key) where deleted_at is null;
create index if not exists career_talent_created_idx on public.career_talent_profiles (created_at desc);
create index if not exists career_talent_dupe_idx on public.career_talent_profiles (lower(email), category_key, created_at desc);
create index if not exists career_talent_retention_idx on public.career_talent_profiles (retention_until) where deleted_at is null;

-- 2. Client Requirements (private — never publicly readable)
create table if not exists public.career_client_requirements (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'ZA-CR-' || to_char(now() at time zone 'Asia/Dhaka', 'YYMMDD') || '-' ||
    lpad(nextval('public.career_requirement_ref_seq')::text, 5, '0')
  ),
  company_name text not null check (char_length(company_name) between 2 and 160),
  contact_person text not null check (char_length(contact_person) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  mobile text not null check (char_length(mobile) between 7 and 24 and mobile ~ '^[+\d\s\-()]{7,24}$'),
  category_key text not null check (category_key in ('accounting','internal-audit','tax-vat','corporate-compliance','other')),
  required_role text not null check (char_length(required_role) between 2 and 120),
  headcount integer not null check (headcount between 1 and 50),
  duration text not null check (duration in ('Short-term / Project','1–3 months','3–6 months','6–12 months','Ongoing / Full-time')),
  location text not null check (char_length(location) between 2 and 120),
  skills text not null check (char_length(skills) between 3 and 500),
  scope text not null check (char_length(scope) between 10 and 1500),
  -- Consent & retention metadata
  consent_accepted boolean not null check (consent_accepted = true),
  consent_at timestamptz not null default now(),
  consent_version text not null check (char_length(consent_version) between 1 and 40),
  retention_until timestamptz not null default (now() + interval '365 days'),
  -- ZA-only workflow fields
  status text not null default 'New' check (status in ('New','Reviewing','Matching','Proposed','Assigned','Closed')),
  internal_notes text check (internal_notes is null or char_length(internal_notes) <= 4000),
  -- Abuse prevention & idempotency
  idempotency_key text not null unique check (char_length(idempotency_key) between 16 and 100),
  ip_hash text not null check (char_length(ip_hash) >= 16),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists career_req_status_idx on public.career_client_requirements (status) where deleted_at is null;
create index if not exists career_req_category_idx on public.career_client_requirements (category_key) where deleted_at is null;
create index if not exists career_req_created_idx on public.career_client_requirements (created_at desc);
create index if not exists career_req_dupe_idx on public.career_client_requirements (lower(email), lower(required_role), created_at desc);
create index if not exists career_req_retention_idx on public.career_client_requirements (retention_until) where deleted_at is null;

-- 3. Internal ZA-Controlled Matching & Assignments (no direct client-candidate messaging)
create table if not exists public.career_assignments (
  id uuid primary key default gen_random_uuid(),
  talent_id uuid not null references public.career_talent_profiles(id) on delete cascade,
  requirement_id uuid not null references public.career_client_requirements(id) on delete cascade,
  status text not null default 'Shortlisted' check (status in ('Shortlisted','Interview','Proposed','Offered','Assigned','Released','Closed')),
  notes text check (notes is null or char_length(notes) <= 2000),
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (talent_id, requirement_id)
);

create index if not exists career_assignments_req_idx on public.career_assignments (requirement_id);
create index if not exists career_assignments_talent_idx on public.career_assignments (talent_id);

-- 4. Audit History (stores non-sensitive event metadata for compliance traceability)
create table if not exists public.career_activity_history (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('talent','requirement','assignment','cv','retention')),
  entity_id uuid,
  entity_ref text,
  action text not null check (char_length(action) between 2 and 80),
  from_value text,
  to_value text,
  summary text check (summary is null or char_length(summary) <= 500),
  actor_id uuid,
  actor_email text,
  created_at timestamptz not null default now()
);

create index if not exists career_history_entity_idx on public.career_activity_history (entity_type, entity_id, created_at desc);
create index if not exists career_history_created_idx on public.career_activity_history (created_at desc);

-- 5. Atomic DB-level Rate Limiting (hashed keys only — never raw IPs)
create table if not exists public.career_rate_events (
  id bigint generated always as identity primary key,
  scope text not null check (scope in ('talent','requirement','cv_signed_url')),
  actor_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists career_rate_events_lookup_idx on public.career_rate_events (scope, actor_hash, created_at desc);

-- Triggers: updated_at timestamps
create or replace function public.touch_career_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists career_talent_touch on public.career_talent_profiles;
create trigger career_talent_touch before update on public.career_talent_profiles
  for each row execute function public.touch_career_updated_at();

drop trigger if exists career_req_touch on public.career_client_requirements;
create trigger career_req_touch before update on public.career_client_requirements
  for each row execute function public.touch_career_updated_at();

drop trigger if exists career_assign_touch on public.career_assignments;
create trigger career_assign_touch before update on public.career_assignments
  for each row execute function public.touch_career_updated_at();

-- Triggers: Duplicate submission guards with transaction-scoped advisory locks
create or replace function public.guard_career_talent_duplicate()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('career_talent:' || lower(new.email) || ':' || new.category_key, 0));
  if new.deleted_at is null and new.status <> 'Closed' and exists (
    select 1 from public.career_talent_profiles t
     where lower(t.email) = lower(new.email)
       and t.category_key = new.category_key
       and t.deleted_at is null
       and t.status <> 'Closed'
       and t.created_at > now() - interval '24 hours'
  ) then
    raise exception 'duplicate_talent' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists career_talent_dupe_guard on public.career_talent_profiles;
create trigger career_talent_dupe_guard before insert on public.career_talent_profiles
  for each row execute function public.guard_career_talent_duplicate();

create or replace function public.guard_career_req_duplicate()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('career_req:' || lower(new.email) || ':' || lower(new.required_role), 0));
  if new.deleted_at is null and new.status <> 'Closed' and exists (
    select 1 from public.career_client_requirements r
     where lower(r.email) = lower(new.email)
       and lower(r.required_role) = lower(new.required_role)
       and r.deleted_at is null
       and r.status <> 'Closed'
       and r.created_at > now() - interval '24 hours'
  ) then
    raise exception 'duplicate_requirement' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists career_req_dupe_guard on public.career_client_requirements;
create trigger career_req_dupe_guard before insert on public.career_client_requirements
  for each row execute function public.guard_career_req_duplicate();

-- RPC: Submit Talent Pool Entry (submit-only, rate-limited, idempotent, duplicate-safe)
create or replace function public.submit_career_talent(
  p_idempotency_key text,
  p_full_name text,
  p_email text,
  p_mobile text,
  p_category_key text,
  p_profession text,
  p_qualifications text,
  p_skills text,
  p_experience text,
  p_arrangements text[],
  p_availability text,
  p_consent_version text,
  p_cv_storage_path text,
  p_cv_safe_filename text,
  p_cv_mime_type text,
  p_cv_size_bytes integer,
  p_cv_sha256 text,
  p_ip_hash text
) returns table (out_id uuid, out_ref text, out_duplicate boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_ref text;
  v_count integer;
begin
  select id, reference into v_id, v_ref from public.career_talent_profiles where idempotency_key = p_idempotency_key;
  if found then
    return query select v_id, v_ref, true;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('career_rl:talent:' || p_ip_hash, 0));
  delete from public.career_rate_events where created_at < now() - interval '1 hour';
  select count(*) into v_count from public.career_rate_events
   where scope = 'talent' and actor_hash = p_ip_hash and created_at > now() - interval '10 minutes';
  if v_count >= 3 then
    raise exception 'rate_limited' using errcode = 'RL001';
  end if;
  insert into public.career_rate_events (scope, actor_hash) values ('talent', p_ip_hash);

  begin
    insert into public.career_talent_profiles (
      idempotency_key, full_name, email, mobile, category_key, profession,
      qualifications, skills, experience, arrangements, availability,
      consent_accepted, consent_version, cv_storage_path, cv_safe_filename,
      cv_mime_type, cv_size_bytes, cv_sha256, ip_hash
    ) values (
      p_idempotency_key, p_full_name, p_email, p_mobile, p_category_key, p_profession,
      p_qualifications, p_skills, p_experience, p_arrangements, p_availability,
      true, p_consent_version, p_cv_storage_path, p_cv_safe_filename,
      p_cv_mime_type, p_cv_size_bytes, p_cv_sha256, p_ip_hash
    ) returning id, reference into v_id, v_ref;

    insert into public.career_activity_history (entity_type, entity_id, entity_ref, action, to_value, summary)
    values ('talent', v_id, v_ref, 'submitted', 'Received', 'New Talent Pool submission recorded with consent.');

    return query select v_id, v_ref, false;
    return;
  exception when unique_violation then
    select id, reference into v_id, v_ref from public.career_talent_profiles where idempotency_key = p_idempotency_key;
    if found then
      return query select v_id, v_ref, true;
      return;
    end if;
    -- Do not reveal another submitter's reference on a 24h duplicate.
    return query select null::uuid, null::text, true;
    return;
  end;
end;
$$;

-- RPC: Submit Client Requirement (submit-only, rate-limited, idempotent, duplicate-safe)
create or replace function public.submit_career_requirement(
  p_idempotency_key text,
  p_company_name text,
  p_contact_person text,
  p_email text,
  p_mobile text,
  p_category_key text,
  p_required_role text,
  p_headcount integer,
  p_duration text,
  p_location text,
  p_skills text,
  p_scope text,
  p_consent_version text,
  p_ip_hash text
) returns table (out_id uuid, out_ref text, out_duplicate boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_ref text;
  v_count integer;
begin
  select id, reference into v_id, v_ref from public.career_client_requirements where idempotency_key = p_idempotency_key;
  if found then
    return query select v_id, v_ref, true;
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('career_rl:req:' || p_ip_hash, 0));
  delete from public.career_rate_events where created_at < now() - interval '1 hour';
  select count(*) into v_count from public.career_rate_events
   where scope = 'requirement' and actor_hash = p_ip_hash and created_at > now() - interval '10 minutes';
  if v_count >= 5 then
    raise exception 'rate_limited' using errcode = 'RL001';
  end if;
  insert into public.career_rate_events (scope, actor_hash) values ('requirement', p_ip_hash);

  begin
    insert into public.career_client_requirements (
      idempotency_key, company_name, contact_person, email, mobile,
      category_key, required_role, headcount, duration, location, skills,
      scope, consent_accepted, consent_version, ip_hash
    ) values (
      p_idempotency_key, p_company_name, p_contact_person, p_email, p_mobile,
      p_category_key, p_required_role, p_headcount, p_duration, p_location, p_skills,
      p_scope, true, p_consent_version, p_ip_hash
    ) returning id, reference into v_id, v_ref;

    insert into public.career_activity_history (entity_type, entity_id, entity_ref, action, to_value, summary)
    values ('requirement', v_id, v_ref, 'submitted', 'New', 'New Client Requirement submission recorded with consent.');

    return query select v_id, v_ref, false;
    return;
  exception when unique_violation then
    select id, reference into v_id, v_ref from public.career_client_requirements where idempotency_key = p_idempotency_key;
    if found then
      return query select v_id, v_ref, true;
      return;
    end if;
    return query select null::uuid, null::text, true;
    return;
  end;
end;
$$;

-- RPC: Admin status/note update with active admin check + audit trail
create or replace function public.admin_update_career_talent(
  p_id uuid,
  p_status text,
  p_internal_notes text,
  p_actor uuid
) returns public.career_talent_profiles
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_old public.career_talent_profiles;
  v_new public.career_talent_profiles;
begin
  select a.email into v_email from public.admin_users a where a.user_id = p_actor and a.is_active = true;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_old from public.career_talent_profiles where id = p_id and deleted_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;

  update public.career_talent_profiles
     set status = coalesce(p_status, status),
         internal_notes = coalesce(p_internal_notes, internal_notes)
   where id = p_id
   returning * into v_new;

  if p_status is not null and p_status <> v_old.status then
    insert into public.career_activity_history (entity_type, entity_id, entity_ref, action, from_value, to_value, actor_id, actor_email)
    values ('talent', p_id, v_old.reference, 'status_changed', v_old.status, p_status, p_actor, v_email);
  end if;
  return v_new;
end;
$$;

create or replace function public.admin_update_career_requirement(
  p_id uuid,
  p_status text,
  p_internal_notes text,
  p_actor uuid
) returns public.career_client_requirements
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_old public.career_client_requirements;
  v_new public.career_client_requirements;
begin
  select a.email into v_email from public.admin_users a where a.user_id = p_actor and a.is_active = true;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into v_old from public.career_client_requirements where id = p_id and deleted_at is null for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;

  update public.career_client_requirements
     set status = coalesce(p_status, status),
         internal_notes = coalesce(p_internal_notes, internal_notes)
   where id = p_id
   returning * into v_new;

  if p_status is not null and p_status <> v_old.status then
    insert into public.career_activity_history (entity_type, entity_id, entity_ref, action, from_value, to_value, actor_id, actor_email)
    values ('requirement', p_id, v_old.reference, 'status_changed', v_old.status, p_status, p_actor, v_email);
  end if;
  return v_new;
end;
$$;

-- RPC: Admin manual ZA-controlled match/assignment
create or replace function public.admin_upsert_career_assignment(
  p_talent_id uuid,
  p_requirement_id uuid,
  p_status text,
  p_notes text,
  p_actor uuid
) returns public.career_assignments
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_t_ref text;
  v_r_ref text;
  v_row public.career_assignments;
begin
  select a.email into v_email from public.admin_users a where a.user_id = p_actor and a.is_active = true;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;

  select reference into v_t_ref from public.career_talent_profiles where id = p_talent_id and deleted_at is null;
  select reference into v_r_ref from public.career_client_requirements where id = p_requirement_id and deleted_at is null;
  if v_t_ref is null or v_r_ref is null then raise exception 'not_found' using errcode = 'P0002'; end if;

  insert into public.career_assignments (talent_id, requirement_id, status, notes, assigned_by, assigned_by_email)
  values (p_talent_id, p_requirement_id, p_status, p_notes, p_actor, v_email)
  on conflict (talent_id, requirement_id)
  do update set status = excluded.status, notes = excluded.notes, assigned_by = p_actor, assigned_by_email = v_email, updated_at = now()
  returning * into v_row;

  insert into public.career_activity_history (entity_type, entity_id, entity_ref, action, to_value, summary, actor_id, actor_email)
  values ('assignment', v_row.id, v_t_ref || ' ↔ ' || v_r_ref, 'assignment_updated', p_status, 'ZA-controlled assignment updated.', p_actor, v_email);

  return v_row;
end;
$$;

-- Retention helper (manual or scheduled after Manager approval)
create or replace function public.list_expired_career_cv_paths()
returns table (talent_id uuid, cv_storage_path text)
language sql security definer set search_path = '' as $$
  select id, cv_storage_path from public.career_talent_profiles
   where retention_until < now() and cv_deleted_at is null;
$$;

-- Private Storage Bucket (public = false, 5 MB limit, PDF/DOC/DOCX only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'career-cvs-private',
  'career-cvs-private',
  false,
  5242880,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;

-- RLS: DENY BY DEFAULT on all Career tables (no anon/authenticated policies or grants)
alter table public.career_talent_profiles enable row level security;
alter table public.career_client_requirements enable row level security;
alter table public.career_assignments enable row level security;
alter table public.career_activity_history enable row level security;
alter table public.career_rate_events enable row level security;

revoke all on public.career_talent_profiles from public, anon, authenticated;
revoke all on public.career_client_requirements from public, anon, authenticated;
revoke all on public.career_assignments from public, anon, authenticated;
revoke all on public.career_activity_history from public, anon, authenticated;
revoke all on public.career_rate_events from public, anon, authenticated;
revoke all on sequence public.career_talent_ref_seq from public, anon, authenticated;
revoke all on sequence public.career_requirement_ref_seq from public, anon, authenticated;

grant select, insert, update, delete on public.career_talent_profiles to service_role;
grant select, insert, update, delete on public.career_client_requirements to service_role;
grant select, insert, update, delete on public.career_assignments to service_role;
grant select, insert on public.career_activity_history to service_role;
grant select, insert, delete on public.career_rate_events to service_role;
grant usage on sequence public.career_talent_ref_seq to service_role;
grant usage on sequence public.career_requirement_ref_seq to service_role;

revoke all on function public.touch_career_updated_at() from public, anon, authenticated;
revoke all on function public.guard_career_talent_duplicate() from public, anon, authenticated;
revoke all on function public.guard_career_req_duplicate() from public, anon, authenticated;
revoke all on function public.submit_career_talent(text,text,text,text,text,text,text,text,text,text[],text,text,text,text,text,integer,text,text) from public, anon, authenticated;
revoke all on function public.submit_career_requirement(text,text,text,text,text,text,text,integer,text,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public.admin_update_career_talent(uuid,text,text,uuid) from public, anon, authenticated;
revoke all on function public.admin_update_career_requirement(uuid,text,text,uuid) from public, anon, authenticated;
revoke all on function public.admin_upsert_career_assignment(uuid,uuid,text,text,uuid) from public, anon, authenticated;
revoke all on function public.list_expired_career_cv_paths() from public, anon, authenticated;

grant execute on function public.submit_career_talent(text,text,text,text,text,text,text,text,text,text[],text,text,text,text,text,integer,text,text) to service_role;
grant execute on function public.submit_career_requirement(text,text,text,text,text,text,text,integer,text,text,text,text,text,text) to service_role;
grant execute on function public.admin_update_career_talent(uuid,text,text,uuid) to service_role;
grant execute on function public.admin_update_career_requirement(uuid,text,text,uuid) to service_role;
grant execute on function public.admin_upsert_career_assignment(uuid,uuid,text,text,uuid) to service_role;
grant execute on function public.list_expired_career_cv_paths() to service_role;

-- NOTE: No policies are added on storage.objects for `career-cvs-private`.
-- Supabase blocks anon/authenticated reads and writes by default on private buckets.
-- Authorized admins receive short-lived (60s) signed URLs issued strictly server-side after getAdmin().

commit;
