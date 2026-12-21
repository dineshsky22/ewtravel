# EW Travel

Website, staff admin, API and mobile apps for EW Travel (ewtravel.my).

## Architecture

- **`apps/web`**: Next.js and TypeScript. Holds the website, the staff admin and the API (`/api/v1`).
  This is the one central backend.
- **`apps/mobile`** (added with the mobile task): one Expo / React Native codebase for iOS and Android.
  It only talks to `/api/v1`, never to the database.
- **Database**: PostgreSQL through Drizzle. See [docs/database-design.md](docs/database-design.md).

## Run it

Needs Node 22.18 or newer (scripts run TypeScript directly).

```sh
npm install
cp apps/web/.env.example apps/web/.env
npm run db:migrate
npm run db:seed      # staff roles and permissions
npm run db:demo      # optional: test suppliers and products, local only
npm run admin:create -- --email you@example.com --name "Your Name"   # first super admin, prints a temporary password
npm run dev          # http://localhost:3000
npm run dev:https    # https://localhost:3000, self-signed, so the browser warns
```

Local development uses an embedded Postgres in `apps/web/.data`, so there is no database to install.
Only one process can use it at a time: stop the dev server before running `db:migrate`.
Staging and production need a real PostgreSQL `DATABASE_URL`.

Health check: `/api/v1/health`

- Website accounts: `/signup`, `/login`, `/account`. Staff admin: `/admin` (staff accounts only).
- Bookings: `/account/bookings` for customers, `/admin/bookings` and `/admin/cases` for staff.
- Homepage content: `/admin/content`, products: `/admin/products`. See `/preview` before publishing.
- Texts in the code are English with Bahasa Malaysia in `apps/web/src/lib/i18n.ts`.
- App sign-in API: see [apps/web/src/app/api/v1/auth/README.md](apps/web/src/app/api/v1/auth/README.md).
- No email service is connected yet, so emails (password reset, staff invites, email confirmation) are printed in the dev server log.

If `npm install <package>` fails with "Cannot read properties of null (reading 'location')", the terminal's drive letter has
a different case (`S:` or `s:`) from the one used for the first install. Open the folder with the other case and run it again.

## Change the database

1. Edit `apps/web/src/db/schema.ts`.
2. Run `npm run db:generate`, then read the new SQL in `apps/web/drizzle`.
3. Run `npm run db:migrate`.
