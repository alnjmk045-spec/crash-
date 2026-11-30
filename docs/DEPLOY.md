# FORTRESS V3.0 — Install & Deploy

## 1. Requirements

| Component | Version |
| --- | --- |
| Node.js | 20.x LTS |
| npm | 10.x |
| PostgreSQL | 14+ (Neon, Supabase, Railway, Vercel Postgres all work) |
| OS | Linux / macOS / WSL2 |

## 2. Local install

```bash
git clone https://github.com/alnjmk045-spec/crash-.git
cd crash-
npm ci
cp .env.example .env
```

Fill `.env` — the minimum set to boot is:

```bash
DATABASE_URL="postgresql://user:pass@localhost:5432/fortress?schema=public"
AUTH_SECRET="$(openssl rand -base64 48)"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ROOT_ADMIN_EMAIL="you@example.com"
```

Then:

```bash
npx prisma generate
npx prisma migrate deploy     # apply all migrations
npm run db:seed               # optional: demo data + VIP tiers
npm run dev                   # http://localhost:3000
```

Register with `ROOT_ADMIN_EMAIL` to be promoted to root admin automatically on first sign-up.

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | dev server |
| `npm run build` | `prisma generate` + `next build` |
| `npm start` | production server |
| `npm test` | vitest (67 unit tests) |
| `npm run smoke` | end-to-end smoke script |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | seed demo data |

## 3. Database

Migrations live in `prisma/migrations/` and are applied in filename order. The master-spec migration is
`20261205000000_master_spec`; it adds the new `CasinoGameKind` values, the four-ledger wallet tables,
sports, providers, `LoginSession`, `SkillRun` and the extra `AuditAction` values.

```bash
npx prisma migrate deploy        # production: forward-only
npx prisma migrate dev --name x  # development only
npx prisma studio                # inspect data
```

`ALTER TYPE ... ADD VALUE` cannot run inside a transaction on older PostgreSQL; the migration uses
`IF NOT EXISTS` and is safe to re-run.

## 4. Deploy to Vercel

```bash
npm i -g vercel
vercel login
vercel link            # select the fortress-v3 project
```

Set environment variables (Project → Settings → Environment Variables), at minimum:

```
DATABASE_URL
AUTH_SECRET
NEXT_PUBLIC_APP_URL=https://fortress-v3-ten.vercel.app
ROOT_ADMIN_EMAIL
```

Optional integrations: `CLOUDINARY_*` (uploads), `VAPID_*` (web push), `TELEGRAM_*` (bot),
`AI_*` (assistant provider), `CRON_SECRET` (scheduled jobs).

Deploy:

```bash
vercel --prod
```

The build command is `prisma generate && (prisma migrate deploy || true) && next build`
(`vercel-build` script), so migrations run on every deploy. If your database provider blocks
connections from the build container, run `npx prisma migrate deploy` from CI instead and remove it from
the build command.

### Post-deploy checks

```bash
curl -s https://<your-domain>/api/health          # {"ok":true,...}
curl -s https://<your-domain>/api/platform/flags  # feature flags
```

Then sign in, open `/casino`, play a demo round, and confirm the balance changes in `/rewards` and
`/account/transactions`.

## 5. Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string (use the pooled URL on serverless) |
| `AUTH_SECRET` | yes | JWT signing key, 32+ random bytes |
| `SESSION_TTL` | no | session lifetime in seconds (default 604800) |
| `ROOT_ADMIN_EMAIL` | recommended | auto-promote this email to root admin |
| `NEXT_PUBLIC_APP_URL` | yes | canonical URL, used in emails and metadata |
| `NEXT_PUBLIC_APP_NAME` | no | display name |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | for uploads | media storage |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | for push | web push |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_WEBHOOK_SECRET` | optional | Telegram integration |
| `CRON_SECRET` | optional | protects `/api/cron/*` |

Never commit `.env`. Never expose a secret through a `NEXT_PUBLIC_*` variable.

## 6. CI

A minimal GitHub Actions job:

```yaml
name: ci
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npx prisma generate
      - run: npx tsc --noEmit
      - run: npm test
      - run: npm run build
        env:
          DATABASE_URL: postgresql://u:p@localhost:5432/db
          AUTH_SECRET: ci-secret-ci-secret-ci-secret-1234
```

## 7. Backups and recovery

1. Enable automated daily snapshots on the database provider.
2. Enable point-in-time recovery if available (Neon/Supabase/RDS).
3. Test a restore into a scratch database at least once per quarter.
4. Keep `prisma/migrations/` in git — it is the authoritative schema history.

## 8. Rollback

Vercel keeps immutable deployments: promote the previous deployment from the dashboard. Because
migrations are forward-only, a rollback of code that depends on a new column requires either a
compensating migration or restoring from a snapshot — plan schema changes accordingly.

## 9. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `P1001 can't reach database` | wrong URL / IP allow-list | use the pooled URL, allow Vercel egress |
| `P3009 failed migrations` | partial migration | inspect `_prisma_migrations`, resolve manually |
| Redirect loop to `/login` | cookie not set (wrong `NEXT_PUBLIC_APP_URL` or http) | use https, clear cookies |
| `403` in admin | missing permission | grant the permission or use the root account |
| Build fails on `prisma generate` | `postinstall` skipped | run `npx prisma generate` manually |
