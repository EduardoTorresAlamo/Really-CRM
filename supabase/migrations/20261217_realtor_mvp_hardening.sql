-- Really CRM — Multi-Realtor Hardening, Properties Inventory, AI Match Cache & Email Safety Migration
-- Idempotent migration safe to run on existing Supabase DBs or fresh installs.

-- ============================================================
-- 1. HARDEN EXISTING FUNCTIONS (SET search_path = '')
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_audit_client_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.client_history (client_id, realtor_id, event_type, description, metadata)
    VALUES (
      NEW.id,
      NEW.realtor_id,
      'created',
      'Cliente "' || NEW.name || '" creado',
      jsonb_build_object('source', 'database_trigger')
    );
  ELSIF (TG_OP = 'UPDATE') THEN
    IF (OLD.stage IS DISTINCT FROM NEW.stage) THEN
      INSERT INTO public.client_history (client_id, realtor_id, event_type, description, metadata)
      VALUES (
        NEW.id,
        NEW.realtor_id,
        'stage_change',
        'Etapa actualizada de ' || OLD.stage || ' a ' || NEW.stage,
        jsonb_build_object('old_stage', OLD.stage, 'new_stage', NEW.stage)
      );
    END IF;
    IF (OLD.status IS DISTINCT FROM NEW.status) THEN
      INSERT INTO public.client_history (client_id, realtor_id, event_type, description, metadata)
      VALUES (
        NEW.id,
        NEW.realtor_id,
        'status_change',
        'Estado actualizado de ' || OLD.status || ' a ' || NEW.status,
        jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================
-- 2. PROFILES HARDENING & PREFERENCES
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS daily_reminder_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;

-- Drop old overly broad FOR ALL policy (which allowed self-DELETE)
DROP POLICY IF EXISTS "own profile" ON public.profiles;
DROP POLICY IF EXISTS "own profile select" ON public.profiles;
DROP POLICY IF EXISTS "own profile insert" ON public.profiles;
DROP POLICY IF EXISTS "own profile update" ON public.profiles;

CREATE POLICY "own profile select"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "own profile insert"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "own profile update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Prevent authenticated browser clients from overwriting profiles.email directly
CREATE OR REPLACE FUNCTION public.fn_protect_profile_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (OLD.email IS DISTINCT FROM NEW.email) THEN
    IF current_user IN ('authenticated', 'anon') THEN
      NEW.email := OLD.email;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_email ON public.profiles;
CREATE TRIGGER trg_protect_profile_email
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.fn_protect_profile_email();

-- Keep profiles.email synced if auth.users.email is legitimately updated
CREATE OR REPLACE FUNCTION public.handle_user_email_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (OLD.email IS DISTINCT FROM NEW.email AND NEW.email IS NOT NULL) THEN
    UPDATE public.profiles
    SET email = NEW.email
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_email_updated ON auth.users;
CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_user_email_updated();

-- ============================================================
-- 3. CLIENTS & CROSS-TENANT COMPOSITE FOREIGN KEYS
-- ============================================================
ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS email_opt_out boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_clients_id_realtor'
  ) THEN
    ALTER TABLE public.clients
      ADD CONSTRAINT uq_clients_id_realtor UNIQUE (id, realtor_id);
  END IF;
END $$;

DROP POLICY IF EXISTS "own clients" ON public.clients;
DROP POLICY IF EXISTS "own clients select" ON public.clients;
DROP POLICY IF EXISTS "own clients insert" ON public.clients;
DROP POLICY IF EXISTS "own clients update" ON public.clients;
DROP POLICY IF EXISTS "own clients delete" ON public.clients;

CREATE POLICY "own clients select"
  ON public.clients FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own clients insert"
  ON public.clients FOR INSERT
  WITH CHECK (auth.uid() = realtor_id);

CREATE POLICY "own clients update"
  ON public.clients FOR UPDATE
  USING (auth.uid() = realtor_id)
  WITH CHECK (auth.uid() = realtor_id);

CREATE POLICY "own clients delete"
  ON public.clients FOR DELETE
  USING (auth.uid() = realtor_id);

CREATE INDEX IF NOT EXISTS idx_clients_realtor_type_status
  ON public.clients(realtor_id, client_type, status);

