# Applications

`web/` is the Scentora OS Next.js application deployed by Vercel. It contains both the browser experience and the server-only business layer that enforces authentication, authorization, tenant context, and audit boundaries.

Supabase-specific database assets live separately under [`../supabase`](../supabase/README.md). Keeping the application server close to its UI is intentional: it prevents database credentials and privileged business operations from being exposed to browser code.
