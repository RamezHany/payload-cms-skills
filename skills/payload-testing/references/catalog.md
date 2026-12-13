# Test catalog

Copy the assertions. Where a collection field name or a function export differs, use the project's name. Do not skip an assertion because the fixture was inconvenient, and do not mark a required field optional so a create succeeds.

Shared rules:

- Import the template helpers from `tests/helpers/login.ts` and `tests/helpers/seedUser.ts`.
- E2E URLs stay absolute (`http://localhost:3000/...`), matching the template. The template config has no `baseURL`.
- Admin labels in these specs assume the English admin language. Do not run them under a different admin language.
- Build documents with the required fields from that collection's config. Draft creates skip required-field validation; publish does not.
- Local API checks that act as a user pass `overrideAccess: false` and that `user`. An explicit `overrideAccess: true` skips access control and proves nothing; always pass the flag rather than relying on the Payload 3 default, because Payload 4 flips it to respect access control.

## Save and persist

`tests/e2e/admin-save.e2e.spec.ts`

1. `seedTestUser()` in `beforeAll`, `cleanupTestUser()` in `afterAll`, then `login` as `testUser`.
2. Open `http://localhost:3000/admin/collections/posts/create`. The template already shows that the create route redirects to a document id once autosave runs. Wait for `input[name="title"]`.
3. Fill the title with a unique string, for example `Persist title 1710000000000`. Fill every other field the collection requires before publish.
4. Save a draft with the button whose accessible name is `Save draft`. Reload the page. The title input's value is the string you typed.
5. Publish with the button named `Publish`. Wait until the document status shows published.
6. Open the public URL for that slug. On a localized site that is `http://localhost:3000/<defaultLocale>/posts/<slug>`. The page contains the title.
7. Change one word, save as draft again, and reload the public URL. The public page still shows the published title, not the draft edit.

If `Publish` stays disabled, the collection still has an empty required field. Read the collection config. Do not click a different button to force it.

## Upload

`tests/e2e/media-upload.e2e.spec.ts`

Skip the test, with a message, when neither Cloudinary nor R2 env vars are set (`CLOUDINARY_CLOUD_NAME`, or `R2_BUCKET` together with `R2_PUBLIC_URL`). CI does not have those secrets. Delivery still requires one local run with them set.

When they are set:

1. Log in the same way as the save spec.
2. Put a JPEG of at least 200 KB at `tests/fixtures/photo.jpg`. A tiny file can stay in its original format, because the `payload-media` skill keeps the original when the optimized result is not smaller. Do not commit a client's private photo.
3. Open the media create view, set the file input with `setInputFiles`, fill the required `alt` text, and save.
4. After the document reloads, the stored filename ends in `.webp` and the URL field contains the provider host (`res.cloudinary.com`, or the host of `R2_PUBLIC_URL`).

## Live preview

`tests/e2e/live-preview.e2e.spec.ts`

1. Log in and open an existing published post in the admin (create one in `beforeAll` through the Local API on the e2e database if the list is empty).
2. Locate the preview iframe. Its `src` contains `/next/preview`.
3. Change the title input to a new unique string.
4. Within 15 seconds the iframe text contains that string, without a manual publish. Autosave is 100 ms; the listener refreshes the route. The `payload-live-preview` skill describes that path.

A blank iframe is a header failure, not a flaky timeout. Use the diagnosis table before raising the timeout.

## Locale sync

`tests/e2e/locale-sync.e2e.spec.ts`

Skip, with a message, when `src/i18n/locales.ts` exports fewer than two locales.

