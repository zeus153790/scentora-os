-- Phase 2 access-control hardening for the generated foundation schema.
-- This migration targets Supabase PostgreSQL. It intentionally creates no
-- runtime database login: O-013 must verify the restricted runtime role,
-- pooler behavior, and user-aware context before direct Drizzle access exists.

ALTER TABLE "app"."profiles"
  ADD CONSTRAINT "profiles_user_id_auth_users_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
--> statement-breakpoint

ALTER TABLE "app"."organizations"
  ADD CONSTRAINT "organizations_name_not_blank_check"
  CHECK (length(btrim("name")) > 0),
  ADD CONSTRAINT "organizations_slug_format_check"
  CHECK ("slug" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');
--> statement-breakpoint

ALTER TABLE "app"."organization_memberships"
  ADD CONSTRAINT "organization_memberships_revocation_status_check"
  CHECK (
    ("status" = 'revoked' AND "revoked_at" IS NOT NULL)
    OR ("status" <> 'revoked' AND "revoked_at" IS NULL)
  );
--> statement-breakpoint

ALTER TABLE "app"."user_permission_overrides"
  ADD CONSTRAINT "user_permission_overrides_reason_not_blank_check"
  CHECK (length(btrim("reason")) > 0);
--> statement-breakpoint

ALTER TABLE "app"."idempotency_keys"
  ADD CONSTRAINT "idempotency_keys_key_not_blank_check"
  CHECK (length(btrim("key")) > 0),
  ADD CONSTRAINT "idempotency_keys_completion_state_check"
  CHECK (
    ("status" = 'completed' AND "completed_at" IS NOT NULL)
    OR ("status" <> 'completed' AND "completed_at" IS NULL)
  );
--> statement-breakpoint

CREATE FUNCTION "app"."set_updated_at"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER "organizations_set_updated_at" BEFORE UPDATE ON "app"."organizations" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "profiles_set_updated_at" BEFORE UPDATE ON "app"."profiles" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "organization_memberships_set_updated_at" BEFORE UPDATE ON "app"."organization_memberships" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "roles_set_updated_at" BEFORE UPDATE ON "app"."roles" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "permissions_set_updated_at" BEFORE UPDATE ON "app"."permissions" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "user_roles_set_updated_at" BEFORE UPDATE ON "app"."user_roles" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "user_permission_overrides_set_updated_at" BEFORE UPDATE ON "app"."user_permission_overrides" FOR EACH ROW EXECUTE FUNCTION "app"."set_updated_at"();
--> statement-breakpoint

CREATE FUNCTION "app"."prevent_last_owner_assignment_removal"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = app, pg_catalog
AS $$
DECLARE
  old_assignment_is_active boolean;
  removal_requested boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(OLD.organization_id::text, 0));

  IF TG_OP = 'UPDATE' AND (
    NEW.organization_id <> OLD.organization_id
    OR NEW.user_id <> OLD.user_id
    OR NEW.role_id <> OLD.role_id
  ) THEN
    RAISE EXCEPTION 'user role identity is immutable; revoke and create a new assignment instead'
      USING ERRCODE = '55000';
  END IF;

  SELECT roles.key = 'owner' AND roles.is_active
  INTO old_assignment_is_active
  FROM app.roles AS roles
  JOIN app.organization_memberships AS membership
    ON membership.organization_id = OLD.organization_id
    AND membership.user_id = OLD.user_id
  JOIN app.profiles AS profile
    ON profile.user_id = membership.user_id
  WHERE roles.id = OLD.role_id
    AND roles.organization_id = OLD.organization_id
    AND OLD.revoked_at IS NULL
    AND (OLD.expires_at IS NULL OR OLD.expires_at > now())
    AND membership.status = 'active'
    AND membership.revoked_at IS NULL
    AND (membership.expires_at IS NULL OR membership.expires_at > now())
    AND profile.is_active;

  IF NOT COALESCE(old_assignment_is_active, false) THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    removal_requested := true;
  ELSE
    removal_requested := NEW.revoked_at IS NOT NULL OR NEW.expires_at IS NOT NULL;
  END IF;

  IF removal_requested AND NOT EXISTS (
    SELECT 1
    FROM app.user_roles AS candidate_assignment
    JOIN app.roles AS candidate_role
      ON candidate_role.id = candidate_assignment.role_id
      AND candidate_role.organization_id = candidate_assignment.organization_id
    JOIN app.organization_memberships AS candidate_membership
      ON candidate_membership.organization_id = candidate_assignment.organization_id
      AND candidate_membership.user_id = candidate_assignment.user_id
    JOIN app.profiles AS candidate_profile
      ON candidate_profile.user_id = candidate_membership.user_id
    WHERE candidate_assignment.organization_id = OLD.organization_id
      AND candidate_assignment.id <> OLD.id
      AND candidate_assignment.revoked_at IS NULL
      AND (candidate_assignment.expires_at IS NULL OR candidate_assignment.expires_at > now())
      AND candidate_role.key = 'owner'
      AND candidate_role.is_active
      AND candidate_membership.status = 'active'
      AND candidate_membership.revoked_at IS NULL
      AND (candidate_membership.expires_at IS NULL OR candidate_membership.expires_at > now())
      AND candidate_profile.is_active
  ) THEN
    RAISE EXCEPTION 'cannot remove or expire the last active Owner assignment'
      USING ERRCODE = '55000';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "user_roles_prevent_last_owner_assignment_removal"
