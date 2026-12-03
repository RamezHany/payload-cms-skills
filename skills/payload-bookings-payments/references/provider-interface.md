# Payment provider interface

Files, all starting with `import 'server-only'` except `provider-names.ts`, which is client-safe: the booking Zod schema and the settings select import the one provider list from it, so neither duplicates the names or imports server code:

- `src/features/payments/provider-names.ts` (client-safe: no `server-only`)
- `src/features/payments/types.ts`
- `src/features/payments/verify.ts` (the string compare)
- `src/features/payments/get-provider.ts`
- `src/features/payments/providers/<name>.ts`
- `src/features/payments/fulfill.ts` (calendar plus email, called from `after`)
- `src/app/api/webhooks/<provider>/route.ts`

## Types

`src/features/payments/provider-names.ts` holds the one client-safe list. The Zod enum in the hold reference and the `enabledProviders` select options in the booking model both derive from it. Kashier and Fawry are not in this list: their reference files describe unverified signature details, and the resolver has no case for them. Do not add either name until its signature is confirmed, a vector is published, and its provider file is verified.

```ts
// src/features/payments/provider-names.ts (client-safe, no server-only)
export const PAYMENT_PROVIDERS = ['paymob', 'stripe', 'paypal', 'tap'] as const
export type PaymentProviderName = (typeof PAYMENT_PROVIDERS)[number]
```

`src/features/payments/types.ts`:

```ts
import 'server-only'

import type { Booking, Service } from '@/payload-types'
import type { PaymentProviderName } from './provider-names'

export type CheckoutBooking = Booking & { service: Service | number }

export type CheckoutResult = {
  redirectUrl: string
  providerRef: string
}

export type NormalizedPaymentEvent = {
  provider: PaymentProviderName
  providerEventId: string
  providerRef: string
  // The providerReference (merchant order reference). Stable across capture and retries.
  merchantReference: string
  // The gateway order id, kept separate so providerRef is never overwritten.
  orderRef?: string
  kind: 'paid' | 'failed' | 'expired' | 'refunded'
  amountMinor: number
  currency: string
}

export type PaymentProvider = {
  createCheckout: (booking: CheckoutBooking, returnUrl: string) => Promise<CheckoutResult>
  verifyWebhook: (request: Request, rawBody: string) => Promise<NormalizedPaymentEvent | null>
}
```

`verifyWebhook` returns `null` when the signature is missing or wrong. It does not throw for a bad signature.

Every provider sets `merchantReference` to the `providerReference` (the merchant order reference) it receives. `findBooking(payload, event)` matches on `merchantReference` first and falls back to `providerRef` second, so a provider that later changes `providerRef` (for example PayPal storing a capture id) still resolves the booking. Keep the gateway order id in `orderRef`; do not overwrite `providerRef` to store it. The provider references name the field that carries the `providerReference` for each gateway.

```ts
import { paymob } from './providers/paymob'
import { paypal } from './providers/paypal'
import { stripe } from './providers/stripe'
import { tap } from './providers/tap'

export function getProvider(name: PaymentProviderName): PaymentProvider {
  switch (name) {
    case 'paymob':
      return paymob
    case 'stripe':
      return stripe
    case 'paypal':
      return paypal
    case 'tap':
      return tap
    default: {
      const unhandled: never = name
      throw new Error(`Unhandled provider: ${String(unhandled)}`)
    }
  }
}
```

Imports stay at the top of the module. Every provider module must be safe to import with none of its credentials set: no module-level client construction and no module-level key checks. Only a call to `createCheckout` or `verifyWebhook` may throw for a missing key. Static imports are safe under that rule, and a site that enables one gateway never loads another gateway's secrets.

## Constant-time compare

```ts
import { timingSafeEqual } from 'node:crypto'

export function timingSafeEqualString(left: string, right: string): boolean {
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
```

Lowercase hex digests before comparing. `timingSafeEqual` throws when the lengths differ, so the length check comes first.

