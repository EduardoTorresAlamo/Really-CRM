-- Really CRM — Canonical Supabase Schema (Synchronized)
-- Includes all baseline tables, constraints, RLS policies, triggers, RPCs, and storage policies.

create extension if not exists "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================
create type client_type   as enum ('buyer', 'seller');
create type client_status as enum ('active', 'inactive', 'closed');
create type sale_type     as enum ('cash', 'loan');
create type property_type as enum ('house', 'condo', 'apartment', 'land', 'commercial');
create type doc_type      as enum ('id', 'pre_approval_letter', 'contract', 'other');
create type doc_status    as enum ('pending', 'received', 'verified');
create type client_stage  as enum ('lead', 'contacted', 'showing', 'negotiation', 'closed', 'lost');

-- ============================================================
-- PROFILES (one per authenticated realtor)
-- ============================================================
create table profiles (
  id                     uuid primary key references auth.users(id) on delete cascade,
  name                   text not null,
  email                  text not null,
  phone                  text,
  license_number         text,
  bio                    text,
  photo_url              text,
  daily_reminder_enabled boolean not null default false,
  onboarding_completed   boolean not null default false,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint uq_profiles_email unique (email)
);

-- ============================================================
-- CLIENTS
-- ============================================================
create table clients (
  id                  uuid primary key default uuid_generate_v4(),
  realtor_id          uuid not null references profiles(id) on delete cascade,
  client_type         client_type not null,
  status              client_status not null default 'active',
  stage               client_stage not null default 'lead',
  name                text not null,
  email               text,
  phone               text,
  notes               text,
  budget_min          numeric(12,2),
  budget_max          numeric(12,2),
  preferred_locations text[],
  property_types      property_type[],
  sale_type           sale_type,
  bedrooms_min        smallint,
  bedrooms_max        smallint,
  bathrooms_min       numeric(3,1),
  bathrooms_max       numeric(3,1),
  email_opt_out       boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint uq_clients_id_realtor unique (id, realtor_id),
  constraint chk_clients_budget_positive check (
    (budget_min is null or budget_min >= 0) and
    (budget_max is null or budget_max >= 0)
  ),
  constraint chk_clients_budget_range check (
    budget_min is null or budget_max is null or budget_min <= budget_max
  ),
  constraint chk_clients_bedrooms_range check (
    (bedrooms_min is null or bedrooms_min >= 0) and
    (bedrooms_max is null or bedrooms_max >= 0) and
    (bedrooms_min is null or bedrooms_max is null or bedrooms_min <= bedrooms_max)
  ),
  constraint chk_clients_bathrooms_range check (
    (bathrooms_min is null or bathrooms_min >= 0) and
    (bathrooms_max is null or bathrooms_max >= 0) and
    (bathrooms_min is null or bathrooms_max is null or bathrooms_min <= bathrooms_max)
  )
);

-- ============================================================
-- PROPERTIES (saved inventory per realtor)
-- ============================================================
create table properties (
  id               uuid primary key default gen_random_uuid(),
  realtor_id       uuid not null references profiles(id) on delete cascade,
  seller_client_id uuid,
  title            text not null,
  address          text,
  municipality     text,
  listing_url      text,
  property_type    property_type not null default 'house',
  sale_type        sale_type,
  price            numeric(12,2) check (price is null or price >= 0),
  bedrooms         smallint check (bedrooms is null or bedrooms >= 0),
  bathrooms        numeric(3,1) check (bathrooms is null or bathrooms >= 0),
  status           text not null default 'available' check (status in ('available', 'pending', 'sold', 'archived')),
  notes            text,
  raw_description  text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint uq_properties_id_realtor unique (id, realtor_id),
  constraint fk_properties_seller_client
    foreign key (seller_client_id, realtor_id)
    references clients(id, realtor_id)
    on delete set null (seller_client_id)
);

