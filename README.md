# Fin Tracker

Personal budgeting web app inspired by Cashew, built with Solid.js and PocketBase.

**Live app:** [https://fin.sunorbit.cloud](https://fin.sunorbit.cloud)

## Features

- Wallet/account overview with balances and net worth history
- Credit card due dates with direct debit funding checks
- Income, expense, and transfer transactions
- Category management with parent/child categories
- Budgets, objectives, and tags
- Description autocomplete with most-used category suggestions
- Optional finance headlines powered by Marketaux, loaded only when scrolled into view
- Public email/password signup and sign-in with protected app routes
- Per-account financial data isolation enforced by PocketBase rules and hooks
- Light/dark theme and mobile-friendly UI

## Stack

- **Frontend:** Solid.js, TypeScript, Vite
- **Backend:** PocketBase (SQLite)
- **Runtime:** Docker Compose, serving the built frontend from PocketBase

## Project layout

```text
frontend/              Solid.js application
  src/routes/          Dashboard, transactions, wallets, categories, budgets, objectives, settings
  src/components/      Shared UI components
  src/lib/            PocketBase client, types, formatting helpers
backend/
  pb_migrations/       PocketBase collections and schema migrations
  pb_hooks/            PocketBase JavaScript hooks (account ownership, finance news)
  pb_data/             Local PocketBase data (not committed)
  pb_public/           Built frontend assets (not committed)
scripts/
  seed-test-account.js Deterministic three-month demo account seeder
docker-compose.yml     PocketBase service definition
deploy.sh              Build frontend and copy output into backend/pb_public
```

## Setup

Prerequisites:

- Node.js 24 and pnpm 10
- PocketBase v0.40.6 binary at `backend/pocketbase` (not committed)
- Docker and Docker Compose (optional, for container deployment)

Create `.env` in the repository root:

```dotenv
MARKETAUX_API_TOKEN=your_marketaux_token
```

The token is optional. Without it, finance headlines are disabled; the rest of the app works normally.

Install frontend dependencies:

```bash
cd frontend
pnpm install
```

## Development

Start PocketBase from the repository root:

```bash
./backend/pocketbase serve --http=127.0.0.1:8091 --dir=./backend/pb_data --publicDir=./backend/pb_public --hooksDir=./backend/pb_hooks --migrationsDir=./backend/pb_migrations
```

PocketBase migrations are applied automatically. Create an admin account on first use through `/_/` or the CLI:

```bash
./backend/pocketbase superuser create admin@example.com 'choose-a-password'
```

In another terminal, start Vite:

```bash
cd frontend
pnpm dev
```

Vite runs at `http://localhost:3000` and proxies `/api` requests to PocketBase on port 8091.

Apply code changes, build, and verify:

```bash
cd frontend
pnpm build
```

## Authentication

Visitors can create an account at `/signup` with an email address and password. Registration signs them in automatically; returning users sign in at `/login`. Unauthenticated visitors are redirected to sign in, and the original destination is restored after authentication. Sign out is available under Settings.

PocketBase provides the email/password authentication, so signup and sign-in work without an email server. The current flow does not require email verification. Email verification and password-recovery emails would require SMTP to be configured in PocketBase first.

## Account data isolation

Every finance record has an `owner` relation to an app user. PocketBase collection rules restrict reads, updates, and deletes to that owner. The `backend/pb_hooks/ownership.pb.js` hook assigns ownership from the authenticated session on every API write, ignores client-side owner spoofing, and rejects relations to records owned by another account.

The ownership migration preserves the original shared workspace by assigning its existing records to the oldest app user. Take a database backup before applying it to an existing installation. PocketBase superusers can still manage all records through the admin API.

## Seed a three-month test account

The demo seeder creates an isolated app user and fills the two previous calendar months plus the current month to date. Depending on the run date, it generates roughly 300 transactions, including recurring income and bills, daily spending, credit card payments, same-currency and GBP/EUR transfers, pending charges, budgets, savings goals, and tags. Wallet balances are calculated from the generated paid activity.

Start PocketBase, then provide temporary superuser credentials and a strong password for the test user:

```bash
export PB_URL=http://127.0.0.1:8091
export PB_ADMIN_EMAIL=admin@example.com
export PB_ADMIN_PASSWORD='your-temporary-superuser-password'
export PB_TEST_EMAIL=test@fin.local
export PB_TEST_PASSWORD='choose-a-strong-test-password'
node scripts/seed-test-account.js
```

The script refuses to run if the test account already contains finance records, so it cannot accidentally duplicate the dataset. It never deletes or rewrites another account's records. `DEMO_NOW=2026-12-22T12:00:00.000Z` can optionally be set for a reproducible reporting date.

Run the deterministic dataset tests with:

```bash
node --test scripts/seed-test-account.test.js
```

## Deployment

Build the frontend and copy it into `backend/pb_public`:

```bash
./deploy.sh
```

Run PocketBase in Docker:

```bash
docker compose up -d
```

PocketBase serves both the API and built frontend on port 8091. The deployment script writes into `backend/pb_public` rather than replacing the directory so bind-mounted containers keep serving the updated assets.

## License

Apache License 2.0. See [LICENSE](LICENSE).
