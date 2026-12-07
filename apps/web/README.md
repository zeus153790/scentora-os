# Scentora OS web application

This is the Vercel-deployed Next.js application. It contains the staff-facing UI under `src/app` and `src/components`, plus the server-only application services under `src/modules` and `src/lib`.

The Vercel project's **Root Directory** must be `apps/web` before this branch is deployed from Git. This repository restructuring does not change any Vercel dashboard setting or deploy an environment.

## Local commands

```sh
npm install
npm run dev
npm run check
npm run test:database
```

Application database migrations live at [`../../supabase/migrations`](../../supabase/README.md). Never commit this folder's `.env*` files, `.vercel/` metadata, `.next/` build output, or `node_modules/` dependencies.
