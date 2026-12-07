-- Incremental O-013 Data API policy repair for an isolated database where
-- 0001 and 0002 have already been applied. PostgreSQL 17+.
-- It changes only the authenticated SELECT policy on tenant_records.

BEGIN;

DO $$
DECLARE
  o013_schema_oid oid;
  authenticated_role_oid oid;
  tenant_records_oid oid;
BEGIN
  SELECT oid INTO o013_schema_oid FROM pg_namespace WHERE nspname = 'o013_poc';
  IF o013_schema_oid IS NULL THEN
    RAISE EXCEPTION 'o013_poc schema is missing; apply the original 0001 migration before 0003'
      USING ERRCODE = '55000';
  END IF;

  SELECT oid INTO authenticated_role_oid FROM pg_roles WHERE rolname = 'authenticated';
  IF authenticated_role_oid IS NULL THEN
    RAISE EXCEPTION 'authenticated role is missing; 0003 is for a Supabase Data API PoC only'
      USING ERRCODE = '55000';
  END IF;

  SELECT oid INTO tenant_records_oid
  FROM pg_class
  WHERE relnamespace = o013_schema_oid
    AND relname = 'tenant_records'
    AND relkind = 'r';
  IF tenant_records_oid IS NULL THEN
    RAISE EXCEPTION 'o013_poc.tenant_records is missing; apply the original 0001 migration before 0003'
      USING ERRCODE = '55000';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_class
    WHERE oid = tenant_records_oid
      AND relrowsecurity
      AND relforcerowsecurity
  ) THEN
    RAISE EXCEPTION 'tenant_records must retain enabled and forced RLS before applying 0003'
      USING ERRCODE = '55000';
  END IF;

  IF has_table_privilege('authenticated', 'o013_poc.tenant_records', 'INSERT')
    OR has_table_privilege('authenticated', 'o013_poc.tenant_records', 'UPDATE')
    OR has_table_privilege('authenticated', 'o013_poc.tenant_records', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated has unexpected tenant_records write privileges; review grants before applying 0003'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'o013_poc'
      AND tablename = 'tenant_records'
      AND roles @> ARRAY['authenticated']::name[]
      AND policyname <> 'tenant_records_data_api_select'
  ) THEN
    RAISE EXCEPTION 'tenant_records has an unexpected authenticated policy; review it before applying 0003'
      USING ERRCODE = '55000';
  END IF;
END
$$;

-- Authenticated Data API requests receive a verified JWT subject through
-- request.jwt.claims, but do not receive the server-only app.organization_id
-- context. Active membership is therefore evaluated against each candidate row.
GRANT USAGE ON SCHEMA o013_poc TO authenticated;
GRANT SELECT ON o013_poc.tenant_records TO authenticated;

DROP POLICY IF EXISTS tenant_records_data_api_select ON o013_poc.tenant_records;
CREATE POLICY tenant_records_data_api_select
  ON o013_poc.tenant_records
  FOR SELECT TO authenticated
  USING (o013_poc.has_active_membership(organization_id));

COMMIT;