-- Upgrade child FKs to composite (client_id, realtor_id) -> clients(id, realtor_id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_documents_client_realtor'
  ) THEN
    ALTER TABLE public.documents DROP CONSTRAINT IF EXISTS documents_client_id_fkey;
    ALTER TABLE public.documents
      ADD CONSTRAINT fk_documents_client_realtor
      FOREIGN KEY (client_id, realtor_id)
      REFERENCES public.clients(id, realtor_id)
      ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_follow_ups_client_realtor'
  ) THEN
    ALTER TABLE public.follow_ups DROP CONSTRAINT IF EXISTS follow_ups_client_id_fkey;
    ALTER TABLE public.follow_ups
      ADD CONSTRAINT fk_follow_ups_client_realtor
      FOREIGN KEY (client_id, realtor_id)
      REFERENCES public.clients(id, realtor_id)
      ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_client_history_client_realtor'
  ) THEN
    ALTER TABLE public.client_history DROP CONSTRAINT IF EXISTS client_history_client_id_fkey;
    ALTER TABLE public.client_history
      ADD CONSTRAINT fk_client_history_client_realtor
      FOREIGN KEY (client_id, realtor_id)
      REFERENCES public.clients(id, realtor_id)
      ON DELETE CASCADE;
  END IF;
END $$;

-- Enforce parent client ownership directly in RLS WITH CHECK on all child tables
DROP POLICY IF EXISTS "own documents" ON public.documents;
DROP POLICY IF EXISTS "own documents select" ON public.documents;
DROP POLICY IF EXISTS "own documents insert" ON public.documents;
DROP POLICY IF EXISTS "own documents update" ON public.documents;
DROP POLICY IF EXISTS "own documents delete" ON public.documents;

CREATE POLICY "own documents select"
  ON public.documents FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own documents insert"
  ON public.documents FOR INSERT
  WITH CHECK (
    auth.uid() = realtor_id AND
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id AND c.realtor_id = auth.uid()
    )
  );

CREATE POLICY "own documents update"
  ON public.documents FOR UPDATE
  USING (auth.uid() = realtor_id)
  WITH CHECK (
    auth.uid() = realtor_id AND
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id AND c.realtor_id = auth.uid()
    )
  );

CREATE POLICY "own documents delete"
  ON public.documents FOR DELETE
  USING (auth.uid() = realtor_id);

DROP POLICY IF EXISTS "own followups" ON public.follow_ups;
DROP POLICY IF EXISTS "own followups select" ON public.follow_ups;
DROP POLICY IF EXISTS "own followups insert" ON public.follow_ups;
DROP POLICY IF EXISTS "own followups update" ON public.follow_ups;
DROP POLICY IF EXISTS "own followups delete" ON public.follow_ups;

CREATE POLICY "own followups select"
  ON public.follow_ups FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own followups insert"
  ON public.follow_ups FOR INSERT
  WITH CHECK (
    auth.uid() = realtor_id AND
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id AND c.realtor_id = auth.uid()
    )
  );

CREATE POLICY "own followups update"
  ON public.follow_ups FOR UPDATE
  USING (auth.uid() = realtor_id)
  WITH CHECK (
    auth.uid() = realtor_id AND
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id AND c.realtor_id = auth.uid()
    )
  );

CREATE POLICY "own followups delete"
  ON public.follow_ups FOR DELETE
  USING (auth.uid() = realtor_id);

DROP POLICY IF EXISTS "own history read" ON public.client_history;
DROP POLICY IF EXISTS "own history insert" ON public.client_history;

CREATE POLICY "own history read"
  ON public.client_history FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own history insert"
  ON public.client_history FOR INSERT
  WITH CHECK (
    auth.uid() = realtor_id AND
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id AND c.realtor_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_follow_ups_pending_unsent
  ON public.follow_ups(scheduled_date)
  WHERE completed = false AND email_sent = false;

-- ============================================================
-- 4. PROPERTIES INVENTORY (PER REALTOR)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.properties (
  id               uuid primary key default gen_random_uuid(),
  realtor_id       uuid not null references public.profiles(id) on delete cascade,
  seller_client_id uuid,
  title            text not null,
  address          text,
  municipality     text,
  listing_url      text,
  property_type    public.property_type not null default 'house',
  sale_type        public.sale_type,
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
    references public.clients(id, realtor_id)
    on delete set null (seller_client_id)
);

-- Ensure existing databases replace any older composite FK missing the column list
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_properties_seller_client'
  ) THEN
    ALTER TABLE public.properties DROP CONSTRAINT fk_properties_seller_client;
  END IF;

  ALTER TABLE public.properties
    ADD CONSTRAINT fk_properties_seller_client
    FOREIGN KEY (seller_client_id, realtor_id)
    REFERENCES public.clients(id, realtor_id)
    ON DELETE SET NULL (seller_client_id);
