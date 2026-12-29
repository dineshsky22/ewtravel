# Database design

One PostgreSQL database serves the website, the iOS app, the Android app and the staff admin.
The code for it is `apps/web/src/db/schema.ts`; migrations are in `apps/web/drizzle`.

**Basis:** written from specification 8 (sections 1 to 11, the copy we have) and the task scopes
dated 17 to 30 December 2026. Specifications 1 to 7, the rest of 8 and the Payment Gateway &
Financial Management specification still have to be checked against it.

## How the core fits together

```mermaid
erDiagram
  users ||--o{ sessions : "logs in with"
  users }o--o{ roles : "staff have"
  roles ||--o{ role_permissions : grants
  suppliers ||--o{ products : provides
  products ||--o{ product_translations : "en / ms text"
  users ||--o{ bookings : makes
  bookings ||--|{ booking_items : contains
  products |o--o{ booking_items : "booked as"
  suppliers |o--o{ booking_items : fulfils
  bookings ||--o{ travellers : for
  bookings ||--o{ payments : "paid by"
  bookings ||--o{ booking_cases : "change / cancel"
  payments ||--o{ payment_events : "webhooks"
  payments ||--o{ refunds : "refunded by"
```

`audit_logs` and `files` can point at any record, so they are not drawn.

## Rules

1. **Payment and booking are separate.** `bookings.status`, `bookings.payment_status` and
   `booking_items.fulfilment_status` are three fields. A paid flight is not ticketed until the
   supplier issues it and the item becomes `issued`.
2. **Money is whole sen** (`bigint`) with a currency code. RM 125.50 is `12550`. No floats.
3. **No double charge.** `payments.idempotency_key` is unique, and so is each webhook
   (`payment_events.gateway` + `event_id`).
4. **No card details.** Only the gateway's reference is stored.
5. **Passport numbers are encrypted** by the app before saving (AES-256-GCM, `src/lib/crypto.ts`), and never
   logged. Staff screens show the last 3 digits only.
6. **A booking keeps what was sold.** `booking_items.snapshot` holds the fare, room, inclusions and
   cancellation policy at the time of booking, so later product edits do not change it.
7. **Live search results are not products.** `products` holds what staff publish. Flight and hotel
   results from a supplier API are copied into the snapshot only when booked.
8. **Suppliers have one of three connections:** `api`, `affiliate` or `manual`. Secrets stay in
   environment variables, not in the database.
9. **Staff and customers share `users`**, told apart by `kind`. Staff access comes from permissions
   on roles, not from role names in code.
10. **Times are stored in UTC** and shown in the right local time. Flight times also keep the airport's
    local time in the snapshot.

## Payment gateway: Stripe

Chosen on 17 December 2026. `payments.gateway` is `stripe`, `checkout_session_id` is the Stripe payment page,
`gateway_reference` is the PaymentIntent ID (refunds go against it) and `payment_events.event_id` is the Stripe event ID.

Limits to build for, from Stripe's documentation on that date:

| Method | Limit per payment | Refund window |
| --- | --- | --- |
| FPX, personal banking | RM 1 to RM 30,000 | 180 days |
| FPX, business banking | RM 2 to RM 1,000,000 | 180 days |
| GrabPay | Not listed | 90 days |

- Trips are often booked further ahead than the refund window. Staff need a way to record a refund
  made by bank transfer.
- FPX and GrabPay cannot be charged again automatically, so the customer must pay a balance themselves.
- FPX refunds can take up to 6 weeks. Show them as `processing` until Stripe's webhook confirms.
- Touch 'n Go is behind a waitlist for Malaysian accounts. Do not promise it yet.

## Tables now in the database (22)

| Area | Tables |
| --- | --- |
| People and access | `users`, `sessions`, `auth_tokens`, `roles`, `role_permissions`, `user_roles`, `audit_logs` |
| Catalogue | `suppliers`, `products`, `product_translations` |
| Bookings | `bookings`, `booking_items`, `travellers`, `booking_cases`, `promotions` |
| Payments | `payments`, `payment_events`, `refunds` |
| Corporate | `enquiries`, `organisations`, `organisation_members`, `approval_steps`, `travel_requests`, `approvals`, `quotations`, `quotation_versions`, `tenders`, `travel_groups`, `group_members` |
| Files | `files` |
| Website content | `content_items`, `site_settings` |

## Accounts and staff access

