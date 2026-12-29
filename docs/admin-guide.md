# EW Travel staff admin guide

The staff admin is at `/admin` on the website. Log in with your staff email and password. Each person sees only the
parts of the admin their role allows.

## Roles

| Role | What it can do |
| --- | --- |
| Super admin | Everything, including giving or removing any role |
| Admin | Everything except the super admin role |
| Booking staff | Bookings, cancellation and change requests, quotation requests, organisations, travel requests, quotations, RFQ and tenders, groups, payments (view) |
| Finance | Payments, refunds, the audit log and sales reports |
| Content editor | Products, holiday packages, suppliers, promotions, homepage content and SOS numbers |
| Customer support | Looks up customers, bookings and payments. Read only |

A super admin adds staff under Staff, Add staff, and gives roles under Roles. Every change staff make is written to
the Audit log with who made it and when.

## Bookings

Bookings lists every booking, newest first. Search by reference, name or email, or filter by status.

A booking has three separate states:

- **Booking status**: Waiting for confirmation, Confirmed, Completed, Cancelled or Failed.
- **Payment status**: Not paid, Deposit paid, Paid, Partly refunded or Refunded.
- **Item status**, for each flight, hotel or package in the booking: Not sent to supplier, Requested from supplier,
  Confirmed, Issued, Failed or Cancelled.

Open a booking to:

- **Send to supplier**, for bookings that go to a supplier by API.
- **Change an item's status**, for suppliers handled by hand: set Confirmed when the supplier confirms, and Issued when
  the ticket or voucher exists.
- **Cancel booking**, **Mark as failed**, **Mark as completed** or **Open again**. The customer is emailed.
- **Refund** a payment (Finance): through the payment gateway, or record a bank transfer already made, with its
  reference. A refund can never be more than what is left of the payment.

New booking creates a booking for a customer who calls or visits the office.

## Requests

Requests lists cancellation and change requests sent by customers from their booking page. Open one, write a reply or
note, and set it to In progress, Approved, Rejected or Closed. Approving a cancellation does not cancel the booking by
itself: cancel the booking and refund the payment from the booking page.

Hotel bookings with free cancellation are cancelled by the customer directly while the free period lasts.

## Quotation requests

Corporate and government requests from the Corporate travel page, and quote or enquiry requests for holiday packages,
arrive here with a reference starting `QR-`. The customer receives the reference by email straight away. Open a
request to read it, download the attached documents, set its status (New, In progress, Quoted, Closed) and keep a
staff note. Make a quotation opens a quotation for the request (see Quotations).

## Organisations

Companies, government bodies and institutions with their own accounts. Add an organisation, then add its people by
work email and give each one or more roles:

- **Requesting officer** sends travel requests.
- **Approving officer** and **Finance officer** decide approval steps.
- **Organisation admin** sends requests and accepts quotations.

Someone without an EW Travel account gets one, with an email to set a password (the link works for 3 days). A person
belongs to one organisation. A staff email cannot be added.

**Approval steps** follow the organisation's own procedure: up to 5 steps in order, each decided by an approving or a
finance officer. With no steps, a request is approved as soon as it is sent. Changing the steps affects new requests
only. Nobody approves their own request.

The organisation's people use **My organisation** (`/account/organisation`) on the website to send requests, approve
them, see and download quotations, accept or decline them, and see their group trips.

## Travel requests

Requests sent by organisation officers, with a reference starting `TR-`. The list opens on requests that are approved
and ready for a quotation. Each request shows its approval steps and a history with the time of every step: sent, each
approval, each quotation version sent, the acceptance and the booking.

## Quotations

A quotation (`QT-`) starts from an approved travel request or a quotation request. Write one line per item:
`description | quantity | unit price`, for example `Return flights KUL-NRT | 12 | 2450.00`. Add a validity date and
notes; the total is worked out for you.