END $$;

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own properties select" ON public.properties;
DROP POLICY IF EXISTS "own properties insert" ON public.properties;
DROP POLICY IF EXISTS "own properties update" ON public.properties;
DROP POLICY IF EXISTS "own properties delete" ON public.properties;

CREATE POLICY "own properties select"
  ON public.properties FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own properties insert"
  ON public.properties FOR INSERT
  WITH CHECK (
    auth.uid() = realtor_id AND
    (
      seller_client_id IS NULL OR
      EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.id = seller_client_id AND c.realtor_id = auth.uid()
      )
    )
  );

CREATE POLICY "own properties update"
  ON public.properties FOR UPDATE
  USING (auth.uid() = realtor_id)
  WITH CHECK (
    auth.uid() = realtor_id AND
    (
      seller_client_id IS NULL OR
      EXISTS (
        SELECT 1 FROM public.clients c
        WHERE c.id = seller_client_id AND c.realtor_id = auth.uid()
      )
    )
  );

CREATE POLICY "own properties delete"
  ON public.properties FOR DELETE
  USING (auth.uid() = realtor_id);

CREATE INDEX IF NOT EXISTS idx_properties_realtor_status
  ON public.properties(realtor_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_properties_updated_at ON public.properties;
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- 5. PROPERTY MATCH CACHE (TENANT-SCOPED)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.property_match_cache (
  id              uuid primary key default gen_random_uuid(),
  realtor_id      uuid not null references public.profiles(id) on delete cascade,
  property_hash   text not null,
  buyer_pool_hash text not null,
  parsed_property jsonb not null,
  matches         jsonb not null,
  match_source    text not null default 'local',
  created_at      timestamptz not null default now(),
  expires_at      timestamptz not null,
  constraint uq_match_cache_key unique (realtor_id, property_hash, buyer_pool_hash)
);

ALTER TABLE public.property_match_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own match cache select" ON public.property_match_cache;
DROP POLICY IF EXISTS "own match cache insert" ON public.property_match_cache;
DROP POLICY IF EXISTS "own match cache update" ON public.property_match_cache;
DROP POLICY IF EXISTS "own match cache delete" ON public.property_match_cache;

CREATE POLICY "own match cache select"
  ON public.property_match_cache FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own match cache insert"
  ON public.property_match_cache FOR INSERT
  WITH CHECK (auth.uid() = realtor_id);

CREATE POLICY "own match cache update"
  ON public.property_match_cache FOR UPDATE
  USING (auth.uid() = realtor_id)
  WITH CHECK (auth.uid() = realtor_id);

CREATE POLICY "own match cache delete"
  ON public.property_match_cache FOR DELETE
  USING (auth.uid() = realtor_id);

CREATE INDEX IF NOT EXISTS idx_property_match_cache_expires
  ON public.property_match_cache(expires_at);

-- ============================================================
-- 6. POSTGRES RATE LIMITER & EMAIL AUDIT LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  key          text primary key,
  count        integer not null,
  window_start timestamptz not null default now()
);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
  v_now timestamptz := now();
BEGIN
  IF p_key IS NULL OR length(trim(p_key)) = 0 OR p_limit < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid rate limit arguments';
  END IF;

  INSERT INTO public.api_rate_limits (key, count, window_start)
  VALUES (p_key, 1, v_now)
  ON CONFLICT (key) DO UPDATE
  SET
    count = CASE
      WHEN public.api_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now THEN 1
      ELSE public.api_rate_limits.count + 1
    END,
    window_start = CASE
      WHEN public.api_rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now THEN v_now
      ELSE public.api_rate_limits.window_start
    END
  RETURNING count INTO v_count;

  RETURN v_count <= p_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;

CREATE TABLE IF NOT EXISTS public.email_send_logs (
  id              uuid primary key default gen_random_uuid(),
  realtor_id      uuid not null references public.profiles(id) on delete cascade,
  client_id       uuid,
  email_type      text not null,
  recipient_email text not null,
  subject         text not null,
  status          text not null,
  created_at      timestamptz not null default now()
);

