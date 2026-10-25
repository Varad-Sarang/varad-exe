# VARAD.EXE

A multi-user portfolio builder with a private account-backed studio. Each account owns a public URL such as `/varad` or `/alex`.

## Pages

- `/` — first registered account's public portfolio
- `/{username}` — a user's public portfolio
- `/{username}/projects` and `/{username}/projects/[slug]` — project directory and case files
- `/{username}/about`, `/{username}/playground`, `/{username}/contact` — user profile pages
- `/account` — create an account or sign in using username/email
- `/admin` — private editor with draft auto-save and publishing

## Run locally

Install dependencies and start Next.js:

```bash
npm install
npm run dev
```

## Storage and Render deployment

Local development uses `.data/portfolio.json` as a simple file store. Render deployments use PostgreSQL when `DATABASE_URL` is set. Create a Render Postgres database in the same region as the web service, then add its **internal connection URL** as the web service's `DATABASE_URL` environment variable and redeploy. The app creates its tables on first request and stores accounts, sessions, drafts, and published portfolios in the shared database, so every device and username route reads the same data.

Render's service filesystem is ephemeral by default, so the local JSON file is not a production data store. Do not rely on it for deployed accounts. If you prefer the file store instead of Postgres, Render requires a persistent disk mounted at `/var/data`, with `PORTFOLIO_DATA_DIR=/var/data`; disks are limited to a single service instance. PostgreSQL is the recommended option for a multi-account service.

Legacy local data can be moved into an empty Render database: set `DATABASE_URL` locally to that database's external connection URL, start the app, and request `/api/account` once. The first database initialization imports the existing `.data/portfolio.json` if present. Keep the connection URL private, and remove it from the local environment after migration. Existing Render-only files on an ephemeral instance are not available to a later deployment, so migrate them before replacing that instance.