- A quotation is a draft until you press **Send**. An organisation sees it in its account and gets an email. For a
  quotation request from the website, download the PDF and attach it to your reply.
- To change prices or items, save a **new version**. Earlier versions stay exactly as they were sent, and every
  version has its own PDF.
- The organisation accepts the newest sent version online. When a customer accepts by email or letter, record it with
  **Accept and make the booking** and say how they accepted.
- Accepting makes the booking straight away, with the organisation and its project reference. It appears in Bookings
  and in the officer's My bookings.
- **Mark as declined** closes the quotation; the request goes back to waiting for a quotation.

## RFQ and tenders

Requests for quotation and tenders EW Travel answers (`TD-`): who issued it, their reference, the closing date and
time, the estimated value, the staff member assigned and the documents. Open records are sorted by closing date, and
those closing within 3 days are marked. Set the status as it moves: Preparing, Submitted, then Won, Lost or Withdrawn.
Won and lost need the result, such as the award or the reason.

## Groups and delegations

A group trip (`GP-`) holds the passenger list, rooms, transfers and the day-by-day plan. Paste lists straight from a
spreadsheet, one row per line, with columns split by `|` or a tab:

- Passengers: `name | role | phone | email | room | room type | notes`. People with the same room share it.
- Transfers: `date | time | from | to | vehicle | note`.
- Itinerary: `date | title | details`.

Download the group sheet (PDF) for the leader and the ground team, or the passenger list (CSV). A group linked to an
organisation also shows in that organisation's account.

## Suppliers

Every supplier EW Travel buys from, with how it is connected: manual (staff confirm each booking), online (bookings go
to the supplier's system through its adapter) or affiliate (the customer books on the supplier's site). Keep the
contact person and notes such as terms and commission here. API keys are server settings and never go in the admin.
A stopped supplier's products cannot be booked.

## Payments

Payments lists every payment with its state. Check with Stripe asks the gateway for the latest state of a payment that
stays open. Refunds are made from the booking page.

## Products and holiday packages

Products holds the flights, hotels, packages, activities and transport sold on the site. Only Published products are
shown to customers.

For a holiday package, fill in:

- Category, destination, days and nights.
- Itinerary: one day per block, separated by an empty line. The first line of a block is the day's title.
- What is included and what is not, one per line.
- Price types, one per line, as `Label | price`, for example `Adult, twin sharing | 2490.00`.
- Departure dates, one per line, or leave empty for any date.
- How customers book: Book now (with the deposit percentage and the days before travel the balance is due), Request a
  quote, or Enquire.

## Promotions

Promotions are codes customers type at checkout: a percentage or an amount off, for one product type or all, with
first and last days, an optional minimum total and an optional use limit. Stop a code at any time.

## Homepage content

Offers, destinations and reasons to book, in English and Bahasa Malaysia, each with
optional publish and expiry times. Preview shows the homepage as it will look. Texts, sections, social links, SEO and
the analytics ID are under Texts, sections, social, SEO and analytics.

## SOS numbers

SOS numbers holds the emergency numbers, Malaysian embassies and safety notes shown on the SOS page and in the app.

- A number or embassy is shown to the public only when it is published, and it can only be published with the name of
  the official source, the official page's address and the day it was checked.
- Check every number on its official page before publishing it. Never publish a number from memory or from an
  unofficial site.
- Numbers checked more than a year ago are marked Check again. Open the official page, check the number, and change
  the Checked on day.
- A country appears on the SOS page only when Show this country is ticked and it has at least one published number.
- EW Travel support line: the phone, WhatsApp, email and hours shown apart from the official services.

## Customers and staff

Customers and Staff list the accounts. Open one to see its details, bookings and status, and to suspend or reactivate
it (with the right role).

## Reports

Flight sales shows, for a chosen period, paid and unpaid flight bookings, sales, promotion discounts, tickets issued,
paid bookings waiting for tickets, airline refusals and cancellations.