1. Log in and open a localized post.
2. Switch the document locale to the locale whose label is `Arabic` (the English label from `localeLabels`, code `ar`).
3. The admin document element has `dir="rtl"`.
4. The preview iframe `src` contains `/ar`.
5. Switch back to `English`. `dir` is `ltr` and the iframe `src` contains `/en` (or the project's default locale code).

Do not assert on translated sentences. Assert the locale code and `dir`.

## Access matrix

`tests/int/access.int.spec.ts`

Create users through the Local API with the default override (so field access does not block the fixture). Create the admin user first: the first-user hook in the `payload-auth-rbac` skill forces `role: 'admin'`. Then create `editor` and `sales`. Pass `name`, `email`, `password`, and `role`.

Run every later call with `overrideAccess: false`.

For each collection the project actually registers, assert the cells below. Skip a slug the project does not define. Fail the spec if `PROJECT.md` lists a role matrix and a collection from that matrix has no case.

| Collection or global | Allow | Deny |
| --- | --- | --- |
| `users` | admin create; a user reads and updates their own document | editor creates a user; a user reads another user; anonymous read |
| `pages`, `posts` | editor create, read, update, delete; anonymous `find` returns a published doc | sales create; anonymous `find` returns a draft |
| `legal-pages` | editor create, read, update; admin delete; anonymous `find` returns a published doc | editor delete; sales create; anonymous `find` returns a draft |
| `categories` | editor create, read, update, delete; anonymous read | sales create |
| `services` | editor create, read, update, delete; anonymous `find` returns a published doc | sales create; anonymous `find` returns a draft |
| `media` | editor create; anonymous read | sales create |
| `leads` | sales read and update | editor read; anonymous create |
| `bookings` | sales read and update | editor read; anonymous read; sales create |
| `payment-events` | admin read | editor read; sales read; admin create (the matrix grants read only) |
| `header` | editor `updateGlobal` | sales `updateGlobal` |
| `footer` | editor `updateGlobal` | sales `updateGlobal` |
| `redirects`, `forms` | editor create, read, update; admin delete on `forms` | sales create; sales update |
| `search` | editor update and delete | sales update; sales delete |
| `booking-settings` | admin `updateGlobal` | sales `updateGlobal` |

When `payload-mcp` is enabled, create a `users` row with `role: 'mcp-agent'` (after the admin/editor/sales fixtures). With `overrideAccess: false` and that user, assert create and update succeed on `pages`, `posts`, and `legal-pages`; delete on those three is denied; create on `categories` and `leads` is denied; `leads` read is denied.

Also add a principal that is not from `users`: build `req.user` as a `payload-mcp-api-keys` document (`collection: 'payload-mcp-api-keys'`, numeric `id` that matches an existing user id, no `role`). Call Local API `findByID` on `users` and `update` on `services` with `overrideAccess: false` and that user. Both must reject. Also call Local API `updateGlobal` on `header` and `footer`, `create` on `redirects`, `update` on `forms`, and `delete` on `search` with the same principal; every call must reject. Evaluate `Users.access.admin` with that principal (`{ req: { user: keyPrincipal } }`) and assert it returns `false`; the same call with an `admin`, `editor`, or `sales` `users` principal returns `true`. Do not treat a successful MCP `tools/call` as proof for this case: MCP runs as the key owner; REST authenticates as the key document.

Use draft documents for create, update, and delete checks so required publish fields do not hide an access bug. Use one published post and one draft post for the anonymous `find` check.

An allowed call resolves. A denied call rejects. Do not accept an empty `find` as proof of denial when the access function returns `false`: Payload rejects that operation. A filtered `find` (published-only) resolves and must be asserted by which documents came back.

After a non-admin updates their own user, read the user back as admin and assert `role` is unchanged.

If `PROJECT.md` changed a cell, change the matching assertion and leave the others.

## Payment signatures

`tests/int/payments.int.spec.ts`

Skip the file, with a reason, when `PROJECT.md` enables no payment gateway.

There is no shared `verifyWebhookSignature` helper. Each provider exports `verifyWebhook(request, rawBody)` and returns `null` when the signature is wrong (`payload-bookings-payments` references/provider-interface.md). Stripe goes through `stripe.webhooks.constructEvent` inside that method. Do not reimplement an HMAC in the test.

Copy only vectors that a provider reference actually publishes. Do not invent a digest, and do not hash a string with the project code and then store that hash as the expected value.

| Provider | What the spec asserts | Where the vector is |
| --- | --- | --- |
| Kashier | The session path `/?payment=mid-0-1.99.20.EGP` with key `11111` digests to the hex in `payload-bookings-payments` references/kashier.md, and the webhook canonical string on that page digests to the other hex. Call the project's digest function. Then call `verifyWebhook` with one character changed in `x-kashier-signature` and expect `null`. | `payload-bookings-payments` references/kashier.md |
| Paymob | The concatenation of the published processed-callback sample equals the string in `payload-bookings-payments` references/paymob.md. Do not assert an HMAC hex. That page does not include the secret. A `verifyWebhook` call whose `hmac` query value has one flipped character returns `null`. | `payload-bookings-payments` references/paymob.md |
| Fawry, Tap | No numeric vector is published in those references. Assert only the tamper case: `verifyWebhook` returns `null`. | `payload-bookings-payments` references/fawry.md, `payload-bookings-payments` references/tap.md |
| PayPal | That reference says there is no published numeric vector. Assert only the tamper case. | `payload-bookings-payments` references/paypal.md |
| Stripe | Assert the tamper case through `verifyWebhook` (a header that is not a Stripe signature yields `null`). Do not hand-roll the Stripe HMAC. | `payload-bookings-payments` references/stripe.md |

Run a row only for providers the project enabled. Kashier and Fawry are not verified and cannot be enabled, so their rows stay inactive until a provider is verified. A missing digest function for Kashier or a missing concatenation function for Paymob is a failure: export the function the provider file already uses, and call that. Do not copy the algorithm into the test.

## Webhook idempotency

`tests/int/webhooks.int.spec.ts`

Skip with a reason when the project has no bookings. Otherwise call the provider route twice. Do not add a second idempotency implementation in the test.

1. Create a booking with `status: 'pending_payment'` through the Local API, using the fields in `payload-bookings-payments` references/booking-model.md (`slotKey`, `holdExpiresAt`, `amountMinor`, `currency`, `publicToken`). Also set `provider` to the provider under test and a `providerReference` (`randomBytes(32).toString('base64url')`); both are required fields.
2. Build one webhook request whose signature `verifyWebhook` accepts. Run a row only for providers the project enabled:

   - **Stripe:** Set test `STRIPE_SECRET_KEY` (any `sk_test_...` value; `constructEvent` makes no network call) and `STRIPE_WEBHOOK_SECRET` in the test env. Create the test Stripe SDK client from that same `STRIPE_SECRET_KEY` variable: the project's `verifyWebhook` calls `getStripeClient()`, which throws without `STRIPE_SECRET_KEY`, so `verifyWebhook` returns `null` and the route responds 401. Build the event as one raw body string and call `stripeClient.webhooks.generateTestHeaderString({ payload: rawBody, secret: process.env.STRIPE_WEBHOOK_SECRET })` on that client ([stripe-node testing helper](https://github.com/stripe/stripe-node#testing-webhook-signing)). Name it `stripeClient`; the project's provider export is `stripe`. Send the generated header as `stripe-signature` and pass the same `rawBody` string to the route. Do not hand-roll the HMAC.
   - **PayPal:** The provider file has no local signing function: `verifyWebhook` POSTs to `/v1/notifications/verify-webhook-signature` and accepts only `verification_status === 'SUCCESS'`. Do not skip this row. Set test `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID`, and `PAYPAL_MODE=sandbox` in the test env; dummy credential values are fine because `fetch` is stubbed. Stub `fetch` for both calls: `POST {base}/v1/oauth2/token` returns `{ access_token: 'test-token', expires_in: 3600 }`, and `POST {base}/v1/notifications/verify-webhook-signature` returns `{ verification_status: 'SUCCESS' }`. Build the event as one raw body string. Send the five headers `paypal-auth-algo`, `paypal-cert-url`, `paypal-transmission-id`, `paypal-transmission-sig`, and `paypal-transmission-time` with non-empty test values, and pass the same `rawBody` string to the route. Record each verify request body text (`init.body`, a string) in the stub. Assert that it ends with `,"webhook_event":` followed by the exact bytes of `rawBody` and then `}`, with no quotes around `rawBody`: `verifyWebhook` inserts the raw JSON as an object. Do not `JSON.parse` the body to compare `webhook_event` with `rawBody`, and do not change `verifyWebhook` to `JSON.stringify(rawBody)`; PayPal then returns `FAILURE` for every live event. Do not assert a count of token calls: the project caches the token. Throw from the stub for any other URL, so an unexpected gateway call fails the test. Use a `PAYMENT.CAPTURE.COMPLETED` event with `resource.status: 'COMPLETED'`. Do not use `CHECKOUT.ORDER.APPROVED`: that event makes the project call `POST /v2/checkout/orders/{id}/capture` (references/paypal.md, "Capture"), and the stub does not serve it. Restore the stub after the test.
   - **Paymob, Tap:** These providers compute an HMAC locally. Export from the provider file the function that returns the lowercase hex digest that `verifyWebhook` compares (Paymob: SHA-512 over the processed-callback concatenation; Tap: SHA-256 over the `x_id` ... `x_created` string). If `verifyWebhook` computes the digest inline, move that code into the exported function and call it from `verifyWebhook`; do not change the algorithm. Set a test `PAYMOB_HMAC_SECRET` or `TAP_SECRET_KEY` in the test env. Call the exported function on the test event with that secret. Paymob: put the digest in the `hmac` query parameter of the route URL. Tap: send it as the `hashstring` header. Do not call `createHmac` in the test, and do not copy the algorithm into it.

   Build the event so the route confirms it. Put the booking's `providerReference` in the field that the provider matches, and use the booking's exact amount and currency: Stripe `checkout.session.completed` with `payment_status: 'paid'`, `client_reference_id`, `amount_total`, and lowercase `currency`; PayPal `resource.custom_id` and `resource.amount` (`value` from `toMajor`); Paymob `obj.order.merchant_order_id`, `success: true`, `pending: false`, `is_refunded: false`, and `amount_cents`; Tap `reference.transaction`, `status: 'CAPTURED'`, and `amount`.

   Mock `after` from `next/server` so it records each scheduled callback and does not run it. The real callback sends mail and talks to Google, and it throws outside a Next.js request. The booking update itself is synchronous. This section does not assert the recorded `after` count (both posts may schedule work); the compare-and-set section below does.
3. `POST` the same raw body and headers to `src/app/api/webhooks/<provider>/route.ts` twice.
4. The booking `status` is `confirmed`. `payment-events` filtered by the stored `providerEventId` has `totalDocs` of 1. The stored value is prefixed with the provider name, for example `stripe:evt_...`, as Idempotency step 1 of the `payload-bookings-payments` provider interface requires. A filter on the bare gateway id (`evt_...`) returns 0 rows. The second response is 200.

A unique-constraint throw on the second insert is acceptable only if the route catches it, returns 200, and leaves a single row. The spec asserts that outcome.

## Booking compare-and-set concurrency

`tests/int/booking-cas.int.spec.ts`

Skip with a reason when the project has no bookings. Otherwise prove the atomic compare-and-set in `payload-bookings-payments` references/booking-model.md.

1. Create a `pending_payment` booking through the Local API (same required fields as the webhook idempotency fixture).
2. When PayPal is enabled: build two different accepted confirmations for that booking (capture response path with `providerEventId` `capture:{captureId}`, and a `PAYMENT.CAPTURE.COMPLETED` webhook with a different event `id`). Stub verify as in the webhook idempotency section. Mock `after` the same way: record each scheduled callback and do not run it (running it would send mail, talk to Google, and throw outside a Next.js request). `POST` both to the route in `Promise.all`. Assert the booking ends `confirmed`, exactly one `after` call was recorded (that call is the single fulfillment that would run `fulfillBooking`), and two `payment-events` rows are allowed. Do not assert email-send or calendar-create mock counts while `after` is stubbed not to run; those counts stay 0.
3. Create another `pending_payment` booking whose `holdExpiresAt` is in the past. In `Promise.all`, run `expireStaleHolds` (or the project's equivalent) and one accepted paid webhook for that booking. Assert the final `status` is `confirmed` (the paid writer wins, or the expire writer wins only when the confirm did not; never `expired` after a successful confirm). Prefer asserting: if a `payment-events` row for that paid event exists with a confirming outcome, `status` must be `confirmed`.
4. Do not use Local API `payload.update({ where })` inside the project under test for these transitions; the skill requires `payload.db.updateOne` with `options: { atomic: true }`.
