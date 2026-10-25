# VARAD.EXE

A personal developer portfolio with a private account-backed studio.

## Pages

- `/` — public portfolio
- `/projects` and `/projects/[slug]` — project directory and case files
- `/about`, `/playground`, `/contact` — public profile pages
- `/account` — create the site owner account or sign in
- `/admin` — private editor with draft auto-save and publishing

## Run locally

Install dependencies and start Next.js:

```bash
npm install
npm run dev
```

The first person to create an account becomes the site owner. Portfolio records and hashed account credentials are stored in `.data/portfolio.json`, which is excluded from Git. Back up this file to preserve the account and portfolio.

The file store persists across reloads and server restarts on a machine with a persistent filesystem. For hosting on an ephemeral or multi-instance platform, attach a persistent volume at the app's `.data` directory or replace `lib/account-store.ts` with a shared database before deployment.