Stripe is the exception: call `stripe.webhooks.constructEvent` and do not reimplement its HMAC. The SDK compares the signature in constant time and returns 400 on failure (Stripe's documented status for a bad signature).

## Webhook handler

One route per provider. Do not share a route that parses JSON before the verifier runs.

```ts
import { after } from 'next/server'

export async function POST(request: Request) {
  const rawBody = await request.text()
  const event = await provider.verifyWebhook(request, rawBody)
  if (!event) return new Response('Invalid signature', { status: 401 })

  // A failed or expired checkout leaves the hold. The slot frees itself when holdExpiresAt passes.
  if (event.kind === 'failed' || event.kind === 'expired') return new Response('ok', { status: 200 })

  const payload = await getPayloadClient()
  const inserted = await insertPaymentEvent(payload, event)
  if (inserted === 'duplicate-done') return new Response('ok', { status: 200 })

  const booking = await findBooking(payload, event)
  if (!booking) return new Response('ok', { status: 200 })

  // A verified event for a different gateway must not change this booking,
  // including a refund. Check this before any compare-and-set.
  if (booking.provider !== event.provider) {
    await markNeedsRefund(payload, booking.id)
    return new Response('ok', { status: 200 })
  }

  if (event.kind === 'refunded') {
    await markRefunded(payload, event)
    return new Response('ok', { status: 200 })
  }

  if (booking.amountMinor !== event.amountMinor || booking.currency !== event.currency.toUpperCase()) {
    await markNeedsRefund(payload, booking.id)
    return new Response('ok', { status: 200 })
  }

  const confirmed = await confirmIfPending(payload, booking, event.providerRef)
  if (confirmed) {
    after(async () => {
      await fulfillBooking(confirmed.id)
    })
  } else {
    await resolveLatePayment(payload, booking, event)
  }

  return new Response('ok', { status: 200 })
}
```

`fulfillBooking` creates the calendar event and sends the email. It returns immediately when `calendarEventId` is already set, so a recovery retry cannot send a second email.

Log the booking id, provider, `providerEventId`, and whether the compare-and-set changed a row. Do not log `rawBody`, the signature header, or the provider secret.

Reject a cross-provider match before any booking write, including `markRefunded`: when `booking.provider !== event.provider`, the verified event belongs to a different gateway. Move that booking to `needs_refund` and return 200 without confirming or refunding it, exactly as an amount mismatch does. A Tap-signed event must not confirm or refund a Stripe booking.

### Idempotency

1. Create `payment-events` with `outcome: 'received'` and ``providerEventId: `${event.provider}:${event.providerEventId}` ``. The field is `unique: true`, so the second delivery of the same event raises the violation that step 2 handles.
2. On a unique violation, load the existing row. If `outcome` is anything other than `received`, return 200 and stop.
3. If `outcome` is still `received` and the booking is still `pending_payment`, continue at the compare-and-set. This covers a crash after the insert. Side effects still run only when the atomic compare-and-set returns a document (not `null`).
4. After the booking update, set the event `outcome` to `confirmed`, `needs_refund`, `amount_mismatch`, or `ignored`.

A second delivery of a finished event confirms nothing and sends nothing.

### Amount mismatch and refunds

A captured amount or currency that does not match the booking sets `needs_refund`. `markNeedsRefund` must also set `slotKey: expired:${id}` (id is the booking id) in the same atomic compare-and-set, exactly as the cancellation rule in `booking-model.md` does, so the unique slot key is freed and the time can be booked again. Email admins once, through the helper defined by `payload-integrations`, when that call returns a document. Do not call a refund API from the webhook.

`markRefunded` compare-and-sets `status: 'confirmed'` to `refunded` and sets `slotKey: expired:${id}` in that same atomic `payload.db.updateOne`, then sets the event outcome to `confirmed` only when the update returns a document. Moving `slotKey` frees the unique index exactly as the cancellation rule in `booking-model.md` does, so the slot can be rebooked. Email admins once in that case. A refund that arrives before confirmation, or a second delivery, changes nothing else. Do not call the gateway. Each provider reference says where to read the refund call when an admin later issues one.

## Checkout

`createCheckout` receives the booking after it is stored. The return URL sent to the gateway is `/{locale}/book/return?ref={booking.providerReference}` built from `resolveServerURL()` (the helper defined by `payload-deploy-vercel`) and `booking.locale`. It must never contain `publicToken`: gateways keep return URLs in dashboards and logs, and that token alone authorizes our status route. Before redirecting, the hold route sets an httpOnly cookie `booking_return` to the `publicToken` with `Path=/`, `SameSite=lax`, `Secure` in production, and a short `Max-Age` no longer than the hold. The return page reads the cookie server-side and ignores any `token` query parameter. The webhook URL is `{origin}/api/webhooks/{provider}`, from the same helper. Do not read `NEXT_PUBLIC_SERVER_URL` directly: it is unset on Preview, and the checkout then points at an empty origin.

If `createCheckout` fails, leave the hold. It expires and the slot returns. Do not delete the row inside a second transaction.