- One `users` table for customers and staff, told apart by `kind`. Staff permissions come only from roles; a customer never gets any, even with a role attached by mistake.
- Passwords are hashed with scrypt. Session tokens and email-link tokens are random and stored only as a SHA-256 hash.
- Website sessions use an HttpOnly cookie; the apps send `Authorization: Bearer <token>`. Customers stay signed in 30 days, staff 12 hours.
- `auth_tokens` holds one-time links: password reset (1 hour), email confirmation (7 days) and staff invites (3 days). A link works once, and only the newest of each kind works.
- After 5 wrong passwords in 15 minutes an email is locked for the rest of the 15 minutes. A password reset or a successful login clears the count. Failures are counted from `audit_logs`.
- Roles and their permissions are defined in `src/lib/auth/permissions.ts` and written to the database by `npm run db:seed`, so every change is reviewed in code.
- A staff member can give or remove only roles whose permissions they already hold. Only a super admin can give, remove or suspend a super admin. Nobody can change their own roles or status.
- Suspending an account signs it out everywhere. Every sign-in, failed sign-in, password change, role change and status change is written to `audit_logs`.

## Payments

The code is in `src/lib/payments`.

- **Stripe Checkout.** The customer pays on Stripe's page. This server never sees card details.
- **Stripe is the source of truth.** A webhook, a customer coming back from Stripe, a staff "Check with Stripe"
  and the 15-minute scheduled check all fetch the latest state from Stripe. The message itself is not trusted.
- **States only move forward:** `created` → `pending` (bank still deciding, as with FPX) → `succeeded`, `failed`
  or `expired`. The move is checked in the same UPDATE, so emails and the supplier step happen once even if
  Stripe sends an event twice.
- **No double charge.** One open payment page per booking (unique index `payments_one_open_key`). A second
  click or tab gets the same page. Each page is made with `idempotency_key`, so a retry after a timeout returns
  the page Stripe already made. Choosing a different amount closes the old page at Stripe first.
- **Deposit and balance.** A product may set `depositPercent` and `balanceDaysBefore` in `details`. The booking
  stores `deposit_amount` and `balance_due_on`. Inside that number of days the customer pays in full.
- **Booking payment status** is worked out from succeeded payments and succeeded refunds:
  `unpaid`, `deposit_paid`, `paid`, `partially_refunded`, `refunded`.
- **Paying sends the booking to the supplier** (`fulfilBooking()`). Cancelling a booking closes its open page.
- **Refunds** need `payments.refund`. The payment row is locked while a refund is saved, so two staff cannot
  refund the same money. Through Stripe the refund is `processing` until Stripe confirms; FPX can take weeks.
  When Stripe refuses (too old), staff pay by bank transfer and record it (`method` = `bank_transfer`).
  Refunds made in the Stripe dashboard are added by the webhook.
- **Payment pages stay open 60 minutes.**
- `payment_events` keeps only the event type, object ID and time. The details stay in Stripe.

## Booking engine

All five modules book through `src/lib/bookings/service.ts`, online and by staff.

- **Price recheck.** The form carries the price the person saw. The supplier is asked again before saving, and a different price is shown first.
- **No double booking.** `bookings.submission_key` is unique per opened form, and each item is claimed before it is sent to a supplier.
- **Suppliers** are in `src/lib/suppliers`. A new API supplier needs one adapter file and one line in `index.ts`; its name goes in `suppliers.settings.adapter`. The `test` adapter is off in production.
- **Sending to the supplier** is `fulfilBooking()`. A successful payment calls it; staff can also press the button, for example before payment.
- **A booking becomes `confirmed`** when every item is `confirmed` or `issued`. The PDF voucher exists only from then on.
- **No answer from a supplier** leaves the item `requested`. Staff check with the supplier first, because the booking may exist.
- **Staff bookings** join a customer's account only when that email is confirmed. Otherwise a stranger who signed up with the address would see the trip.
- **Requests** (`booking_cases`) get a case number, one open request of each kind per booking. Approving a cancellation cancels the booking; Finance then refunds what the policy allows.
- **Flights** have no product: the fare the customer chose is the item's snapshot, and `fulfilBooking()` orders it from the flight supplier (`src/lib/flights`). The item is `issued` only when every traveller has a `travellers.ticket_number`; staff cannot set it by hand. Flights get an e-ticket PDF instead of a voucher.
- **Corporate quotation requests** are `enquiries`, with a `QR-` reference. Their documents are `files` rows with `entity_type` `enquiry_document`, checked by their bytes (PDF, JPG, PNG, .docx, .xlsx) and downloaded only by staff with `enquiries.manage`. One address can send 5 requests an hour.
- **Hotels** have no product either: the rooms, prices, payment choice and supplier commission are the item's snapshot, and `fulfilBooking()` books them with the hotel supplier. `bookings.pay_at_property` marks bookings paid at the hotel, which take no online payment.
- **Holiday packages** are `products` of type `package`. Their category, itinerary, exclusions, price types and departure dates are in `products.details` (see `src/lib/packages.ts`), and `price_from` is the lowest price type. A booking keeps the chosen price types in the item snapshot. Package quotes and enquiries are `enquiries` with `kind` `package` and a `product_id`.
- **SOS numbers** are `sos_countries` (safety notes, shown or hidden), `emergency_contacts` and `embassies`. A check constraint refuses a published number or embassy without its source name, official page and checked date. EW Travel's own support line is the `sos_support` row in `site_settings`.
- **Travel assistant** conversations are not stored; the browser or app sends them with each question. `assistant_requests` keeps one row per question (address, user if logged in, provider) to limit how often one address can ask.
- **Promotions** are counted in the same transaction as the booking, so a use limit holds when two people book at once. `bookings.discount_amount` is already taken off `total_amount`.
- The voucher uses the PDF's built-in Latin fonts. Names in other scripts print as `?`, so the form asks for the name on the passport or IC.