-- ============================================================
-- EMAIL TEMPLATES (custom, per realtor)
-- ============================================================
create table email_templates (
  id          uuid primary key default gen_random_uuid(),
  realtor_id  uuid not null references profiles(id) on delete cascade,
  name        text not null,
  subject     text not null,
  body        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ============================================================
-- DOCUMENTS (per client)
-- ============================================================
create table documents (
  id          uuid primary key default uuid_generate_v4(),
  client_id   uuid not null,
  realtor_id  uuid not null references profiles(id) on delete cascade,
  doc_type    doc_type not null,
  doc_status  doc_status not null default 'pending',
  file_url    text,
  file_name   text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint fk_documents_client_realtor
    foreign key (client_id, realtor_id)
    references clients(id, realtor_id)
    on delete cascade
);

-- ============================================================
-- FOLLOW-UPS
-- ============================================================
create table follow_ups (
  id              uuid primary key default uuid_generate_v4(),
  client_id       uuid not null,
  realtor_id      uuid not null references profiles(id) on delete cascade,
  scheduled_date  date not null,
  notes           text,
  completed       boolean not null default false,
  completed_at    timestamptz,
  email_sent      boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint fk_follow_ups_client_realtor
    foreign key (client_id, realtor_id)
    references clients(id, realtor_id)
    on delete cascade
);

-- ============================================================
-- CLIENT HISTORY (immutable audit log)
-- ============================================================
create table client_history (
  id          uuid primary key default uuid_generate_v4(),
  client_id   uuid not null,
  realtor_id  uuid not null references profiles(id) on delete cascade,
  event_type  text not null,
  description text not null,
  metadata    jsonb,
  created_at  timestamptz not null default now(),
  constraint fk_client_history_client_realtor
    foreign key (client_id, realtor_id)
    references clients(id, realtor_id)
    on delete cascade
);

-- ============================================================
-- PROPERTY MATCH CACHE, RATE LIMITS & EMAIL AUDIT LOGS
-- ============================================================
create table property_match_cache (
  id              uuid primary key default gen_random_uuid(),
  realtor_id      uuid not null references profiles(id) on delete cascade,
  property_hash   text not null,
  buyer_pool_hash text not null,
  parsed_property jsonb not null,
  matches         jsonb not null,
  match_source    text not null default 'local',
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null,
  constraint uq_match_cache_key unique (realtor_id, property_hash, buyer_pool_hash)
);

create table api_rate_limits (
  key          text primary key,
  count        integer not null,
  window_start timestamptz not null default now()
);

create table email_send_logs (
  id              uuid primary key default gen_random_uuid(),
  realtor_id      uuid not null references profiles(id) on delete cascade,
  client_id       uuid,
  email_type      text not null,
  recipient_email text not null,
  subject         text not null,
  status          text not null,
  created_at      timestamptz not null default now()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table profiles             enable row level security;
alter table clients              enable row level security;
alter table properties           enable row level security;
alter table email_templates      enable row level security;
alter table documents            enable row level security;
alter table follow_ups           enable row level security;
alter table client_history       enable row level security;
alter table property_match_cache enable row level security;
alter table api_rate_limits      enable row level security;
alter table email_send_logs      enable row level security;

create policy "own profile select" on profiles for select using (auth.uid() = id);
create policy "own profile insert" on profiles for insert with check (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "own clients select" on clients for select using (auth.uid() = realtor_id);
create policy "own clients insert" on clients for insert with check (auth.uid() = realtor_id);
create policy "own clients update" on clients for update using (auth.uid() = realtor_id) with check (auth.uid() = realtor_id);
create policy "own clients delete" on clients for delete using (auth.uid() = realtor_id);

create policy "own properties select" on properties for select using (auth.uid() = realtor_id);
create policy "own properties insert" on properties for insert with check (
  auth.uid() = realtor_id and (
    seller_client_id is null or
    exists (select 1 from public.clients c where c.id = seller_client_id and c.realtor_id = auth.uid())
  )
);
create policy "own properties update" on properties for update using (auth.uid() = realtor_id) with check (
  auth.uid() = realtor_id and (
    seller_client_id is null or
    exists (select 1 from public.clients c where c.id = seller_client_id and c.realtor_id = auth.uid())
  )
);
create policy "own properties delete" on properties for delete using (auth.uid() = realtor_id);

create policy "own templates" on email_templates for all using (auth.uid() = realtor_id) with check (auth.uid() = realtor_id);

create policy "own documents select" on documents for select using (auth.uid() = realtor_id);
create policy "own documents insert" on documents for insert with check (
  auth.uid() = realtor_id and
  exists (select 1 from public.clients c where c.id = client_id and c.realtor_id = auth.uid())
);
create policy "own documents update" on documents for update using (auth.uid() = realtor_id) with check (
  auth.uid() = realtor_id and
  exists (select 1 from public.clients c where c.id = client_id and c.realtor_id = auth.uid())
);
create policy "own documents delete" on documents for delete using (auth.uid() = realtor_id);

create policy "own followups select" on follow_ups for select using (auth.uid() = realtor_id);
create policy "own followups insert" on follow_ups for insert with check (
  auth.uid() = realtor_id and
  exists (select 1 from public.clients c where c.id = client_id and c.realtor_id = auth.uid())
);
create policy "own followups update" on follow_ups for update using (auth.uid() = realtor_id) with check (
  auth.uid() = realtor_id and
  exists (select 1 from public.clients c where c.id = client_id and c.realtor_id = auth.uid())
);
create policy "own followups delete" on follow_ups for delete using (auth.uid() = realtor_id);

create policy "own history read" on client_history for select using (auth.uid() = realtor_id);
create policy "own history insert" on client_history for insert with check (
  auth.uid() = realtor_id and
  exists (select 1 from public.clients c where c.id = client_id and c.realtor_id = auth.uid())
);

create policy "own match cache select" on property_match_cache for select using (auth.uid() = realtor_id);
create policy "own match cache insert" on property_match_cache for insert with check (auth.uid() = realtor_id);
create policy "own match cache update" on property_match_cache for update using (auth.uid() = realtor_id) with check (auth.uid() = realtor_id);
create policy "own match cache delete" on property_match_cache for delete using (auth.uid() = realtor_id);

create policy "own email logs select" on email_send_logs for select using (auth.uid() = realtor_id);
create policy "own email logs insert" on email_send_logs for insert with check (auth.uid() = realtor_id);

-- ============================================================
-- INDEXES
-- ============================================================
create index on clients(realtor_id);
create index on clients(status);
create index on clients(client_type);
create index on clients(stage);
create index idx_clients_realtor_type_status on clients(realtor_id, client_type, status);
create index idx_properties_realtor_status on properties(realtor_id, status, created_at desc);
create index on email_templates(realtor_id);
create index on follow_ups(realtor_id);
create index on follow_ups(scheduled_date, completed);
create index idx_follow_ups_client_id on follow_ups(client_id);
create index idx_follow_ups_realtor_scheduled on follow_ups(realtor_id, scheduled_date);
create index idx_follow_ups_pending_unsent on follow_ups(scheduled_date) where completed = false and email_sent = false;
create index on documents(client_id);
create index idx_documents_realtor_created on documents(realtor_id, created_at desc);
create index on client_history(client_id);
create index idx_client_history_realtor_created on client_history(realtor_id, created_at desc);
create index idx_property_match_cache_expires on property_match_cache(expires_at);
create index idx_email_send_logs_realtor_created on email_send_logs(realtor_id, created_at desc);
create index idx_email_send_logs_created on email_send_logs(created_at desc);

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on profiles
  for each row execute procedure public.set_updated_at();

create trigger trg_clients_updated_at
  before update on clients
  for each row execute procedure public.set_updated_at();

create trigger trg_properties_updated_at
  before update on properties
  for each row execute procedure public.set_updated_at();

create trigger trg_email_templates_updated_at
  before update on email_templates
  for each row execute procedure public.set_updated_at();

create trigger trg_documents_updated_at
  before update on documents
  for each row execute procedure public.set_updated_at();

create trigger trg_follow_ups_updated_at
  before update on follow_ups
  for each row execute procedure public.set_updated_at();

create or replace function public.fn_protect_profile_email()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (old.email is distinct from new.email) then
    if current_user in ('authenticated', 'anon') then
      new.email := old.email;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_protect_profile_email
  before update on profiles
  for each row execute procedure public.fn_protect_profile_email();

create or replace function public.fn_audit_client_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT') then
    insert into public.client_history (client_id, realtor_id, event_type, description, metadata)
    values (new.id, new.realtor_id, 'created', 'Cliente "' || new.name || '" creado', jsonb_build_object('source', 'database_trigger'));
  elsif (tg_op = 'UPDATE') then
    if (old.stage is distinct from new.stage) then
      insert into public.client_history (client_id, realtor_id, event_type, description, metadata)
      values (new.id, new.realtor_id, 'stage_change', 'Etapa actualizada de ' || old.stage || ' a ' || new.stage, jsonb_build_object('old_stage', old.stage, 'new_stage', new.stage));
    end if;
    if (old.status is distinct from new.status) then
      insert into public.client_history (client_id, realtor_id, event_type, description, metadata)
      values (new.id, new.realtor_id, 'status_change', 'Estado actualizado de ' || old.status || ' a ' || new.status, jsonb_build_object('old_status', old.status, 'new_status', new.status));
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_audit_clients
  after insert or update on clients
  for each row execute procedure public.fn_audit_client_changes();

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_now timestamptz := now();
begin
  if p_key is null or length(trim(p_key)) = 0 or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit arguments';
  end if;

  insert into public.api_rate_limits (key, count, window_start)
  values (p_key, 1, v_now)
  on conflict (key) do update
  set
    count = case
      when public.api_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now then 1
      else public.api_rate_limits.count + 1
    end,
    window_start = case
      when public.api_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now then v_now
      else public.api_rate_limits.window_start
    end
  returning count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public;
revoke all on function public.check_rate_limit(text, integer, integer) from anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

create or replace function public.get_dashboard_stats(p_today date)
returns json
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_total_clients bigint;
  v_active_buyers bigint;
  v_active_sellers bigint;
  v_overdue_followups bigint;
  v_today_followups bigint;
  v_total_properties bigint;
begin
  if v_uid is null then
    return json_build_object(
      'totalClients', 0,
      'activeBuyers', 0,
      'activeSellers', 0,
      'overdueFollowUps', 0,
      'todayFollowUps', 0,
      'totalProperties', 0
    );
  end if;

  select count(*) into v_total_clients from public.clients where realtor_id = v_uid;
  select count(*) into v_active_buyers from public.clients where realtor_id = v_uid and client_type = 'buyer' and status = 'active';
  select count(*) into v_active_sellers from public.clients where realtor_id = v_uid and client_type = 'seller' and status = 'active';
  select count(*) into v_overdue_followups from public.follow_ups where realtor_id = v_uid and completed = false and scheduled_date < p_today;
  select count(*) into v_today_followups from public.follow_ups where realtor_id = v_uid and completed = false and scheduled_date = p_today;
  select count(*) into v_total_properties from public.properties where realtor_id = v_uid and status in ('available', 'pending');

  return json_build_object(
    'totalClients', v_total_clients,
    'activeBuyers', v_active_buyers,
    'activeSellers', v_active_sellers,
    'overdueFollowUps', v_overdue_followups,
    'todayFollowUps', v_today_followups,
    'totalProperties', v_total_properties
  );
end;
$$;

-- ============================================================
-- STORAGE BUCKET POLICIES
-- ============================================================
create policy "Upload own avatar" on storage.objects
  for insert with check (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Read own avatar" on storage.objects
  for select using (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Update own avatar" on storage.objects
  for update using (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  ) with check (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Delete own avatar" on storage.objects
  for delete using (
    bucket_id = 'avatars' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Upload own documents" on storage.objects
  for insert with check (
    bucket_id = 'documents' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Read own documents" on storage.objects
  for select using (
    bucket_id = 'documents' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Update own documents" on storage.objects
  for update using (
    bucket_id = 'documents' and
    auth.uid()::text = (storage.foldername(name))[1]
  ) with check (
    bucket_id = 'documents' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Delete own documents" on storage.objects
  for delete using (
    bucket_id = 'documents' and
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================
-- AUTH -> PROFILES BOOTSTRAP
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email, phone, photo_url)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    new.email,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.email is distinct from new.email and new.email is not null) then
    update public.profiles
    set email = new.email
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.handle_user_email_updated();
