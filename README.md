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

## Payments (Stripe)

Customers pay on Stripe's own page (Checkout), so card details never reach this server. Without Stripe keys the
site works and shows "Online payment is not available yet". For the demo website, `DEMO_PAYMENTS=true` (with no Stripe
key) sends customers to a test payment page on this site instead: no money moves, and payments and refunds are recorded
as if Stripe had confirmed them.

1. In the Stripe dashboard, in test mode, copy the secret key (`sk_test_...`) into `STRIPE_SECRET_KEY`.
   A live key is refused unless `ALLOW_LIVE_PAYMENTS=true`.
2. Switch on card, FPX and GrabPay under Payment methods. The site offers only those also switched on there.
3. Add a webhook endpoint `https://<site>/api/webhooks/stripe` with these events, and copy its signing secret
   (`whsec_...`) into `STRIPE_WEBHOOK_SECRET`: `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`, `refund.created`, `refund.updated`, `refund.failed`.
   On a laptop, use the Stripe CLI instead: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
   prints the secret to use.
4. Have the hosting scheduler call `POST /api/cron/payments` every 15 minutes with the header
   `Authorization: Bearer <CRON_SECRET>` (at least 32 characters). It catches anything a lost webhook missed.

Staff see payments under `/admin/payments` and on each booking, where Finance can refund (permission `payments.refund`).
A deposit is set per product (percent and days before travel); without one, customers pay in full.

If `npm install <package>` fails with "Cannot read properties of null (reading 'location')", the terminal's drive letter has
a different case (`S:` or `s:`) from the one used for the first install. Open the folder with the other case and run it again.

## Flights

Until a flight supplier account is approved, flight search uses made-up test flights (`src/lib/flights/test-provider.ts`):
the same search always gives the same flights and prices, and the pages say they are examples. They are on in development
and off in production unless `ALLOW_TEST_FLIGHTS=true`. A real supplier needs one file like the test one and one line in
`src/lib/flights/index.ts`.

The apps use `/api/v1/flights/search` and `/api/v1/flights/offer` with the same query as the website, and `/api/v1/airports?q=`.

Booking: the customer chooses a fare, enters each traveller as on the passport (needed unless every airport is in Malaysia),
adds extras and a promotion code, then pays. Payment sends the order to the airline; the flight becomes "issued" and the
booking "confirmed" only when every traveller has a ticket number, and only then can the e-ticket PDF be downloaded. If the
airline holds the seats without tickets, staff press "Check with the airline" on the booking. With the test flights, a first
traveller with the surname `Pending` gets tickets only on that check, and `Fail` is refused by the airline.

Passport numbers are encrypted with `DATA_ENCRYPTION_KEY` (32 random bytes in base64, `openssl rand -base64 32`). Keep a copy
in the company password manager: without it the saved passport numbers cannot be read. Staff see only the last 3 digits.

Staff can email a fare to a customer from the fare page, manage codes under Promotions, and see Flight sales (with a CSV).

## Hotels

Until a hotel supplier account is approved, hotel search uses made-up test hotels in about 20 cities (`src/lib/hotels`),
on in development and off in production unless `ALLOW_TEST_HOTELS=true`. Each search room has its own adults and children
with ages; children under 2 stay in a cot and do not count towards a room's limits. Results and the room page show the price
of the whole stay for every room, taxes included, and Malaysia's tourism tax separately because it is paid at the hotel.
A room that does not fit its group cannot be chosen, and the server checks the choice again.

The map uses OpenStreetMap's free tiles, which suit light use. Before a busy launch, switch `TILE_URL` in
`src/components/hotels/hotel-map.tsx` to a paid tile service.

The apps use `/api/v1/hotels/search` and `/api/v1/hotels/<id>` with the same query as the website.

Booking: after the room choice the customer gives the lead guest of each room and chooses to pay now, pay a 30%
deposit (balance due on the last free cancellation day) or pay at the hotel. A deposit and paying at the hotel are
offered only when every room is free to cancel. Paying sends the booking to the hotel; paying at the hotel sends it
straight away. The voucher PDF carries the hotel's confirmation number. While free cancellation lasts, the customer
cancels on their booking page and finance refunds any payment from the admin. With test hotels, a lead guest with the
surname `Fail` is refused by the hotel.

