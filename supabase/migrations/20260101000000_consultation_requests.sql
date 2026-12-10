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
  idempotency_key text unique,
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
begin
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
    values (p_id, v_old.status, p_status, p_actor, p_actor_email);
  end if;

  return v_new;
end;
$$;

alter table public.consultation_requests enable row level security;
alter table public.consultation_status_history enable row level security;
alter table public.admin_users enable row level security;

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

-- No RLS policies are created on purpose: anon and authenticated users cannot read,
-- insert, update or delete any consultation data. The service role bypasses RLS and is
-- only used inside server-side route handlers after validation / admin authorization.

commit;

-- After approval, register the first owner (replace the email):
-- insert into public.admin_users (user_id, email, full_name, role)
-- select id, email, 'Md. Zahirul Islam', 'owner' from auth.users where email = 'owner@example.com';
