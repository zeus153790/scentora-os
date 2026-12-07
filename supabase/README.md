# Supabase database assets

This directory contains the version-controlled PostgreSQL migrations for the Scentora OS application.

- `migrations/` contains ordered Drizzle SQL migrations and their metadata.
- Application table definitions live with their owning business module under `../apps/web/src/modules/*/infrastructure/database/` and are re-exported from `../apps/web/src/lib/database/schema.ts` for Drizzle.
- Do not edit a migration that has been applied to a shared environment. Create the next migration instead.
- Development application migrations are guarded by `cd apps/web && npm run app:dev:migrate -- --confirm-scentora-os-dev` and refuse an unexpected Supabase target.

The isolated O-013 security proof has independent migrations under `verification/o013-database-security/`; they are not Scentora business-application migrations.
