# Fin Tracker

Personal budgeting web app inspired by Cashew, built with Solid.js and PocketBase.

## Features

- Wallet/account overview with balances and net worth history
- Credit card due dates with direct debit funding checks
- Income, expense, and transfer transactions
- Category management with parent/child categories
- Budgets, objectives, and tags
- Description autocomplete with most-used category suggestions
- Optional finance headlines powered by Marketaux, loaded only when scrolled into view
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
  pb_hooks/            PocketBase JavaScript hooks (finance news proxy/cache)
  pb_data/             Local PocketBase data (not committed)
  pb_public/           Built frontend assets (not committed)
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
./backend/pocketbase admin create admin@example.com 'choose-a-password'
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
