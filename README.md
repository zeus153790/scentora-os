# Scentora OS

The internal business operating system for Scentora by ZEUS: catalogue, inventory, purchasing, sales, payments, staff access, approvals, and audit history.

## Repository map

This is a **full-stack Next.js modular monolith**, not separate frontend and backend repositories. Keeping the UI and its server-side business operations together makes permissions, tenant boundaries, and deployments easier to secure.

```text
src/
  app/          Browser routes, page composition, and server actions
  components/   Reusable client-facing UI
  modules/      Server-side business modules (domain, application, database adapters)
  lib/          Shared infrastructure: environment validation and database schema exports
  i18n/         English/Myanmar messages and locale support
database/
  migrations/   Version-controlled PostgreSQL/Drizzle migrations and migration metadata
scripts/        Guarded local/development setup, migration, and verification commands
verification/
  o013-database-security/
                Isolated security proof; not application or business-data code
docs/           Founder-approved specifications, decisions, runbooks, and test evidence
```

`src/app` and `src/components` are the frontend. `src/modules` and the server-only portions of `src/lib` are the backend. They live in one deployable application because Next.js runs browser code and protected server code from the same project. The browser never receives database credentials, service-role keys, or server-only module code.

## Working locally

```sh
npm install
npm run dev
npm run check
npm run test:database
```

Do not commit `.env*` files, database URLs, service-role keys, bootstrap tokens, or private certificates. Copy `.env.example` only to an ignored local environment file and populate it through the approved development setup process.

## Status and delivery rules

- Catalogue foundation is implemented: brands, categories, fragrances, variants, fixed launch decant sizes, append-only MMK prices, tenant context, RBAC, and audit events.
- The system is delivered in tested vertical slices. OPEN Founder decisions remain disabled or fail closed; they are never guessed in code.
- The O-013 security proof is isolated under `verification/`; it is evidence and tooling, not runtime application code.
- `main` is the approved branch. Development happens on feature branches and reaches production only through a reviewed pull request and explicit Founder authorization.

## Documentation

Start with the [documentation index](docs/README.md), then read the [Foundation Blueprint](docs/FOUNDATION_BLUEPRINT.md), [Decisions Log](docs/DECISIONS_LOG.md), and [Codex Guide](docs/CODEX_GUIDE.md) before making product changes.
