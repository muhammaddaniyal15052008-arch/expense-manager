# Expense Manager cloud workspace (development)

The existing guest browser workspace is preserved. A signed-in person uses a separate Supabase-backed workspace; nothing is uploaded from guest storage until they explicitly review and confirm an import. Browser storage remains unchanged after import.

## Development setup

1. Create an isolated Supabase development project. Apply the migration under `supabase/migrations/` only to that project. All four tables are owner-isolated with RLS and explicit authenticated grants. The batch import RPC runs with invoker security.
2. Copy `.env.example` to `.env.local`, replace the URL and publishable key from the same project, then run `npm ci` and `npm run dev`. Never put a secret/service-role key in this client or repository.
3. Configure Auth Site URL and allow the exact callback URLs for the actual staging hostname and local environment, e.g. `http://localhost:5173/expense-manager/?auth=confirm` and `http://localhost:5173/expense-manager/?auth=recovery`. The production root build uses `/?auth=confirm` and `/?auth=recovery`. Keep email verification enabled. The client uses Supabase's supported browser-only implicit flow; its auth initialization consumes verification/recovery fragments before HashRouter mounts.
4. Configure a verified custom SMTP provider before enabling public sign-ups and password resets. Supabase's default shared email service is limited to authorized team addresses and not suitable for production. Set secure email rate limits and validate the confirmation/reset flow before releasing.
5. Run `npm test`, `npm run lint`, and `npm run build`. Run `supabase/tests/expense_workspace_rls.sql` in an isolated development DB as postgres (its fixtures roll back). Verify two independently confirmed test accounts through the official Auth UI/API; test that each can only view or alter its own data, sign out, sign in on another browser, and perform an explicit guest import. Do not deploy publicly before these checks.

## Persistence and imports

- Expenses store integer paisa and a calendar date; custom categories and monthly budgets are per account.
- The database updates row versions; stale edits and deletions are refused rather than overwriting other-device changes.
- Imports use a per-account durable fingerprint receipt and conflict-ignore inserts. Repeated imports skip processed entries, including expenses subsequently deleted; existing cloud budgets/categories are never overwritten. Each batch is atomic; a partially completed multi-batch import can be safely reviewed/retried.
- Auth session tokens are managed by Supabase's browser SDK. Cloud financial data is not written to guest localStorage. After sign-out the Cloud UI unmounts and the user sees the auth screen, not another account's data. Guest access remains explicit.
- The public website is unchanged while the feature is being developed. A commercial launch needs an appropriate hosting plan, configured Auth email provider, privacy/terms and backend verification.

## Official references

- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail
- https://supabase.com/docs/guides/auth/redirect-urls
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/database/postgres/row-level-security

## Local browser/SQL QA

The browser regression `qa/mock-browser.py` runs the built frontend with Playwright and a deliberately simulated Auth/REST service. It verifies auth screens, separate accounts, guest preservation, explicit import (including repeat after a deleted import), create/edit transactions, budget/category writes, reload/logout and viewport widths 320–1440px. It is not evidence of real hosted sign-in or email delivery.

Install Python Playwright plus your Chromium browser; set `CHROMIUM_PATH` to its executable. Build the fake-service frontend and serve the build using a local static HTTP server:

```sh
VITE_SUPABASE_URL=https://expense-dev.example.test VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_only_fake_key npx vite build --base=/
python3 -m http.server 4181 --bind 127.0.0.1 --directory dist
# In another terminal:
CHROMIUM_PATH=/path/to/chromium python3 qa/mock-browser.py
```

The SQL fixture suite was also executed locally in a disposable PostgreSQL WASM database with synthetic Supabase-style auth claim functions, passing owner isolation, anonymous restrictions, atomic import, repeat/deleted import handling, version conflicts and rollback. Actual hosted Auth accounts and email redirects still require end-to-end validation. Do not deploy a fake-service build or enter real financial information in development.
