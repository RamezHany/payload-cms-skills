# Availability, holds, return page, and cron

Files:

- `src/features/booking/schema.ts`
- `src/features/booking/server/slots.ts` (`import 'server-only'` at the top)
- `src/features/booking/queries.ts`
- `src/features/booking/components/BookingForm.tsx`
- `src/app/api/bookings/slots/route.ts`
- `src/app/api/bookings/route.ts`
- `src/app/api/bookings/status/route.ts`
- `src/app/api/cron/expire-holds/route.ts`
- `src/app/(frontend)/[locale]/book/page.tsx`
- `src/app/(frontend)/[locale]/book/return/page.tsx`

The page files fetch or compose. Slot math and payment calls stay in `src/features`.

## Timezone

Store `startsAt` and `endsAt` as UTC ISO strings. Interpret weekly hours and blackout dates in `booking-settings.timezone`.

`new Date('2026-01-15T09:00:00')` is the server's local zone. Do not use it. Convert a business wall time with this offset correction (apply it twice so a DST gap is resolved):

```ts
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant)
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value)
  let hour = pick('hour')
  if (hour === 24) hour = 0
  const asUtc = Date.UTC(pick('year'), pick('month') - 1, pick('day'), hour, pick('minute'), pick('second'))
  return asUtc - instant.getTime()
}

export function zonedTimeToUtc(isoDate: string, isoTime: string, timeZone: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  const [hour, minute, second = 0] = isoTime.split(':').map(Number)
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  const corrected = new Date(utcGuess.getTime() - zoneOffsetMs(utcGuess, timeZone))
  return new Date(utcGuess.getTime() - zoneOffsetMs(corrected, timeZone))
}
```

Today's date in the business zone is `new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())`, which yields `YYYY-MM-DD`.

Visitor-facing labels:

```ts
new Intl.DateTimeFormat(locale, {
  timeZone: settings.timezone,
  dateStyle: 'medium',
  timeStyle: 'short',
})
```

`locale` is the route locale on the page, and `booking.locale` in email.

## Slot route

`GET /api/bookings/slots?serviceId=&date=`

1. Parse `date` with `z.iso.date()` and `serviceId` as a positive integer.
2. Load the published service and `booking-settings` with `depth: 0`. No `unstable_cache` and no `'use cache'`.
3. Respond `503` if Google freebusy fails. Do not show slots when the calendar is unknown.
4. Respond with `Cache-Control: no-store`.

A slot starting at business time `T` is returned only when all of these hold:

1. `date` is not in `blackoutDates`.
2. `date` is today or later in the business zone, and not after today plus `maxDaysAhead`.
3. The weekday matches a `weeklyHours` row, and `T + durationMinutes` ends at or before that row's `end`.
4. `T` is on the `slotLengthMinutes` grid from that row's `start`.
5. `T` is at or after now plus `minLeadMinutes`.
6. The range `[T, T + durationMinutes + bufferMinutes)` does not overlap a taken range.

Taken ranges:

- `status === 'confirmed'`: `[startsAt, endsAt + buffer)`
- `status === 'pending_payment'` and `holdExpiresAt > now`: `[startsAt, endsAt + buffer)`
- `pending_payment` whose `holdExpiresAt` is in the past: free, even while status is still `pending_payment`
- `expired`, `cancelled`, `needs_refund`, `refunded`: free

Query bookings for that resource whose `startsAt` is inside the day's UTC bounds. Filter the hold expiry in code so a past `holdExpiresAt` is not treated as busy. Also subtract freebusy ranges from [google-calendar.md](google-calendar.md), each extended by `bufferMinutes` after `end`.

The client query key is `bookingKeys.slots(serviceId, date)`. Set `staleTime: 0` on this query. The shared `QueryProvider` default of 60 seconds is too long for inventory.

## Hold

`POST /api/bookings` body, parsed with the same schema on the server. The request also carries a Turnstile token in the body and an `Idempotency-Key` header (a client-generated UUID).

Guard this public route before any hold or gateway session is created. Reuse `verifyTurnstile` from the `payload-integrations` skill and the `clientIp`, `hashIp`, and per-IP limiter pattern from the `payload-forms-crm` skill. Hash the IP with SHA-256 and `LEAD_IP_HASH_SALT`; never store or log the raw IP. If the salt or the Turnstile secret is missing, refuse the request.

Define one action in `src/features/booking/schema.ts`: `export const BOOKING_TURNSTILE_ACTION = 'booking_hold'`. Import it in both the route and the widget. Do not use the lead form's `lead_submit` action. In `src/features/booking/components/BookingForm.tsx`, render the widget with that action:

```tsx
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useRef } from 'react'

import { BOOKING_TURNSTILE_ACTION } from '../schema'

const turnstile = useRef<TurnstileInstance>(null)
const turnstileToken = useRef('')

<Turnstile
  ref={turnstile}
  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''}
  options={{ action: BOOKING_TURNSTILE_ACTION, theme: 'auto' }}
  onSuccess={(token) => { turnstileToken.current = token }}
  onExpire={() => { turnstileToken.current = '' }}
  onError={() => { turnstileToken.current = '' }}
/>
```