BEFORE UPDATE OR DELETE ON "app"."user_roles"
FOR EACH ROW EXECUTE FUNCTION "app"."prevent_last_owner_assignment_removal"();
--> statement-breakpoint

CREATE FUNCTION "app"."prevent_last_owner_role_deactivation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = app, pg_catalog
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(OLD.organization_id::text, 0));

  IF OLD.key <> 'owner'
    OR NOT OLD.is_active
    OR (NEW.key = 'owner' AND NEW.is_active) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM app.user_roles AS owner_assignment
    JOIN app.organization_memberships AS owner_membership
      ON owner_membership.organization_id = owner_assignment.organization_id
      AND owner_membership.user_id = owner_assignment.user_id
    JOIN app.profiles AS owner_profile
      ON owner_profile.user_id = owner_membership.user_id
    WHERE owner_assignment.organization_id = OLD.organization_id
      AND owner_assignment.role_id = OLD.id
      AND owner_assignment.revoked_at IS NULL
      AND (owner_assignment.expires_at IS NULL OR owner_assignment.expires_at > now())
      AND owner_membership.status = 'active'
      AND owner_membership.revoked_at IS NULL
      AND (owner_membership.expires_at IS NULL OR owner_membership.expires_at > now())
      AND owner_profile.is_active
  ) THEN
    RAISE EXCEPTION 'cannot deactivate or rename an active Owner role with active assignments'
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "roles_prevent_last_owner_role_deactivation"
BEFORE UPDATE OF "key", "is_active" ON "app"."roles"
FOR EACH ROW EXECUTE FUNCTION "app"."prevent_last_owner_role_deactivation"();
--> statement-breakpoint