## Holiday packages

Staff add packages under Products with type Package: category, destination, days and nights, a day-by-day itinerary,
what is and is not included, price types per person (for example "Adult, twin sharing | 2490.00") and optional
departure dates. The "how customers book" setting gives Book now (with the deposit and balance date set on the
product), Request a quote or Enquire; quotes and enquiries arrive with the corporate requests under Quotation requests.
`npm run db:demo` adds ten sample packages, sample activities and airport transfers, photos for them, and homepage destinations, offers, articles and reviews marked as samples. It adds each kind of homepage item only when there is none yet. The photos are in apps/web/public/images (Unsplash License, listed in CREDITS.md there) and are replaced with EW Travel's own photos before launch.

## SOS numbers

`/sos` lists the official emergency numbers, Malaysian embassies and safety notes for each country, without logging in.
Staff with the "Edit SOS numbers" permission (content editors and admins) manage them under SOS numbers in the admin.
A number can only be published with its official source and the day it was checked, and numbers checked more than a
year ago are marked for checking again. The apps read the same published data from `/api/v1/sos`.
`npm run db:demo` adds numbers for Malaysia, Singapore, Thailand and Japan from their official pages; staff check
them again before launch.

## Demo site on Vercel

The demo site runs on Vercel with a Neon PostgreSQL database and sample data. The Vercel project's Root Directory
is `apps/web`. Environment variables:

| Variable | Demo value |
| --- | --- |
| `DATABASE_URL` | Set by the Neon integration |
| `SITE_URL` | The site's address, for links in emails |
| `DATA_ENCRYPTION_KEY` | `openssl rand -base64 32` |
| `CRON_SECRET` | 32 or more random characters |
| `ALLOW_TEST_FLIGHTS`, `ALLOW_TEST_HOTELS`, `ALLOW_TEST_SUPPLIER` | `true` (sample flights, hotels and supplier) |
| `DEMO_PAYMENTS` | `true` (test payment page, no money moves) |
| `ALLOW_CONSOLE_MAIL` | `true` (emails go to the function logs) |
| `FILE_STORAGE` | `database` (Vercel has no lasting disk) |
| `ANTHROPIC_API_KEY` | Optional; without it the assistant uses the demo planner |

Database setup, run once from `apps/web` with `DATABASE_URL` set to the Neon address: `npm run db:migrate`,
`npm run db:seed`, `ALLOW_DEMO_DATA=true npm run db:demo`, then `npm run admin:create -- --email <email> --name "<name>"`.

Limits of the demo host: Vercel accepts request bodies up to 4.5 MB, so corporate documents above that size are
refused there; the scheduled payment check is not needed without Stripe. The live site moves to the company's own
server, with Stripe, real suppliers and email.

## Travel assistant

`/assistant` on the website and Trip planner in the app suggest destinations, day-by-day plans, budgets and activities,
with links to EW Travel listings. Listing prices come from the listings; every other cost is labelled as an estimate.
A question about an emergency never reaches the AI: it gets the checked numbers from the SOS database and opens the SOS
page. With `ANTHROPIC_API_KEY` set the assistant uses Claude (`ASSISTANT_MODEL`, default `claude-opus-5-6`), which can only
search the published listings; without a key, or if Claude cannot be reached, a built-in demo planner answers. Each
address can ask 30 questions an hour. Both use `POST /api/v1/assistant`.

## Corporate requests

`/corporate` is the business page with the quotation request form. A request gets a `QR-` reference, an
acknowledgement email to the sender, and, when `CORPORATE_EMAIL` is set, a note to the corporate team. Staff with
`enquiries.manage` (booking staff and admins) see requests under Corporate requests in the admin, download the
documents, and set a status and note. Up to 5 documents of 10 MB each are accepted: PDF, JPG, PNG, Word (.docx)
and Excel (.xlsx).

## Mobile app

The iOS and Android app is in `apps/mobile` (Expo). See [apps/mobile/README.md](apps/mobile/README.md).

## Change the database

1. Edit `apps/web/src/db/schema.ts`.
2. Run `npm run db:generate`, then read the new SQL in `apps/web/drizzle`.
3. Run `npm run db:migrate`.