Call `turnstile.current?.reset()` and clear `turnstileToken.current` after every submit so the next hold gets a new token. The action is part of the token: a lead-form token must never verify on the booking route.

```ts
import { PAYMENT_PROVIDERS } from '@/features/payments/provider-names'

const bookingRequestSchema = z.object({
  serviceId: z.number().int().positive(),
  startsAt: z.iso.datetime(),
  customerName: z.string().trim().min(2).max(120),
  email: z.email(),
  phone: z.e164(),
  locale: z.enum(locales),
  provider: z.enum(PAYMENT_PROVIDERS),
  turnstileToken: z.string().min(1).max(2048),
})
```

`locales` comes from `src/i18n/locales.ts`. Ignore any amount, currency, or price in the body.

1. Read the client IP with `clientIp` and hash it with `hashIp`. If either returns null, return 503 `{ error: 'unavailable' }`.
2. Apply a per-IP rate limit: count bookings with the same salted hash created inside a short window through the Local API (`overrideAccess: true`). When the count reaches the limit, return 429 `{ error: 'rate_limited' }` with a translated error, and do not create a booking or a checkout session.
3. Verify the token with `verifyTurnstile(turnstileToken, ip, BOOKING_TURNSTILE_ACTION)`. The third argument must equal the widget's `options.action`; omitting it defaults to `lead_submit` and rejects real booking tokens. On failure return 400 `{ error: 'verification_failed' }` with a translated message. Do not create a booking or a checkout session.
4. Require the `Idempotency-Key` header. Look up a booking with `payload.find({ collection: 'bookings', where: { idempotencyKey: { equals: key } }, depth: 0, overrideAccess: true })` (Local API, explicit bypass). When one exists, set the same httpOnly `booking_return` cookie to that booking's `publicToken` (`Path=/`, `SameSite=lax`, `Secure` in production, `Max-Age` no longer than the remaining hold) before returning `{ redirectUrl }`; do not create a second hold or gateway session. Reject a missing key with 400. The `idempotencyKey` field must exist and be unique, or this query fails and the replay creates a second booking.
5. Re-run the slot check for `startsAt`. If it is not available, return 409 `{ error: 'slot_taken' }`.
6. Require `provider` to be in `enabledProviders`.
7. Copy `amountMinor` and `currency` from the service.
8. Set `publicToken` and `providerReference` from two separate `randomBytes(32).toString('base64url')` calls. Keep `publicToken` for the status route and the short-lived `booking_return` cookie only; never put it in the URL sent to a gateway. Send `providerReference` to the gateway and to Google.
9. Set `slotKey` to `` `${resource}:${new Date(startsAt).toISOString()}` ``.
10. Compute one expiry before the create, not inside the provider: `const holdMs = Math.min(Math.max(holdMinutes, 31), 24 * 60) * 60 * 1000` and `const expiresAt = Math.floor((Date.now() + holdMs) / 1000)`. The floor is 31 minutes, one above Stripe's 30-minute minimum, so create and network latency cannot push `expires_at` under the limit. Store `holdExpiresAt` as `new Date(expiresAt * 1000).toISOString()` — the same instant.
11. `payload.create` the booking with `status: 'pending_payment'`, `ipHash`, and `idempotencyKey` from the header. Those fields are defined in `booking-model.md`.
12. Call `createCheckout` and pass that same instant (the created booking carries `holdExpiresAt`; providers must derive `expires_at` from it, never from a fresh `Date.now()`). Save `providerRef` and `redirectUrl` on the booking. Set the httpOnly `booking_return` cookie to `publicToken` on the route response before redirecting, with `Path=/`, `SameSite=lax`, `Secure` in production, and `Max-Age` no longer than the hold. Return `{ redirectUrl }` from the token-free return URL. A replay reads that saved URL from step 4.

The limit runs before Turnstile, as in the `payload-forms-crm` lead action, so a client that is already at the limit gets 429 without a `siteverify` call. The limiter counts only `bookings` rows created with that hash in the window: a rejected Turnstile attempt creates no booking and does not increase the count. It bounds created holds, not failed-token attempts; each failed attempt still costs one `siteverify` call, and Cloudflare-side Turnstile protection is the only bound on those attempts. Do not claim the limiter stops an invalid-token flood, and do not create a placeholder booking just to increment it.

If create throws, `find` by `slotKey`. When no row exists, return 500 and stop. When a row exists:

1. If it is `pending_payment` and `holdExpiresAt` is in the past, compare-and-set it to `expired` with `slotKey: expired:${id}` through atomic `payload.db.updateOne` (`options: { atomic: true }`) and a `where` including that id, `status === pending_payment`, and `holdExpiresAt < now`. Store that result in a distinct variable, for example `freed`; never reuse the `find` result here.
2. If the compare-and-set in step 1 returned a document (`freed` is not `null`), retry the create once. In every other case return 409. Do not retry again. A confirmed occupant never frees a row, so it returns a clean 409.

