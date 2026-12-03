---
name: payload-bookings-payments
description: Consultation booking with a server-side slot hold and online payment for Payload CMS 3 and Next.js 16. Enabled gateways are Paymob, Stripe, PayPal, and Tap; Kashier and Fawry are documented but not verified and must not be enabled. Also covers Google Calendar with Google Meet and an ICS confirmation email. Use when adding a bookable service, checkout, payment webhook, slot availability, a booking hold, or a refund after a missed slot.
license: MIT
metadata:
  version: "1.0.0"
---

# Payload bookings and payments

One consultant calendar, paid online before the slot is confirmed. The browser return URL never confirms a booking. A verified webhook does, through a compare-and-set on `pending_payment`.

Do not add `transactionOptions` to `@payloadcms/db-sqlite`. libSQL has no safe concurrent transactions. Uniqueness is a unique index. Confirmation is an atomic `payload.db.updateOne` with `options: { atomic: true }` and a `where` on the expected status (see `booking-model.md`). Do not use Local API `payload.update({ where })` for that check. Money is integer minor units. Never log secrets, raw webhook bodies, or card data.

## Step 1: Choose gateways

Ask before enabling a provider. Record the choice in `PROJECT.md`.

| Gateway | Use when | Settlement the client must confirm | Test mode | Amount sent to the gateway |
| --- | --- | --- | --- | --- |
| Paymob | Egypt cards and wallets (EGP). Regional accounts exist for UAE, KSA, and Oman | Paymob merchant account, payout currency | Secret key prefix and integration id must both be test | Integer minor units (`amount` in cents) |
| Stripe | International cards. Currencies the Stripe account has enabled | Stripe account country and payout currency | `sk_test_` and a test webhook secret | Integer minor units (`unit_amount`) |
| PayPal | Buyer PayPal balance or card, where PayPal supports the currency | PayPal business account | `api-m.sandbox.paypal.com` | Decimal string (`"10.00"`) |
| Tap | Gulf cards (SAR, AED, QAR, KWD, BHD, OMR, and others Tap enables) | Tap merchant and payout currency | Secret key starting `sk_test_` | Major-unit decimal on the charge. The webhook hash uses a fixed number of decimals |

Kashier and Fawry are **not verified** and are not selectable: [references/kashier.md](references/kashier.md) has no published field for the create-session order hash, and [references/fawry.md](references/fawry.md) has no confirmed charge signature order or amount format. They are absent from `PAYMENT_PROVIDERS` and from the provider resolver. Do not enable them, add their env variables, or ship their checkout. Stop and ask if the client requires either one; add the provider back only after its signature is confirmed and a vector is published.

Details, endpoints, and signature field order: [references/paymob.md](references/paymob.md), [references/stripe.md](references/stripe.md), [references/paypal.md](references/paypal.md), [references/tap.md](references/tap.md).

Enable only providers the client has credentials for. One default provider on the form is enough; extra providers are a select list fed by `booking-settings.enabledProviders`.

## Step 2: Data model

Follow [references/booking-model.md](references/booking-model.md). Summary:

1. On `services`, keep `priceMinor` from the `payload-bootstrap` skill. If an existing collection still has major-unit `price`, replace it with `priceMinor` and do not keep both. Keep `currency` and `durationMinutes`.
2. Add global `booking-settings`: IANA timezone, weekly hours, slot length, buffer, minimum lead time, max days ahead, blackout dates, default currency, enabled providers, hold minutes, calendar resource id.
3. Add collection `bookings` with `slotKey` (unique), status union, `publicToken` (status token) and `providerReference` (gateway order reference), `ipHash` (indexed), `idempotencyKey` (unique and indexed), `redirectUrl`, money fields, and provider fields. The three hold fields have admin-only field access; their exact definitions are in the booking-model reference.
4. Add collection `payment-events` with unique `providerEventId`. Store ids, amount, currency, and outcome only.
5. Access follows the matrix in the `payload-auth-rbac` skill. Public create happens only in the route handler, which uses the Local API. `create` on the collection stays closed.
6. Run `pnpm generate:types`.

Currency exponents and `toMinor` / `toMajor` live in that reference. Use them for every gateway. Stripe's current currency guide does not document a three-decimal rounding rule; see the Stripe reference before charging KWD, BHD, OMR, or JOD.

## Step 3: Slots, hold, return page, cron

Follow [references/availability-and-holds.md](references/availability-and-holds.md).

