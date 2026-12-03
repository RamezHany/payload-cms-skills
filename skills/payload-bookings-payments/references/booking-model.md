# Booking data model

Paths follow the `project-architecture` skill: `src/collections/Services/index.ts` (or the existing services file), `src/collections/Bookings/index.ts`, `src/collections/PaymentEvents/index.ts`, `src/globals/BookingSettings/config.ts`, `src/features/booking/money.ts`.

SQLite ids are numbers. Narrow a relationship with `typeof value === 'object'` before reading fields. Do not set `transactionOptions` on the database adapter.

## Services

The `payload-bootstrap` skill defines `services.priceMinor` as integer minor units. If an existing collection still has major-unit `price`, replace that field with `priceMinor` before any booking is created. Do not keep both.

```ts
{ name: 'priceMinor', type: 'number', required: true, min: 0, admin: { description: 'Integer minor units. 150.00 EGP is 15000. 1.500 KWD is 1500.' } },
{
  name: 'currency',
  type: 'select',
  required: true,
  options: ['EGP', 'USD', 'EUR', 'SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR', 'JOD'],
},
{ name: 'durationMinutes', type: 'number', required: true, min: 15 },
```

`title` and `description` stay localized. Price, currency, and duration do not. Access stays admin/editor write, sales read, public read of published docs, as in the `payload-auth-rbac` skill.

## booking-settings

Slug `booking-settings`. Group `Settings`.

| Field | Type | Notes |
| --- | --- | --- |
| timezone | text, required | IANA name. Validate with `Intl.DateTimeFormat(..., { timeZone })` inside try/catch. Ask the client; do not invent a city |
| weeklyHours | array | `day` select `sun` through `sat`; `start` and `end` text stored as `HH:mm:ss`, parsed with `z.iso.time()` |
| slotLengthMinutes | number, required | Grid step. Default 30. Min 5 |
| bufferMinutes | number, required | Gap after an occupied range. Default 0. Min 0 |
| minLeadMinutes | number, required | Earliest bookable instant is now plus this. Default 120 |
| maxDaysAhead | number, required | Last bookable date in the business timezone. Default 30. Min 1 |
| blackoutDates | array of text | `YYYY-MM-DD` in the business timezone, parsed with `z.iso.date()` |
| defaultCurrency | select | Same options as services |
| enabledProviders | select, hasMany | Derive the options from the client-safe `PAYMENT_PROVIDERS` array: `PAYMENT_PROVIDERS.map((value) => ({ label: value, value }))` (see `provider-interface.md`) |
| holdMinutes | number, required | Default 30. See the hold reference for per-provider limits |
| resource | text, required | Default `primary`. One consultant uses one resource. `slotKey` is `${resource}:${startsAt ISO}` |

Access: `read` for admin and sales (`hasRole('admin', 'sales')`). `update` for admin only. The slot route reads this global from server code with the Local API. There is no public REST contract.

Hook: `afterChange: [revalidateBookingSettings]` from the skill. That hook regenerates `localizedPaths('/book')` only.

## bookings

Slug `bookings`. Group `Leads & Bookings`. No versions. No drafts.

| Field | Type | Notes |
| --- | --- | --- |
| service | relationship `services`, required | `index: true` |
| resource | text, required | Copied from settings at hold time |
| startsAt | date, required | UTC instant. `index: true` |
| endsAt | date, required | `startsAt` plus `durationMinutes` |
| slotKey | text, required, unique, index | `${resource}:${startsAt.toISOString()}`. Tombstone is `expired:${id}` |
| status | select, required | `pending_payment`, `confirmed`, `cancelled`, `expired`, `needs_refund`, `refunded`. Default `pending_payment`. `index: true` |
| holdExpiresAt | date, required | `index: true` |
| customerName | text, required | |
| email | email, required | |
| phone | text, required | E.164, validated with `z.e164()` in the route |
| locale | text, required | One of `locales` from `src/i18n/locales.ts` |
| amountMinor | number, required, min 0 | Copied from the service. Never from the browser |
| currency | select, required | Copied from the service |
| provider | select, required | The provider union |
| providerRef | text | Gateway order or session id. `index: true` |
| publicToken | text, required, unique, index | `randomBytes(32).toString('base64url')` from `node:crypto`. Status capability token; use it only in the short-lived httpOnly return cookie and the status route |
| providerReference | text, required, unique, index | A separate `randomBytes(32).toString('base64url')` value, independent of `publicToken`. Sent to gateways and Google as the order / merchant reference |
| calendarEventId | text | |
| meetUrl | text | |
| notes | textarea | Sales may edit this |
| ipHash | text, required, index | Salted SHA-256 of the client IP. Never store the raw IP. Admin-only field access |
| idempotencyKey | text, required, unique, index | Client `Idempotency-Key` UUID from the hold route. Replays are found by this field. Admin-only field access |
| redirectUrl | text | Checkout URL saved so a replay returns the same URL without a second gateway session. Admin-only field access |

Add the three hold fields with this shape:

```ts
{
  name: 'ipHash',
  type: 'text',
  required: true,
  index: true,
  access: { read: hasRoleField('admin'), update: () => false },
  admin: { readOnly: true, position: 'sidebar' },
},
{
  name: 'idempotencyKey',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  access: { read: hasRoleField('admin'), update: () => false },
  admin: { readOnly: true, position: 'sidebar' },
},
{
  name: 'redirectUrl',
  type: 'text',
  access: { read: hasRoleField('admin'), update: () => false },
  admin: { readOnly: true, position: 'sidebar' },
},
```

The hold route writes these with `getPayloadClient()` and the default `overrideAccess: true`, so field access does not block server writes. A `where` on `idempotencyKey` or `ipHash` needs the field to exist in the schema; otherwise Payload fails the query, and a create silently drops the value.

`GET /api/bookings/status?token=` authenticates with `publicToken` alone, so keep it secret. Never send it to a gateway or to Google, including in the return URL: gateways store that URL in dashboards and logs. Use `providerReference` for Stripe `client_reference_id`, PayPal `custom_id`/`invoice_id`, Paymob `special_reference`, Tap `reference.transaction`, and the Google conference `requestId`. Kashier and Fawry are not verified and cannot be enabled; their field names are recorded in their reference files for a future verification only. In the generated project, `publicToken` appears only in the hold route's cookie setter and the status handler, never in a URL handed to a gateway.

Access:

```ts
access: {
  create: () => false,
  read: hasRole('admin', 'sales'),
  update: hasRole('admin', 'sales'),
  delete: hasRole('admin'),
},
```

Field `update` access is `hasRoleField('admin')` on `status`, `amountMinor`, `currency`, `provider`, `providerRef`, `publicToken`, `providerReference`, `slotKey`, `holdExpiresAt`, `startsAt`, `endsAt`, `calendarEventId`, and `meetUrl`. `ipHash`, `idempotencyKey`, and `redirectUrl` use `hasRoleField('admin')` for read and `() => false` for update; the hold route writes them with the default `overrideAccess: true`. Sales can change `notes` in the admin and cannot mark a booking paid. Cancellation is an admin action in this skill: set `status` to `cancelled` and move `slotKey` to `expired:${id}` in the same update so the unique key is free. Do not refund inside that update.

Do not add an `afterChange` revalidation hook. This collection regenerates no routes.

Server writes use `getPayloadClient()` and the default `overrideAccess: true`. Pass `depth: 0` on the hold and webhook writes.

## payment-events

Slug `payment-events`. Group `Leads & Bookings`. `admin.hidden` unless `user.role === 'admin'`.

| Field | Type | Notes |
| --- | --- | --- |
| provider | select, required | Provider union |
| providerEventId | text, required, unique, index | Idempotency key. Store it as `${event.provider}:${event.providerEventId}` and set `unique: true` so a replay raises the unique violation that dedupe depends on. A normal index alone lets a duplicate row through and repeats side effects. If you keep a bare event id, add a compound unique index on `provider` + `providerEventId` instead; do not rely on a plain index. Bare ids are not unique across gateways (Fawry `requestId`, PayPal `capture:{id}`, Tap `${id}:${status}`). See each provider reference |
| booking | relationship `bookings` | |
| outcome | select, required | `received`, `confirmed`, `needs_refund`, `ignored`, `amount_mismatch` |
| amountMinor | number | From the verified event, after conversion to minor units |
| currency | text | ISO code as sent, stored uppercase |

Access: `create`, `update`, and `delete` return false. `read` is `hasRole('admin')`. The webhook writes with the Local API.

Do not store the raw body, signature, PAN, token, or secret. Do not add a revalidation hook. This collection regenerates no routes.

## Money

`src/features/booking/money.ts` is imported by server code and by the booking form's display. It has no secrets and no Payload import.

```ts
export const CURRENCIES = ['EGP', 'USD', 'EUR', 'SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR', 'JOD'] as const
export type Currency = (typeof CURRENCIES)[number]

export function currencyExponent(currency: Currency): number {
  switch (currency) {
    case 'EGP':
    case 'USD':
    case 'EUR':
    case 'SAR':
    case 'AED':
    case 'QAR':
      return 2
    case 'KWD':
    case 'BHD':
    case 'OMR':
    case 'JOD':
      return 3
    default: {
      const unhandled: never = currency
      throw new Error(`Unhandled currency: ${String(unhandled)}`)
    }
  }
}

export function assertCurrency(code: string): Currency {
  const upper = code.toUpperCase()
  const match = CURRENCIES.find((c) => c === upper)
  if (!match) throw new Error(`Unsupported currency: ${code}`)
  return match
}

function isDigits(value: string): boolean {
  if (value.length === 0) return false
  for (const char of value) {
    if (char < '0' || char > '9') return false
  }
  return true
}

export function toMinor(major: string, currency: Currency): number {
  const exponent = currencyExponent(currency)
  const negative = major.startsWith('-')
  const unsigned = negative ? major.slice(1) : major
  const [wholeRaw, fracRaw = ''] = unsigned.split('.')
  if (!isDigits(wholeRaw) || (fracRaw !== '' && !isDigits(fracRaw))) {
    throw new Error('Invalid amount')
  }
  if (fracRaw.length > exponent) throw new Error('Too many decimal places')
  const frac = fracRaw.padEnd(exponent, '0')
  const minor = Number(wholeRaw) * 10 ** exponent + Number(frac || '0')
  if (!Number.isSafeInteger(minor)) throw new Error('Amount out of range')
  return negative ? -minor : minor
}

export function toMajor(minor: number, currency: Currency): string {
  if (!Number.isSafeInteger(minor)) throw new Error('Amount out of range')
  const exponent = currencyExponent(currency)
  const negative = minor < 0
  const abs = Math.abs(minor)
  const factor = 10 ** exponent
  const whole = Math.trunc(abs / factor)
  const frac = String(abs % factor).padStart(exponent, '0')
  const value = exponent === 0 ? String(whole) : `${whole}.${frac}`
  return negative ? `-${value}` : value
}
```

