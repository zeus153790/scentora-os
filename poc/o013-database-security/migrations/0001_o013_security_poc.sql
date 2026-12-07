-- O-013 isolated proof schema. Run only against an empty local database named
-- scentora_o013_poc or an explicitly approved separate remote PoC project.
-- It never references application schemas or the existing scentora-os-dev project.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scentora_o013_app') THEN
    CREATE ROLE scentora_o013_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scentora_o013_runtime') THEN
    CREATE ROLE scentora_o013_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scentora_o013_untrusted') THEN
    CREATE ROLE scentora_o013_untrusted NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;

-- The LOGIN role authenticates with the shared pooler. It receives no direct
-- object grants and must explicitly assume the restricted runtime role inside
-- each transaction. Password provisioning is deliberately external to Git.
ALTER ROLE scentora_o013_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
GRANT scentora_o013_runtime TO scentora_o013_app
  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;

CREATE SCHEMA IF NOT EXISTS o013_poc;
REVOKE ALL ON SCHEMA o013_poc FROM PUBLIC;
REVOKE ALL ON SCHEMA o013_poc FROM scentora_o013_app;
GRANT USAGE ON SCHEMA o013_poc TO scentora_o013_runtime;

CREATE TABLE IF NOT EXISTS o013_poc.organizations (
  id uuid PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS o013_poc.organization_members (
  organization_id uuid NOT NULL REFERENCES o013_poc.organizations(id),
  user_id uuid NOT NULL,
  is_active boolean NOT NULL,
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS o013_poc.tenant_records (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES o013_poc.organizations(id),
  label text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tenant_records_organization_id_idx
  ON o013_poc.tenant_records (organization_id);

CREATE TABLE IF NOT EXISTS o013_poc.audit_entries (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES o013_poc.organizations(id),
  actor_user_id uuid NOT NULL,
  action text NOT NULL,
  target_record_id uuid NOT NULL REFERENCES o013_poc.tenant_records(id),
  metadata jsonb NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_entries_organization_id_idx
  ON o013_poc.audit_entries (organization_id);

REVOKE ALL ON ALL TABLES IN SCHEMA o013_poc FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA o013_poc FROM scentora_o013_app;
GRANT SELECT ON o013_poc.organization_members TO scentora_o013_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON o013_poc.tenant_records TO scentora_o013_runtime;
GRANT SELECT, INSERT ON o013_poc.audit_entries TO scentora_o013_runtime;

-- Seed before FORCE ROW LEVEL SECURITY takes effect. These are synthetic,
-- deterministic fixtures used only by this isolated proof.
INSERT INTO o013_poc.organizations (id, name) VALUES
  ('00000000-0000-4000-8000-0000000000a1', 'Organization A'),
  ('00000000-0000-4000-8000-0000000000b1', 'Organization B')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;

INSERT INTO o013_poc.organization_members (organization_id, user_id, is_active) VALUES
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000a1', true),
  ('00000000-0000-4000-8000-0000000000b1', '10000000-0000-4000-8000-0000000000b1', true),
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-0000000000c1', false)
ON CONFLICT (organization_id, user_id) DO UPDATE SET is_active = EXCLUDED.is_active;

INSERT INTO o013_poc.tenant_records (id, organization_id, label, created_by) VALUES
  ('20000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'A-only record', '10000000-0000-4000-8000-0000000000a1'),
  ('20000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000b1', 'B-only record', '10000000-0000-4000-8000-0000000000b1')
ON CONFLICT (id) DO UPDATE SET label = EXCLUDED.label;

-- These helpers intentionally use transaction-local claims. Supabase Auth/Data
-- API sets equivalent request claims after JWT verification. A native PostgreSQL
-- login can set arbitrary custom GUCs, therefore these helpers are defense in
-- depth for the trusted server path, not a replacement for server-side Auth.
CREATE OR REPLACE FUNCTION o013_poc.current_actor_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, o013_poc
AS $$
DECLARE
  claims jsonb;
  subject text;
BEGIN
  claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  subject := claims ->> 'sub';
  RETURN nullif(subject, '')::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION o013_poc.current_organization_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, o013_poc
AS $$
BEGIN
  RETURN nullif(current_setting('app.organization_id', true), '')::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION o013_poc.has_active_membership(target_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, o013_poc
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM o013_poc.organization_members AS membership
    WHERE membership.organization_id = target_organization_id
      AND membership.user_id = o013_poc.current_actor_id()
      AND membership.is_active
  );
$$;

CREATE OR REPLACE FUNCTION o013_poc.assert_active_membership()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, o013_poc
AS $$
DECLARE
  actor_id uuid := o013_poc.current_actor_id();
  organization_id uuid := o013_poc.current_organization_id();
BEGIN
  IF actor_id IS NULL OR organization_id IS NULL OR NOT o013_poc.has_active_membership(organization_id) THEN
    RAISE EXCEPTION 'active membership is required' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION o013_poc.current_actor_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION o013_poc.current_organization_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION o013_poc.has_active_membership(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION o013_poc.assert_active_membership() FROM PUBLIC;
REVOKE ALL ON FUNCTION o013_poc.current_actor_id() FROM scentora_o013_app;
REVOKE ALL ON FUNCTION o013_poc.current_organization_id() FROM scentora_o013_app;
REVOKE ALL ON FUNCTION o013_poc.has_active_membership(uuid) FROM scentora_o013_app;
REVOKE ALL ON FUNCTION o013_poc.assert_active_membership() FROM scentora_o013_app;
GRANT EXECUTE ON FUNCTION o013_poc.current_actor_id() TO scentora_o013_runtime;
GRANT EXECUTE ON FUNCTION o013_poc.current_organization_id() TO scentora_o013_runtime;
GRANT EXECUTE ON FUNCTION o013_poc.has_active_membership(uuid) TO scentora_o013_runtime;
GRANT EXECUTE ON FUNCTION o013_poc.assert_active_membership() TO scentora_o013_runtime;

ALTER TABLE o013_poc.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE o013_poc.organization_members FORCE ROW LEVEL SECURITY;
ALTER TABLE o013_poc.tenant_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE o013_poc.tenant_records FORCE ROW LEVEL SECURITY;
ALTER TABLE o013_poc.audit_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE o013_poc.audit_entries FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS organization_members_self_select ON o013_poc.organization_members;
CREATE POLICY organization_members_self_select
  ON o013_poc.organization_members
  FOR SELECT TO scentora_o013_runtime
  USING (user_id = o013_poc.current_actor_id());

DROP POLICY IF EXISTS tenant_records_runtime_isolation ON o013_poc.tenant_records;
CREATE POLICY tenant_records_runtime_isolation
  ON o013_poc.tenant_records
  FOR ALL TO scentora_o013_runtime
  USING (
    organization_id = o013_poc.current_organization_id()
    AND o013_poc.has_active_membership(organization_id)
  )
  WITH CHECK (
    organization_id = o013_poc.current_organization_id()
    AND created_by = o013_poc.current_actor_id()
    AND o013_poc.has_active_membership(organization_id)
  );

DROP POLICY IF EXISTS audit_entries_runtime_isolation ON o013_poc.audit_entries;
CREATE POLICY audit_entries_runtime_isolation
  ON o013_poc.audit_entries
  FOR ALL TO scentora_o013_runtime
  USING (
    organization_id = o013_poc.current_organization_id()
    AND o013_poc.has_active_membership(organization_id)
  )
  WITH CHECK (
    organization_id = o013_poc.current_organization_id()
    AND actor_user_id = o013_poc.current_actor_id()
    AND o013_poc.has_active_membership(organization_id)
  );

-- A separately approved Supabase PoC can expose this schema to the Data API
-- and issue synthetic Auth-user tokens. PostgreSQL's `authenticated` role is
-- Supabase-provided, so local PostgreSQL deliberately skips this optional path.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT USAGE ON SCHEMA o013_poc TO authenticated;
    GRANT SELECT ON o013_poc.organization_members, o013_poc.tenant_records TO authenticated;
    GRANT EXECUTE ON FUNCTION o013_poc.current_actor_id() TO authenticated;
    GRANT EXECUTE ON FUNCTION o013_poc.current_organization_id() TO authenticated;
    GRANT EXECUTE ON FUNCTION o013_poc.has_active_membership(uuid) TO authenticated;

    EXECUTE 'DROP POLICY IF EXISTS organization_members_data_api_select ON o013_poc.organization_members';
    EXECUTE $policy$
      CREATE POLICY organization_members_data_api_select
        ON o013_poc.organization_members
        FOR SELECT TO authenticated
        USING (user_id = o013_poc.current_actor_id())
    $policy$;

    EXECUTE 'DROP POLICY IF EXISTS tenant_records_data_api_select ON o013_poc.tenant_records';
    EXECUTE $policy$
      CREATE POLICY tenant_records_data_api_select
        ON o013_poc.tenant_records
        FOR SELECT TO authenticated
        USING (o013_poc.has_active_membership(organization_id))
    $policy$;
  END IF;
END
$$;

COMMIT;
