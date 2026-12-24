# Test results

These tests run the website, staff admin and app in a real browser against a local copy of the site. Payments go to a local stand-in for Stripe, and flights, hotels and activities go to the test suppliers. No real money moves and no real supplier is called.

## Results

| Area | Result | What was checked |
|---|---|---|
| Booking | Pass | Form errors, live total, price change while the form is open, booking reference, separate booking, payment and supplier statuses, same form sent twice makes one booking, staff booking for a customer, a customer cannot open another customer's booking |
| Payment | Pass | Deposit and full payment, card, FPX and GrabPay, FPX waiting then paid or failed, customer leaves the payment page, Stripe too slow, Stripe refuses, a forged webhook is refused, the same webhook twice changes nothing, a lost webhook is found by the scheduled check, a booking cannot be paid twice, demo payment page |
| Refund | Pass | Full and partial refund through Stripe, bank transfer refund, cannot refund more than was paid, two refunds at the same moment make one, refund shown as Processing then Refunded, refund email, staff without the refund permission cannot refund |
| Cancellation | Pass | Free cancellation, paid booking cancelled with a refund promised, cancelled booking's payment page is closed, voucher removed after cancelling, cancellation email |
| Supplier failure | Pass | Airline refuses: customer told and no ticket issued, hotel refuses: booking stays unconfirmed and staff see the failed item, manual supplier waits for staff, report shows ticketed and refused |
| SOS offline | Pass | App shows saved numbers with no network, 999 always listed, numbers follow the trip country, public SOS page works without login, numbers cannot be published without a source |
| Staff access | Pass | Staff login, booking staff cannot edit SOS or refund, staff cannot book on the customer checkout, staff cannot mark a flight issued by hand, signed-out users are sent to login |
| Passport and document security | Pass | Passport required for international trips and must last 6 months after the trip, passport number never in emails or logs, staff see a masked passport only, files checked by content, customers cannot download staff files, e-tickets need login |
| Backups | Not tested | Backups are set up on the live server and database, which are not ready yet. To be tested after the move to the live server |

## Other areas tested

| Area | Result |
|---|---|
| Flights search and booking | Pass |
| Hotels search and booking | Pass |
| Holiday packages | Pass |
| Corporate and group enquiries | Pass |
| Homepage content and articles | Pass |
| Travel assistant on the website and in the app | Pass |
| Mobile app screens | Pass |

## How to run the tests

The test scripts are kept outside the project. Each one starts from a running local site with these settings:

- `STRIPE_SECRET_KEY`, `STRIPE_API_URL` and `STRIPE_WEBHOOK_SECRET` pointing at the local Stripe stand-in, with `ALLOW_TEST_GATEWAY=true` and `STRIPE_TIMEOUT_MS=3000`
- `ALLOW_TEST_FLIGHTS=true`, `ALLOW_TEST_HOTELS=true` and `ALLOW_TEST_SUPPLIER=true`
- `ALLOW_CONSOLE_MAIL=true`, so emails are written to the server log
- `CORPORATE_EMAIL` set, for the corporate enquiry test

The tests not covered here need the real services: live Stripe after approval, the real suppliers, and the email service.
