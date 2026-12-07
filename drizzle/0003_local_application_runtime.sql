-- Restricted application runtime for local and approved development use. The
-- LOGIN role is intentionally created without a password: each environment
-- provisions it separately through its protected operator path. No password
-- belongs in version-controlled SQL.

DO $$
DECLARE
  runtime_role record;
  login_role record;
BEGIN
  SELECT * INTO runtime_role FROM pg_roles WHERE rolname = 'scentora_app_runtime';

  IF NOT FOUND THEN
    CREATE ROLE scentora_app_runtime
      NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  ELSIF runtime_role.rolcanlogin
    OR runtime_role.rolsuper
    OR runtime_role.rolcreatedb
    OR runtime_role.rolcreaterole
    OR runtime_role.rolreplication
    OR runtime_role.rolbypassrls
    OR runtime_role.rolinherit THEN
    RAISE EXCEPTION 'existing scentora_app_runtime does not meet restricted role requirements'
      USING ERRCODE = '55000';
  END IF;

  SELECT * INTO login_role FROM pg_roles WHERE rolname = 'scentora_app_login';

  IF NOT FOUND THEN
    CREATE ROLE scentora_app_login
      LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  ELSIF NOT login_role.rolcanlogin
    OR login_role.rolsuper
    OR login_role.rolcreatedb
    OR login_role.rolcreaterole
    OR login_role.rolreplication
    OR login_role.rolbypassrls
    OR login_role.rolinherit THEN
    RAISE EXCEPTION 'existing scentora_app_login does not meet restricted login requirements'
      USING ERRCODE = '55000';
  END IF;
END;
$$;--> statement-breakpoint

GRANT scentora_app_runtime TO scentora_app_login
  WITH INHERIT FALSE, SET TRUE, ADMIN FALSE;--> statement-breakpoint

-- A LOGIN role is implicitly a member of PUBLIC. Remove the default public
-- schema CREATE grant in this isolated application database so the runtime
-- credential cannot create unreviewed objects outside the app schema.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;--> statement-breakpoint

REVOKE ALL ON SCHEMA app FROM scentora_app_login;--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA app FROM scentora_app_login;--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA app FROM scentora_app_login;--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM scentora_app_login;--> statement-breakpoint

GRANT USAGE ON SCHEMA app TO scentora_app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.brands TO scentora_app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.catalog_categories TO scentora_app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.fragrances TO scentora_app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON app.fragrance_categories TO scentora_app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON app.product_variants TO scentora_app_runtime;--> statement-breakpoint
GRANT SELECT, INSERT ON app.product_prices TO scentora_app_runtime;--> statement-breakpoint
GRANT INSERT ON app.audit_logs TO scentora_app_runtime;--> statement-breakpoint

CREATE FUNCTION app.current_runtime_actor_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT NULLIF(current_setting('app.actor_id', true), '')::uuid;
$$;--> statement-breakpoint

CREATE FUNCTION app.current_runtime_organization_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid;
$$;--> statement-breakpoint

CREATE FUNCTION app.has_active_runtime_membership(candidate_organization_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM app.organization_memberships AS membership
    JOIN app.profiles AS profile ON profile.user_id = membership.user_id
    WHERE membership.organization_id = candidate_organization_id
      AND membership.organization_id = app.current_runtime_organization_id()
      AND membership.user_id = app.current_runtime_actor_id()
      AND membership.status = 'active'
      AND membership.revoked_at IS NULL
      AND (membership.expires_at IS NULL OR membership.expires_at > now())
      AND profile.is_active
  );
$$;--> statement-breakpoint

CREATE FUNCTION app.assert_active_runtime_membership()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
BEGIN
  IF app.current_runtime_actor_id() IS NULL
    OR app.current_runtime_organization_id() IS NULL
    OR NOT app.has_active_runtime_membership(app.current_runtime_organization_id()) THEN
    RAISE EXCEPTION 'an active runtime membership is required'
      USING ERRCODE = '42501';
  END IF;
END;
$$;--> statement-breakpoint