CREATE FUNCTION "app"."prevent_last_owner_membership_removal"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = app, pg_catalog
AS $$
DECLARE
  old_membership_is_active boolean;
  removal_requested boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(OLD.organization_id::text, 0));

  IF TG_OP = 'UPDATE' AND (
    NEW.organization_id <> OLD.organization_id
    OR NEW.user_id <> OLD.user_id
  ) THEN
    RAISE EXCEPTION 'organization membership identity is immutable; revoke and create a new membership instead'
      USING ERRCODE = '55000';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM app.user_roles AS owner_assignment
    JOIN app.roles AS owner_role
      ON owner_role.id = owner_assignment.role_id
      AND owner_role.organization_id = owner_assignment.organization_id
    JOIN app.profiles AS owner_profile
      ON owner_profile.user_id = OLD.user_id
    WHERE owner_assignment.organization_id = OLD.organization_id
      AND owner_assignment.user_id = OLD.user_id
      AND owner_assignment.revoked_at IS NULL
      AND (owner_assignment.expires_at IS NULL OR owner_assignment.expires_at > now())
      AND owner_role.key = 'owner'
      AND owner_role.is_active
      AND OLD.status = 'active'
      AND OLD.revoked_at IS NULL
      AND (OLD.expires_at IS NULL OR OLD.expires_at > now())
      AND owner_profile.is_active
  ) INTO old_membership_is_active;

  IF NOT old_membership_is_active THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;

    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    removal_requested := true;
  ELSE
    removal_requested := NEW.status <> 'active'
      OR NEW.revoked_at IS NOT NULL
      OR NEW.expires_at IS NOT NULL;
  END IF;

  IF removal_requested AND NOT EXISTS (
    SELECT 1
    FROM app.user_roles AS candidate_assignment
    JOIN app.roles AS candidate_role
      ON candidate_role.id = candidate_assignment.role_id
      AND candidate_role.organization_id = candidate_assignment.organization_id
    JOIN app.organization_memberships AS candidate_membership
      ON candidate_membership.organization_id = candidate_assignment.organization_id
      AND candidate_membership.user_id = candidate_assignment.user_id
    JOIN app.profiles AS candidate_profile
      ON candidate_profile.user_id = candidate_membership.user_id
    WHERE candidate_assignment.organization_id = OLD.organization_id
      AND candidate_membership.id <> OLD.id
      AND candidate_assignment.revoked_at IS NULL
      AND (candidate_assignment.expires_at IS NULL OR candidate_assignment.expires_at > now())
      AND candidate_role.key = 'owner'
      AND candidate_role.is_active
      AND candidate_membership.status = 'active'
      AND candidate_membership.revoked_at IS NULL
      AND (candidate_membership.expires_at IS NULL OR candidate_membership.expires_at > now())
      AND candidate_profile.is_active
  ) THEN
    RAISE EXCEPTION 'cannot revoke, expire, or deactivate the last active Owner membership'
      USING ERRCODE = '55000';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "organization_memberships_prevent_last_owner_removal"
BEFORE UPDATE OR DELETE ON "app"."organization_memberships"
FOR EACH ROW EXECUTE FUNCTION "app"."prevent_last_owner_membership_removal"();
--> statement-breakpoint

CREATE FUNCTION "app"."prevent_last_owner_profile_deactivation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = app, pg_catalog
AS $$
DECLARE
  protected_organization_id uuid;
BEGIN
  IF NOT OLD.is_active OR NEW.is_active THEN
    RETURN NEW;
  END IF;

  FOR protected_organization_id IN
    SELECT DISTINCT membership.organization_id
    FROM app.organization_memberships AS membership
    JOIN app.user_roles AS owner_assignment
      ON owner_assignment.organization_id = membership.organization_id
      AND owner_assignment.user_id = membership.user_id
    JOIN app.roles AS owner_role
      ON owner_role.id = owner_assignment.role_id
      AND owner_role.organization_id = owner_assignment.organization_id
    WHERE membership.user_id = OLD.user_id
      AND membership.status = 'active'
      AND membership.revoked_at IS NULL
      AND (membership.expires_at IS NULL OR membership.expires_at > now())
      AND owner_assignment.revoked_at IS NULL
      AND (owner_assignment.expires_at IS NULL OR owner_assignment.expires_at > now())
      AND owner_role.key = 'owner'
      AND owner_role.is_active
  LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended(protected_organization_id::text, 0));

    IF NOT EXISTS (
      SELECT 1
      FROM app.user_roles AS candidate_assignment
      JOIN app.roles AS candidate_role
        ON candidate_role.id = candidate_assignment.role_id
        AND candidate_role.organization_id = candidate_assignment.organization_id
      JOIN app.organization_memberships AS candidate_membership
        ON candidate_membership.organization_id = candidate_assignment.organization_id
        AND candidate_membership.user_id = candidate_assignment.user_id
      JOIN app.profiles AS candidate_profile
        ON candidate_profile.user_id = candidate_membership.user_id
      WHERE candidate_assignment.organization_id = protected_organization_id
        AND candidate_membership.user_id <> OLD.user_id
        AND candidate_assignment.revoked_at IS NULL
        AND (candidate_assignment.expires_at IS NULL OR candidate_assignment.expires_at > now())
        AND candidate_role.key = 'owner'
        AND candidate_role.is_active
        AND candidate_membership.status = 'active'
        AND candidate_membership.revoked_at IS NULL
        AND (candidate_membership.expires_at IS NULL OR candidate_membership.expires_at > now())
        AND candidate_profile.is_active
    ) THEN
      RAISE EXCEPTION 'cannot deactivate the last active Owner profile'
        USING ERRCODE = '55000';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "profiles_prevent_last_owner_deactivation"