1. `GET /api/bookings/slots` computes slots in the business timezone from settings, confirmed bookings, unexpired holds, and Google Calendar freebusy. `Cache-Control: no-store`. The client uses TanStack Query with `staleTime: 0`.
2. `POST /api/bookings` validates with the shared Zod schema, creates the hold, and returns `{ redirectUrl }`. A unique violation on `slotKey` frees an expired hold once via compare-and-set, then retries once. Any other occupant returns 409.
3. Stripe Checkout `expires_at` must be 30 minutes to 24 hours after creation. When Stripe is enabled, the hold is at least 30 minutes and the Checkout expiry is that same timestamp.
4. `GET /api/bookings/status?token=` is the only status the return page trusts. Poll with `refetchInterval` until a final status, then stop and show a timeout message.
5. `GET /api/cron/expire-holds` flips stale holds to `expired` and tombstones `slotKey`. Hobby cron runs at most once per day. Availability already treats an expired hold as free, so this job is cleanup.

## Step 4: Providers and webhooks

Follow [references/provider-interface.md](references/provider-interface.md). One server-only `PaymentProvider` with an exhaustive `switch`. Each provider file lives in `src/features/payments/providers/`.

Webhook route: `src/app/api/webhooks/<provider>/route.ts`.

1. `await request.text()` before any JSON parse.
2. Verify the signature. Compare with `timingSafeEqual`. A failed check returns 401 and writes nothing.
3. A `failed` or `expired` event returns 200 and writes nothing. A `refunded` event is stored, then compare-and-sets `confirmed` to `refunded`. A `paid` event is stored in `payment-events`. A duplicate `providerEventId` returns 200 with no side effects, except the recovery case in the provider reference.
4. Require the provider, amount, and currency to match the booking. A booking whose `provider` differs from the event's `provider`, or an amount/currency mismatch, moves the booking to `needs_refund` and does not confirm it.
5. Compare-and-set `pending_payment` to `confirmed` with atomic `payload.db.updateOne`. Schedule calendar and email only when that call returns a document (not `null`).
6. A payment for an expired hold confirms only if the slot is still free. Otherwise set `needs_refund` and email admins once.
7. `after()` from `next/server` runs the side effects so the handler can return 200 first.

## Step 5: Calendar, Meet, and email

Follow [references/google-calendar.md](references/google-calendar.md). Ask which Google account type before writing auth.

Send the confirmation through the email helper defined by `payload-integrations`, in `booking.locale`, with an `ics` attachment. Do not add a second email client.

## Step 6: Localization and pages

Pages, not business logic:

- `src/app/(frontend)/[locale]/book/page.tsx`
- `src/app/(frontend)/[locale]/book/return/page.tsx`

API routes stay outside `[locale]`, under `src/app/api/`, so the proxy from the `payload-localization` skill does not rewrite them. Format every visitor-facing date with `Intl.DateTimeFormat` and `timeZone` set to the business timezone. Weekday and hour labels use the page locale. Emails use `booking.locale`, not the webhook's locale.

The booking form uses React Hook Form, `zodResolver`, and `useMutation`. The schema uses `z.email()`, `z.e164()`, `z.iso.datetime()`, and `z.iso.date()`. The route parses the same schema.

## Step 7: Invalidation

`bookings` and `payment-events` are private. Do not register a revalidation hook on them.

`booking-settings` renders on `/book` only. Service pages render `priceMinor` from the service document, so a settings save does not touch them. The service's own publish hook (see the `payload-performance` skill) already regenerates a service page when its price changes.

```ts
import type { GlobalAfterChangeHook } from 'payload'

import { applyRevalidation, localizedPaths } from '@/utilities/revalidation'

export const revalidateBookingSettings: GlobalAfterChangeHook = ({ doc, req }) => {
  if (req.context.disableRevalidate) return doc
  // Regenerates /book for each locale. Service pages do not read this global.
  applyRevalidation(
    { reason: 'booking-settings', paths: localizedPaths('/book'), tags: [] },
    req.payload,
  )
  return doc
}
```

Copy these rows into the `PROJECT.md` invalidation map. Do not add a second `services` row. A price change already rides that collection's publish row. Paths use `<locale>` so the trace spec can expand them. Two locales are shown in the writes column.

| Collection or global | Trigger | Paths (per locale) | Tags | Writes per save |
| --- | --- | --- | --- | --- |
| bookings | any | none | none | 0 |
| payment-events | any | none | none | 0 |
| booking-settings | update | /<locale>/book | none | 1 x locales |

Batch seed writes pass `context: { disableRevalidate: true }`.

## Environment variables

Add the names the enabled providers need to `.env.example`. Leave values empty. Real values stay in `.env` and the host dashboard.

```bash
CRON_SECRET=
PAYMOB_SECRET_KEY=
PAYMOB_PUBLIC_KEY=
PAYMOB_HMAC_SECRET=
PAYMOB_INTEGRATION_IDS=
PAYMOB_API_BASE=
PAYMOB_CHECKOUT_BASE=
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
PAYPAL_CLIENT_ID=
PAYPAL_CLIENT_SECRET=
PAYPAL_WEBHOOK_ID=
PAYPAL_MODE=sandbox
TAP_SECRET_KEY=
GOOGLE_AUTH_MODE=service-account
GOOGLE_CALENDAR_AUTH_MODE=oauth
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
GOOGLE_OAUTH_REFRESH_TOKEN=
GOOGLE_CALENDAR_OAUTH_CLIENT_ID=
GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET=
GOOGLE_CALENDAR_OAUTH_REFRESH_TOKEN=
GOOGLE_CLIENT_EMAIL=
GOOGLE_PRIVATE_KEY=
GOOGLE_CALENDAR_CLIENT_EMAIL=
GOOGLE_CALENDAR_PRIVATE_KEY=
GOOGLE_CALENDAR_OWNER_EMAIL=
GOOGLE_CALENDAR_ID=
```