## Website content

- `content_items` holds banners, offers, destinations, reasons, testimonials and articles, one row each, in English and Bahasa Malaysia. One table replaced the five planned ones because the fields are the same.
- `site_settings` holds homepage texts, section order, social links, SEO and the analytics ID. Defaults are in `src/lib/content`.
- Publish and expiry times are Malaysia time in the admin and take effect without a release.
- Uploaded images are in `UPLOADS_DIR`. On a server this must be a disk that survives a new release and is backed up. On a host without such a disk (the Vercel demo site), `FILE_STORAGE=database` keeps the bytes in `stored_files` instead.
- Analytics loads only after the visitor allows it, and never on pages whose address carries a token.

## Tables added with later tasks

| Task | Planned tables |
| --- | --- |
| Hotels (staff-managed) | `hotel_rooms`, `hotel_rates` |
| Mobile app | `push_devices`, `notifications` |

## Corporate accounts, approvals and quotations

The code is in `src/lib/corporate`.

- **Organisations** are created by staff. `organisation_members` joins a customer account to one organisation with one or
  more roles: requester, approver, finance, org_admin. A user belongs to at most one organisation (unique `user_id`).
- **Approval steps** (`approval_steps`) are the organisation's procedure, in order, each decided by a role. When a
  request is sent its steps are copied into `travel_requests.steps`, so changing the procedure never changes a request
  already on its way. No steps means the request is approved when sent.
- **Travel requests** (`TR-`) move: `pending_approval` → `approved` → `quoted` → `booked`, or `rejected` / `cancelled`.
  Each decision is a row in `approvals` (unique per request and step, so a step is decided once). The request row is
  locked while a decision is saved. Nobody decides their own request. Every step keeps its time: `submitted_at`,
  `approvals.decided_at`, `approved_at`, `quoted_at`, `quotation_versions.sent_at`, `quotations.accepted_at`, `booked_at`.
- **Quotations** (`QT-`) come from a travel request or an enquiry. Each change is a new row in `quotation_versions` with its
  lines (`[{ description, quantity, unit_amount }]` in sen) and total; a version is never changed after it is saved,
  and only its `sent_at` is set when it is sent. The PDF is made from the saved version each time. Organisation members
  see sent versions only.
- **Accepting** locks the quotation and, in the same transaction, creates the booking (status pending, one item with
  the quotation lines in its snapshot) with `bookings.organisation_id`, `quotation_id` and `project_reference`. A second
  accept returns the same booking.
- **Tenders** (`TD-`) hold RFQs and tenders with closing time, value, assigned staff, status and result. Their
  documents are `files` rows with `entity_type` `tender_document`, checked like enquiry documents and downloaded by
  staff with `corporate.manage` only.
- **Groups** (`GP-`): `travel_groups` with transfers and itinerary as JSON lists, and `group_members` with the room each
  person sleeps in (people with the same `room` share it), so one table covers the passenger list and room allocation.
- Staff need `corporate.manage` (booking staff, admins). Suppliers are managed with `suppliers.manage` (content
  editors, admins); `suppliers.settings` holds only the adapter name and notes, never keys.