CREATE FUNCTION app.runtime_profile()
RETURNS TABLE(user_id uuid, is_active boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
  SELECT profile.user_id, profile.is_active
  FROM app.profiles AS profile
  WHERE profile.user_id = app.current_runtime_actor_id();
$$;--> statement-breakpoint

CREATE FUNCTION app.runtime_bootstrap_state()
RETURNS TABLE(has_organization boolean, profile_is_active boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
  SELECT
    EXISTS (SELECT 1 FROM app.organizations) AS has_organization,
    (SELECT profile.is_active FROM app.profiles AS profile
      WHERE profile.user_id = app.current_runtime_actor_id()) AS profile_is_active;
$$;--> statement-breakpoint

CREATE FUNCTION app.runtime_memberships()
RETURNS TABLE(
  organization_id uuid,
  user_id uuid,
  status app.membership_status,
  expires_at timestamptz,
  revoked_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
  SELECT
    membership.organization_id,
    membership.user_id,
    membership.status,
    membership.expires_at,
    membership.revoked_at
  FROM app.organization_memberships AS membership
  WHERE membership.user_id = app.current_runtime_actor_id();
$$;--> statement-breakpoint

CREATE FUNCTION app.runtime_role_permission_assignments()
RETURNS TABLE(
  is_active boolean,
  permission_keys text[],
  revoked_at timestamptz,
  expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
  SELECT
    role.is_active,
    COALESCE(
      array_agg(permission.key) FILTER (
        WHERE role_permission.revoked_at IS NULL AND permission.is_active
      ),
      ARRAY[]::text[]
    ) AS permission_keys,
    user_role.revoked_at,
    user_role.expires_at
  FROM app.user_roles AS user_role
  JOIN app.roles AS role
    ON role.id = user_role.role_id
    AND role.organization_id = user_role.organization_id
  LEFT JOIN app.role_permissions AS role_permission
    ON role_permission.role_id = role.id
    AND role_permission.organization_id = role.organization_id
  LEFT JOIN app.permissions AS permission ON permission.id = role_permission.permission_id
  WHERE user_role.organization_id = app.current_runtime_organization_id()
    AND user_role.user_id = app.current_runtime_actor_id()
  GROUP BY role.is_active, user_role.id, user_role.revoked_at, user_role.expires_at;
$$;--> statement-breakpoint

CREATE FUNCTION app.runtime_permission_overrides()
RETURNS TABLE(
  effect app.permission_override_effect,
  permission_key text,
  revoked_at timestamptz,
  expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
  SELECT override.effect, permission.key, override.revoked_at, override.expires_at
  FROM app.user_permission_overrides AS override
  JOIN app.permissions AS permission ON permission.id = override.permission_id
  WHERE override.organization_id = app.current_runtime_organization_id()
    AND override.user_id = app.current_runtime_actor_id()
    AND permission.is_active;
$$;--> statement-breakpoint

-- Bootstrap is intentionally one-time and invoked only after the server has
-- verified both the Supabase Auth subject and a separate server-only bootstrap
-- token. The verified subject must already be a real auth.users row; this
-- function never creates Auth identities or copies credentials/tokens. It
-- grants only the Owner's explicit catalogue keys; no other default role
-- grants are inferred here.
CREATE FUNCTION app.bootstrap_initial_owner(
  owner_display_name text,
  organization_name text,
  organization_slug text,
  request_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = app, pg_catalog
AS $$
DECLARE
  owner_user_id uuid := app.current_runtime_actor_id();
  created_organization_id uuid;
  owner_role_id uuid;
  permission_row record;
BEGIN
  IF owner_user_id IS NULL THEN
    RAISE EXCEPTION 'an authenticated actor is required for initial bootstrap'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM app.organizations) THEN
    RAISE EXCEPTION 'initial Owner bootstrap is allowed only before any organization exists'
      USING ERRCODE = '55000';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = owner_user_id) THEN
    RAISE EXCEPTION 'the authenticated actor does not exist in auth.users'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO app.organizations (name, slug)
  VALUES (organization_name, organization_slug)
  RETURNING id INTO created_organization_id;

  INSERT INTO app.profiles (user_id, display_name)
  VALUES (owner_user_id, owner_display_name);

  INSERT INTO app.organization_memberships (organization_id, user_id, status)
  VALUES (created_organization_id, owner_user_id, 'active');

  INSERT INTO app.roles (organization_id, key, name, is_system)
  VALUES (created_organization_id, 'owner', 'Owner', true)
  RETURNING id INTO owner_role_id;

  INSERT INTO app.permissions (key, domain, description)
  VALUES
    ('products.view', 'catalog', 'View tenant catalogue records'),
    ('products.create', 'catalog', 'Create tenant catalogue records'),
    ('products.update', 'catalog', 'Update tenant catalogue records'),
    ('products.archive', 'catalog', 'Archive tenant catalogue records'),
    ('prices.view', 'catalog', 'View tenant catalogue price history'),
    ('prices.update', 'catalog', 'Add tenant catalogue price history')
  ON CONFLICT (key) DO NOTHING;

  FOR permission_row IN
    SELECT id
    FROM app.permissions
    WHERE key IN (
      'products.view',
      'products.create',
      'products.update',
      'products.archive',
      'prices.view',
      'prices.update'
    )
  LOOP
    INSERT INTO app.role_permissions (organization_id, role_id, permission_id, granted_by)
    VALUES (created_organization_id, owner_role_id, permission_row.id, owner_user_id);
  END LOOP;

  INSERT INTO app.user_roles (organization_id, user_id, role_id, assigned_by)
  VALUES (created_organization_id, owner_user_id, owner_role_id, owner_user_id);

  INSERT INTO app.audit_logs (
    organization_id, actor_user_id, action_key, entity_type, entity_id, outcome, request_id, metadata
  )
  VALUES (
    created_organization_id,
    owner_user_id,
    'access.owner_bootstrapped',
    'organization',
    created_organization_id,
    'allowed',
    request_id,
    '{"module":"access"}'::jsonb
  );

  RETURN created_organization_id;
END;
$$;--> statement-breakpoint

-- PostgreSQL grants EXECUTE on newly-created functions to PUBLIC by default.
-- These security-definer helpers must remain callable only by the restricted
-- runtime role after SET LOCAL ROLE.
REVOKE ALL ON FUNCTION app.current_runtime_actor_id() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.current_runtime_organization_id() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.has_active_runtime_membership(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.assert_active_runtime_membership() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.runtime_profile() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.runtime_bootstrap_state() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.runtime_memberships() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.runtime_role_permission_assignments() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.runtime_permission_overrides() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION app.bootstrap_initial_owner(text, text, text, uuid) FROM PUBLIC;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA app REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION app.current_runtime_actor_id() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_runtime_organization_id() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.has_active_runtime_membership(uuid) TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.assert_active_runtime_membership() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.runtime_profile() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.runtime_bootstrap_state() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.runtime_memberships() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.runtime_role_permission_assignments() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.runtime_permission_overrides() TO scentora_app_runtime;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.bootstrap_initial_owner(text, text, text, uuid) TO scentora_app_runtime;--> statement-breakpoint

CREATE POLICY brands_runtime_access ON app.brands
  FOR ALL TO scentora_app_runtime
  USING (app.has_active_runtime_membership(organization_id))
  WITH CHECK (app.has_active_runtime_membership(organization_id));--> statement-breakpoint
CREATE POLICY catalog_categories_runtime_access ON app.catalog_categories
  FOR ALL TO scentora_app_runtime
  USING (app.has_active_runtime_membership(organization_id))
  WITH CHECK (app.has_active_runtime_membership(organization_id));--> statement-breakpoint
CREATE POLICY fragrances_runtime_access ON app.fragrances
  FOR ALL TO scentora_app_runtime
  USING (app.has_active_runtime_membership(organization_id))
  WITH CHECK (app.has_active_runtime_membership(organization_id));--> statement-breakpoint
CREATE POLICY fragrance_categories_runtime_access ON app.fragrance_categories
  FOR ALL TO scentora_app_runtime
  USING (app.has_active_runtime_membership(organization_id))
  WITH CHECK (app.has_active_runtime_membership(organization_id));--> statement-breakpoint
CREATE POLICY product_variants_runtime_access ON app.product_variants
  FOR ALL TO scentora_app_runtime
  USING (app.has_active_runtime_membership(organization_id))
  WITH CHECK (app.has_active_runtime_membership(organization_id));--> statement-breakpoint
CREATE POLICY product_prices_runtime_access ON app.product_prices
  FOR ALL TO scentora_app_runtime
  USING (app.has_active_runtime_membership(organization_id))
  WITH CHECK (app.has_active_runtime_membership(organization_id));--> statement-breakpoint
CREATE POLICY audit_logs_runtime_insert ON app.audit_logs
  FOR INSERT TO scentora_app_runtime
  WITH CHECK (
    app.has_active_runtime_membership(organization_id)
    AND actor_user_id = app.current_runtime_actor_id()
  );
