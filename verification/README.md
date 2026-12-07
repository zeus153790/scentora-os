# Verification assets

This directory contains isolated engineering verification work that is not shipped as Scentora OS business functionality.

- `o013-database-security/` is the isolated proof of the Drizzle, Supabase pooler, RLS, and transaction-context security boundary.

Verification code uses synthetic data only and has its own README, package manifest, tests, target guards, and ignored local environment file. It must never be pointed at the Scentora development or production business database without a separate Founder authorization.