`isDigits` rejects signs, spaces, and extra dots. Email, URL, and phone stay on `z.email()`, `z.url()`, and `z.e164()`.

`toMinor('10.5', 'EGP')` is `1050`. `toMinor('1.5', 'KWD')` is `1500`. `toMajor(1500, 'KWD')` is `1.500`.

Webhook amounts arrive as JSON numbers or plain strings, and the currency as a plain string, not the `Currency` union. Wrap both before comparing: `toMinor(String(value), assertCurrency(code))`. `toMinor` takes a string; passing a number directly does not typecheck, and casting the number would throw inside signature verification so a verified payment is rejected. `assertCurrency` uppercases the code, narrows it to `Currency`, and throws on an unknown code.

Unit check: `toMinor(String(20.5), 'EGP')` must equal `2050`, and `assertCurrency` must narrow an uppercase string to the `Currency` union.

## How each gateway wants the amount

| Gateway | Create-checkout amount | Webhook amount to compare |
| --- | --- | --- |
| Paymob | Integer minor units (`10000` for 100.00 EGP) | `obj.amount_cents` is already minor units |
| Kashier (not verified) | JSON string from `toMajor` (`"100.00"`). Hash uses the numeric coercion (`100` for a whole amount) | Webhook `data.amount` converted with `toMinor` |
| Fawry (not verified) | Two-decimal string inside the SHA-256 input (`10.00`). EGP only unless the client confirms another currency | `paymentAmount` formatted to two decimals, then `toMinor` |
| Stripe | `unit_amount` integer minor units, currency lowercase | `amount_total` integer minor units |
| PayPal | `amount.value` from `toMajor` | Capture `amount.value` via `toMinor` |
| Tap | Major-unit decimal in the charge JSON, written from `toMajor` so it is not a binary float | Hash uses `toMajor`. Compare the charge amount with `toMinor` |

Stripe, checked against the Supported currencies page on 2026-11-20: amounts are minor units, and currencies are two-decimal unless listed as zero-decimal. That page does not state that BHD, JOD, KWD, or OMR must be a multiple of 10. Send `amountMinor` with exponent 3. If the API rejects the amount and the error says it must be divisible by 10, stop and ask before rounding the client down. An older Stripe rule required that rounding; do not apply it silently.

## Compare-and-set

Do **not** use Local API `payload.update({ where })` for compare-and-set. That path finds matching ids first and then updates each id; two concurrent writers can both see one match. Use the database adapter's atomic `updateOne` instead (Payload 3.94.2 `@payloadcms/db-sqlite` / drizzle `updateOne` with `options.atomic: true`). It runs one `UPDATE … WHERE … RETURNING` on the main table. Success is a returned document; no match returns `null`.

```ts
const updated = await payload.db.updateOne({
  collection: 'bookings',
  where: {
    and: [
      { id: { equals: booking.id } },
      { status: { equals: 'pending_payment' } },
    ],
  },
  data: { status: 'confirmed', providerRef: event.providerRef },
  options: { atomic: true },
})
```

Only write scalar fields that live on the `bookings` table (`status`, `slotKey`, `providerRef`, `holdExpiresAt`, and similar). Atomic updates reject relationship, array, and other join-backed fields. This call skips collection hooks and access control; run it only from trusted server code (webhook, hold route, cron). Treat a non-null `updated` as "this writer won"; run calendar and email only then.

A unique-index failure throws. Catch it, then `find` the conflicting row. Do not wrap these calls in `payload.db.beginTransaction`. If libSQL returns a transaction error, retry that single call with `disableTransaction: true` and record it in `PROJECT.md`.

## Invalidation map rows

Add to `PROJECT.md`. Writes assume the locale count from `src/i18n/locales.ts`.

| Collection or global | Trigger | Paths (per locale) | Tags | Writes per save |
| --- | --- | --- | --- | --- |
| bookings | any | none | none | 0 |
| payment-events | any | none | none | 0 |
| booking-settings | update | /<locale>/book | none | 1 x locales |

`booking-settings` does not revalidate service pages. Those pages render `priceMinor` from the service document.