Kashier and Fawry variables are deliberately absent: those providers are not verified. Do not add their variables until a provider is verified and enabled.

`PAYMOB_INTEGRATION_IDS` is a comma-separated list of integration ids whose mode matches the secret key. `GOOGLE_AUTH_MODE` is `service-account` or `oauth` for Sheets, Drive, and Search Console. `GOOGLE_CALENDAR_AUTH_MODE` is the same pair of values and is independent: a site can use a service account for the sheet and OAuth for a personal calendar, or the other way around. Fill only the credential pair for the mode you chose. Calendar override variables stay empty when calendar uses the same account as Sheets. `GOOGLE_CLIENT_EMAIL` and `GOOGLE_PRIVATE_KEY` are the same names as in the `payload-integrations` skill.

Retention and erasure for `bookings` and `payment-events` follow `payload-forms-crm` Step 6 and its retention reference. Record periods in `PROJECT.md` before the privacy page states them.

## Stop and ask

Stop and write the question under `## Questions` in `PROJECT.md` when any of these is missing:

- Which providers and currencies, and the settlement currency of each merchant account
- Prices, duration, timezone, weekly hours, lead time, blackout dates, and hold minutes
- API keys, webhook secrets, and sandbox versus live
- Google account type: personal Gmail or Workspace
- Refund policy text (the public policy page belongs to `payload-legal-trust`)
- A Stripe, PayPal, or Tap currency the account cannot charge

## Diagnosis

| Symptom | Cause | Fix |
| --- | --- | --- |
| Two bookings for one slot | `slotKey` not unique, or the retry freed a live hold | Hold reference |
| Webhook 401 for a real payment | Field order, amount formatting, or raw body re-serialized | That provider's reference |
| Booking stays `pending_payment` after payment | Return URL was trusted, or the webhook is not the server notification | Status poll and webhook route |
| Second email or second Meet link | Side effects ran when the atomic compare-and-set returned `null`, or Local API `payload.update({ where })` was used instead | `booking-model.md` Compare-and-set |
| Slot still blocked after the hold | Query treats `holdExpiresAt` in the past as busy | Availability reference |
| Cron deploy fails on Hobby | Schedule runs more than once per day | Daily expression only |
| Stripe session create rejected | `expires_at` under 30 minutes or over 24 hours | Stripe reference |

## Done when

- [ ] `pnpm generate:types` succeeds with `bookings`, `payment-events`, and `booking-settings`; the generated `bookings` type includes `ipHash`, `idempotencyKey`, `redirectUrl`, and `providerReference`
- [ ] A failed Turnstile check returns a translated error and creates no booking and no checkout session
- [ ] The booking widget renders `action: 'booking_hold'`, the route verifies that same action, and a `lead_submit` token from the lead form is rejected
- [ ] Repeated hold requests from one IP reach the per-IP limit, return a translated error, and create no further booking or gateway session
- [ ] A repeated `Idempotency-Key` returns the stored `redirectUrl` without a second hold or gateway session
- [ ] The raw client IP is never stored or logged; only the salted hash is kept
- [ ] Two browsers posting the same slot: one hold, one 409, and one `bookings` row with that `slotKey`
- [ ] Replaying one verified webhook confirms once: one `payment-events` row, one confirmation email, one calendar event
- [ ] Compare-and-set uses `payload.db.updateOne` with `options: { atomic: true }`; `tests/int/booking-cas.int.spec.ts` passes when bookings are enabled
- [ ] A tampered signature returns 401 or 400 and does not change `bookings` or `payment-events`
- [ ] After `holdExpiresAt`, that slot is offered again before the cron runs
- [ ] The return page reaches `confirmed` only after the webhook, not from gateway query parameters
- [ ] The return URL sent to every gateway has `ref` but no `token`; the return page reads the token from the short-lived httpOnly cookie and ignores an injected `token` query parameter; a replayed `Idempotency-Key` also sets the return cookie
- [ ] A sandbox payment completes for each enabled provider
- [ ] Saving `booking-settings` logs `revalidate (booking-settings)` with only the localized `/book` paths
- [ ] Saving a booking or a payment event logs no `revalidate` line
- [ ] Retention periods for bookings and payment-events are in `PROJECT.md` and covered by the `payload-forms-crm` retention-purge cron or erasure runbook
