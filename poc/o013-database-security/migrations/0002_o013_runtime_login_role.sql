-- Incremental O-013 role migration for a database where
-- 0001_o013_security_poc.sql has already been applied. PostgreSQL 17+.
-- It creates no application objects or data and never sets a password.

BEGIN;

DO $$
DECLARE
  runtime_role record;
  app_role record;
  app_role_exists boolean;
  o013_schema_oid oid;
BEGIN
  SELECT oid INTO o013_schema_oid FROM pg_namespace WHERE nspname = 'o013_poc';

  IF o013_schema_oid IS NULL THEN
    RAISE EXCEPTION 'o013_poc schema is missing; apply the original 0001 migration before 0002'
      USING ERRCODE = '55000';
  END IF;

  SELECT oid, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolreplication, rolbypassrls
    INTO runtime_role
    FROM pg_roles
    WHERE rolname = 'scentora_o013_runtime';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'scentora_o013_runtime is missing; apply the original 0001 migration before 0002'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_auth_members WHERE member = runtime_role.oid) THEN
    RAISE EXCEPTION 'scentora_o013_runtime has unexpected role memberships; review it before applying 0002'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_auth_members AS membership
    JOIN pg_roles AS member_role ON member_role.oid = membership.member
    WHERE membership.roleid = runtime_role.oid
      AND member_role.rolname NOT IN ('postgres', 'scentora_o013_app')
  ) THEN
    RAISE EXCEPTION 'scentora_o013_runtime has an unexpected member role; review it before applying 0002'
      USING ERRCODE = '55000';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE oid = o013_schema_oid AND nspowner = runtime_role.oid)
    OR EXISTS (
      SELECT 1
      FROM pg_shdepend AS dependency
      CROSS JOIN LATERAL pg_identify_object(dependency.classid, dependency.objid, dependency.objsubid) AS owned_object
      WHERE dependency.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
        AND dependency.refclassid = 'pg_authid'::regclass
        AND dependency.refobjid = runtime_role.oid
        AND dependency.deptype = 'o'
        AND owned_object.schema = 'o013_poc'
    ) THEN
    RAISE EXCEPTION 'scentora_o013_runtime owns objects in o013_poc; review ownership before applying 0002'
      USING ERRCODE = '55000';
  END IF;

  IF runtime_role.rolcanlogin
    OR runtime_role.rolsuper
    OR runtime_role.rolcreatedb
    OR runtime_role.rolcreaterole
    OR runtime_role.rolinherit
    OR runtime_role.rolreplication
    OR runtime_role.rolbypassrls THEN
    RAISE EXCEPTION 'scentora_o013_runtime does not have the expected restricted NOLOGIN role attributes'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scentora_o013_app')
    INTO app_role_exists;

  IF app_role_exists THEN
    SELECT oid, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolinherit, rolreplication, rolbypassrls
      INTO app_role
      FROM pg_roles
      WHERE rolname = 'scentora_o013_app';

    IF NOT app_role.rolcanlogin
      OR app_role.rolsuper
      OR app_role.rolcreatedb
      OR app_role.rolcreaterole
      OR app_role.rolinherit
      OR app_role.rolreplication
      OR app_role.rolbypassrls THEN
      RAISE EXCEPTION 'existing scentora_o013_app does not have the expected restricted LOGIN/NOINHERIT role attributes'
        USING ERRCODE = '55000';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_auth_members AS membership
      WHERE membership.roleid = app_role.oid
    ) THEN
      RAISE EXCEPTION 'scentora_o013_app has member roles; review them before applying 0002'
        USING ERRCODE = '55000';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_auth_members AS membership
      WHERE membership.member = app_role.oid
        AND membership.roleid <> runtime_role.oid
    ) THEN
      RAISE EXCEPTION 'scentora_o013_app has unexpected role memberships; review it before applying 0002'
        USING ERRCODE = '55000';
    END IF;

    IF EXISTS (SELECT 1 FROM pg_namespace WHERE oid = o013_schema_oid AND nspowner = app_role.oid)
      OR EXISTS (
      SELECT 1
      FROM pg_shdepend AS dependency
      CROSS JOIN LATERAL pg_identify_object(dependency.classid, dependency.objid, dependency.objsubid) AS owned_object
      WHERE dependency.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
        AND dependency.refclassid = 'pg_authid'::regclass
        AND dependency.refobjid = app_role.oid
        AND dependency.deptype = 'o'
        AND owned_object.schema = 'o013_poc'
      ) THEN
      RAISE EXCEPTION 'scentora_o013_app owns objects in o013_poc; review ownership before applying 0002'
        USING ERRCODE = '55000';
    END IF;

    -- Table-level REVOKEs do not safely prove removal of explicit column grants.
    IF EXISTS (
      SELECT 1
      FROM pg_attribute AS attribute
      JOIN pg_class AS relation ON relation.oid = attribute.attrelid
      CROSS JOIN LATERAL aclexplode(attribute.attacl) AS privilege
      WHERE relation.relnamespace = o013_schema_oid
        AND attribute.attnum > 0
        AND NOT attribute.attisdropped
        AND privilege.grantee = app_role.oid
    ) THEN
      RAISE EXCEPTION 'scentora_o013_app has direct column privileges in o013_poc; review them before applying 0002'
        USING ERRCODE = '55000';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_type AS type
      CROSS JOIN LATERAL aclexplode(type.typacl) AS privilege
      WHERE type.typnamespace = o013_schema_oid
        AND privilege.grantee = app_role.oid
    ) THEN
      RAISE EXCEPTION 'scentora_o013_app has direct type privileges in o013_poc; review them before applying 0002'
        USING ERRCODE = '55000';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM pg_default_acl
      LEFT JOIN LATERAL aclexplode(defaclacl) AS privilege ON TRUE
      WHERE (defaclrole = app_role.oid OR privilege.grantee = app_role.oid)
        AND defaclnamespace IN (0, o013_schema_oid)
    ) THEN
      RAISE EXCEPTION 'scentora_o013_app has o013_poc default privileges; review them before applying 0002'
        USING ERRCODE = '55000';
    END IF;
  ELSE
    CREATE ROLE scentora_o013_app LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$$;

-- Password provisioning is external and deliberately not represented in this
-- migration. Existing app roles must already have the required attributes.
GRANT scentora_o013_runtime TO scentora_o013_app
  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;

-- The app login acquires permissions only after SET LOCAL ROLE. These REVOKEs
-- are safe if it is new and remove accidental direct grants if it already exists.
REVOKE ALL ON SCHEMA o013_poc FROM scentora_o013_app;
REVOKE ALL ON ALL TABLES IN SCHEMA o013_poc FROM scentora_o013_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA o013_poc FROM scentora_o013_app;
REVOKE ALL ON ALL ROUTINES IN SCHEMA o013_poc FROM scentora_o013_app;

COMMIT;