BEFORE UPDATE OF "is_active" ON "app"."profiles"
FOR EACH ROW EXECUTE FUNCTION "app"."prevent_last_owner_profile_deactivation"();
--> statement-breakpoint

CREATE FUNCTION "app"."prevent_audit_log_mutation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  RAISE EXCEPTION 'audit logs are append-only' USING ERRCODE = '55000';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "audit_logs_append_only" BEFORE UPDATE OR DELETE ON "app"."audit_logs" FOR EACH ROW EXECUTE FUNCTION "app"."prevent_audit_log_mutation"();
--> statement-breakpoint

REVOKE ALL ON SCHEMA "app" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA "app" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA "app" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "app" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON SCHEMA "app" FROM "anon";
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA "app" FROM "anon";
--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA "app" FROM "anon";
--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "app" FROM "anon";
--> statement-breakpoint
REVOKE ALL ON ALL TABLES IN SCHEMA "app" FROM "authenticated";
--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA "app" FROM "authenticated";
--> statement-breakpoint
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA "app" FROM "authenticated";
--> statement-breakpoint
GRANT USAGE ON SCHEMA "app" TO "authenticated";
--> statement-breakpoint
GRANT SELECT ON "app"."profiles", "app"."organizations", "app"."organization_memberships" TO "authenticated";
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA "app" REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
--> statement-breakpoint

ALTER TABLE "app"."organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."organizations" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."profiles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."organization_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."organization_memberships" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."roles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."permissions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."role_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."role_permissions" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."user_roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."user_roles" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."user_permission_overrides" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."user_permission_overrides" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."audit_logs" FORCE ROW LEVEL SECURITY;
ALTER TABLE "app"."idempotency_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "app"."idempotency_keys" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY "profiles_select_self_when_active" ON "app"."profiles"
FOR SELECT TO "authenticated"
USING ("user_id" = auth.uid() AND "is_active");
--> statement-breakpoint
CREATE POLICY "organization_memberships_select_self_when_active" ON "app"."organization_memberships"
FOR SELECT TO "authenticated"
USING (
  "user_id" = auth.uid()
  AND "status" = 'active'
  AND "revoked_at" IS NULL
  AND ("expires_at" IS NULL OR "expires_at" > now())
  AND EXISTS (
    SELECT 1
    FROM "app"."profiles" AS profile
    WHERE profile."user_id" = "organization_memberships"."user_id"
      AND profile."is_active"
  )
);
--> statement-breakpoint
CREATE POLICY "organizations_select_active_member" ON "app"."organizations"
FOR SELECT TO "authenticated"
USING (
  EXISTS (
    SELECT 1
    FROM "app"."organization_memberships" AS membership
    WHERE membership."organization_id" = "organizations"."id"
      AND membership."user_id" = auth.uid()
      AND membership."status" = 'active'
      AND membership."revoked_at" IS NULL
      AND (membership."expires_at" IS NULL OR membership."expires_at" > now())
      AND EXISTS (
        SELECT 1
        FROM "app"."profiles" AS profile
        WHERE profile."user_id" = membership."user_id"
          AND profile."is_active"
      )
  )
);