The hold-guard verification checks are in the `Done when` list of the skill, not here.

### Hold length

| Provider | Rule |
| --- | --- |
| Stripe | Checkout `expires_at` must be at least 30 minutes and at most 24 hours after creation (Checkout Sessions API). The route computes one `expiresAt` with a 31-minute floor: `min(max(holdMinutes, 31), 1440)` minutes. Set `holdExpiresAt` and `expires_at` to that same instant, computed before the create |
| Paymob | The client secret expires one hour after the intention (Paymob Pixel docs). `holdMinutes` must be 60 or less |
| Kashier (not verified) | Set the session `expireAt` to `holdExpiresAt` |
| Fawry (not verified) | Card 3DS uses `holdMinutes`. Pay at Fawry kiosk payment needs a hold as long as the reference lifetime |
| PayPal | The approval link can outlive a short hold. Read the sandbox order for its expiry. A capture after the hold uses the late-payment path |
| Tap | `holdMinutes` |

Default `holdMinutes` is 30, but the route floors the effective hold at 31 minutes so a Stripe-enabled site never sits exactly on the 30-minute boundary. There is one clock: the `expiresAt` computed in the route before `payload.create`.

## Late payment

When a verified paid event arrives and the booking is not `pending_payment` with a live hold:

1. If status is already `confirmed`, return 200 and stop.
2. If status is `expired`, or `pending_payment` with `holdExpiresAt` in the past: search for another booking on the same resource and `startsAt` that is `confirmed`, or `pending_payment` with a future `holdExpiresAt`.
3. When none exists, compare-and-set this booking from `expired` or `pending_payment` to `confirmed` and set `slotKey` back to `` `${resource}:${startsAt ISO}` ``.
4. If that update throws a unique violation or matches zero documents, compare-and-set to `needs_refund` and email admins once.
5. Calendar and customer email run only when the confirming atomic update returns a document.

## Return page

`/{locale}/book/return` reads the `publicToken` from the httpOnly `booking_return` cookie on the server and passes it to the client poller. It ignores a `token` query parameter: browsers arrive from a gateway with gateway query strings, and the token must not travel through them. A missing or expired cookie shows a generic session-expired message and does not poll. The client polls `GET /api/bookings/status?token=`; that request stays on our own origin. The handler looks up `publicToken` and returns `status`, `startsAt`, `endsAt`, the service title, `amountMinor`, `currency`, and `meetUrl` only when status is `confirmed`. Unknown token: 404. `Cache-Control: no-store`.

```ts
refetchInterval: (query) => {
  const status = query.state.data?.status
  if (!status || status === 'pending_payment') return 2000
  return false
}
```

Stop polling after two minutes and show that the payment is still processing and the confirmation will arrive by email. Discard gateway query parameters (`hmac`, `success`, `paymentStatus`, `tap_id`, PayPal tokens). They are not a payment result.

Final statuses are `confirmed`, `expired`, `cancelled`, `needs_refund`, and `refunded`.

## Cron

`vercel.json`:

```json
{
  "crons": [{ "path": "/api/cron/expire-holds", "schedule": "0 3 * * *" }]
}
```

Hobby cron jobs run at most once per day, at any time inside that hour. A more frequent expression fails deployment. If the project has migrated to Vercel Schedules, keep one daily path schedule with `requestMethod: "GET"` and the same check. Do not schedule this cleanup more often than daily on Hobby.

```ts
import { timingSafeEqualString } from '@/features/payments/verify'
import { expireStaleHolds } from '@/features/booking/server/expire-holds'

export const maxDuration = 60

export async function GET(request: Request): Promise<Response> {
  const expected = process.env.CRON_SECRET
  const header = request.headers.get('authorization') ?? ''
  if (!expected || !timingSafeEqualString(header, `Bearer ${expected}`)) {
    return new Response('Unauthorized', { status: 401 })
  }
  const expired = await expireStaleHolds()
  return Response.json({ ok: true, expired })
}
```

`expireStaleHolds` is in `src/features/booking/server/expire-holds.ts`. A missing `CRON_SECRET` returns 401. The query is safe to run twice.

```ts
import 'server-only'

import { getPayloadClient } from '@/lib/payload'

export async function expireStaleHolds(): Promise<number> {
  const payload = await getPayloadClient()
  const now = new Date().toISOString()
  const stale = await payload.find({
    collection: 'bookings',
    where: {
      and: [
        { status: { equals: 'pending_payment' } },
        { holdExpiresAt: { less_than: now } },
      ],
    },
    depth: 0,
    limit: 100,
    pagination: false,
  })

  let expired = 0
  for (const booking of stale.docs) {
    const updated = await payload.db.updateOne({
      collection: 'bookings',
      where: {
        and: [
          { id: { equals: booking.id } },
          { status: { equals: 'pending_payment' } },
          { holdExpiresAt: { less_than: now } },
        ],
      },
      data: { status: 'expired', slotKey: `expired:${booking.id}` },
      options: { atomic: true },
    })
    if (updated) expired += 1
  }
  return expired
}
```