ALTER TABLE public.email_send_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own email logs select" ON public.email_send_logs;
DROP POLICY IF EXISTS "own email logs insert" ON public.email_send_logs;

CREATE POLICY "own email logs select"
  ON public.email_send_logs FOR SELECT
  USING (auth.uid() = realtor_id);

CREATE POLICY "own email logs insert"
  ON public.email_send_logs FOR INSERT
  WITH CHECK (auth.uid() = realtor_id);

CREATE INDEX IF NOT EXISTS idx_email_send_logs_realtor_created
  ON public.email_send_logs(realtor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_send_logs_created
  ON public.email_send_logs(created_at DESC);

-- ============================================================
-- 7. HARDENED DASHBOARD STATS RPC (USES auth.uid())
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_dashboard_stats(p_today date)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_total_clients bigint;
  v_active_buyers bigint;
  v_active_sellers bigint;
  v_overdue_followups bigint;
  v_today_followups bigint;
  v_total_properties bigint;
BEGIN
  IF v_uid IS NULL THEN
    RETURN json_build_object(
      'totalClients', 0,
      'activeBuyers', 0,
      'activeSellers', 0,
      'overdueFollowUps', 0,
      'todayFollowUps', 0,
      'totalProperties', 0
    );
  END IF;

  SELECT count(*) INTO v_total_clients
  FROM public.clients WHERE realtor_id = v_uid;

  SELECT count(*) INTO v_active_buyers
  FROM public.clients WHERE realtor_id = v_uid AND client_type = 'buyer' AND status = 'active';

  SELECT count(*) INTO v_active_sellers
  FROM public.clients WHERE realtor_id = v_uid AND client_type = 'seller' AND status = 'active';

  SELECT count(*) INTO v_overdue_followups
  FROM public.follow_ups WHERE realtor_id = v_uid AND completed = false AND scheduled_date < p_today;

  SELECT count(*) INTO v_today_followups
  FROM public.follow_ups WHERE realtor_id = v_uid AND completed = false AND scheduled_date = p_today;

  SELECT count(*) INTO v_total_properties
  FROM public.properties WHERE realtor_id = v_uid AND status IN ('available', 'pending');

  RETURN json_build_object(
    'totalClients', v_total_clients,
    'activeBuyers', v_active_buyers,
    'activeSellers', v_active_sellers,
    'overdueFollowUps', v_overdue_followups,
    'todayFollowUps', v_today_followups,
    'totalProperties', v_total_properties
  );
END;
$$;

-- Compatibility wrapper if called with legacy 2-arg signature; ignores p_realtor_id and uses auth.uid().
CREATE OR REPLACE FUNCTION public.get_dashboard_stats(p_realtor_id uuid, p_today date)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  RETURN public.get_dashboard_stats(p_today);
END;
$$;

-- ============================================================
-- 8. STORAGE BUCKET POLICIES & LIMITS
-- ============================================================
DO $$
BEGIN
  UPDATE storage.buckets
  SET
    file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
  WHERE id = 'avatars';

  UPDATE storage.buckets
  SET
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  WHERE id = 'documents';
EXCEPTION WHEN undefined_table OR insufficient_privilege THEN
  NULL;
END $$;

DROP POLICY IF EXISTS "Upload own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Public avatar read" ON storage.objects;
DROP POLICY IF EXISTS "Read own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Update own avatar" ON storage.objects;
DROP POLICY IF EXISTS "Delete own avatar" ON storage.objects;

DROP POLICY IF EXISTS "Upload own documents" ON storage.objects;
DROP POLICY IF EXISTS "Read own documents" ON storage.objects;
DROP POLICY IF EXISTS "Update own documents" ON storage.objects;
DROP POLICY IF EXISTS "Delete own documents" ON storage.objects;

CREATE POLICY "Upload own avatar" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- Scope SELECT to owner folder so anon cannot enumerate realtor UUID folders via storage.list()
CREATE POLICY "Read own avatar" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'avatars' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Update own avatar" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars' AND
    auth.uid()::text = (storage.foldername(name))[1]
  ) WITH CHECK (
    bucket_id = 'avatars' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Delete own avatar" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Upload own documents" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Read own documents" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'documents' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Update own documents" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'documents' AND
    auth.uid()::text = (storage.foldername(name))[1]
  ) WITH CHECK (
    bucket_id = 'documents' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Delete own documents" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'documents' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );
