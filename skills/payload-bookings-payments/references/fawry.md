# Fawry

> Status: not a verified provider (checked 2026-12-02). The Fawry charge documentation on `developer.fawrystaging.com` still does not load, so the exact charge-request signature order and amount format are unconfirmed and no published or sandbox vector is available. Do not add `fawry` to `enabledProviders` and do not ship a Fawry charge until the order is confirmed against the current docs and a vector is added. Stop and ask for the documented signature order.

Online card payment uses the charge API with 3DS. The server never sees a card number, expiry, or CVV. Pay at Fawry (a reference the customer pays at a kiosk) is a different product: the payment arrives hours later. Do not enable it unless the client accepts a hold that long.

## What was checked

Server notification V2 is documented at [Server notification V2](https://developer.fawrystaging.com/docs/express-checkout/payment-notifications/server-notification-v2). `messageSignature` is the SHA-256 hex digest, not an HMAC, of this concatenation with no separators:

```text
fawryRefNumber + merchantRefNumber + paymentAmount (two decimals) + orderAmount (two decimals) + orderStatus + paymentMethod + paymentRefrenceNumber + secureKey
```

The official field name is `paymentRefrenceNumber` (no second e). When that value is absent, keep an empty segment. Do not drop it and do not write a placeholder word.

Format both amounts with exactly two digits (`10.00`) from the numbers in the JSON. `String(10)` produces `10` and will never match. Use `toMajor` after `toMinor` of the received value, and only for EGP (exponent 2). Stop if the account currency is not EGP.

The charge-request signature is described as plain SHA-256 with values concatenated and the secure key last, with no separator. The order below comes from a secondary description, not from confirmed Fawry charge docs, so it is not verified:

```text
merchantCode + merchantRefNum + customerProfileId (empty when omitted) + paymentMethod + amount (two decimals, such as 10.00) + secureKey
```

Some community SDKs join the values with commas; those digests are rejected. There is no `Authorization` header; the signature is the authentication. The charge page on `developer.fawrystaging.com` still does not load, so the exact order and amount format cannot be confirmed and no published or sandbox vector exists. Because of that, Fawry is not a verified provider: do not enable it, do not call the charge endpoint on an assumption, and do not ship a Fawry charge. Stop and ask for the documented signature order and amount format. When the docs are reachable, confirm the exact order, add a published or sandbox vector for the digest, and only then move Fawry back to the verified list.

## Credentials and endpoints

The client supplies `merchantCode` and the secure key, one pair for staging and one for production.

| Mode | Charge URL |
| --- | --- |
| Sandbox | `POST https://atfawry.fawrystaging.com/ECommerceWeb/Fawry/payments/charge` |
| Production | `POST https://www.atfawry.com/ECommerceWeb/Fawry/payments/charge` |

Status, if you need it after a dispute, is `GET {base}/ECommerceWeb/Fawry/payments/status/v2` with `merchantCode`, `merchantRefNumber`, and a signature over `merchantCode + merchantRefNumber + secureKey`. Do not confirm a booking from a status poll on the return page. The webhook is the confirmation.

## Create checkout

JSON body:

| Field | Value |
| --- | --- |
| merchantCode | From the client |
| merchantRefNum | `providerReference` |
| customerProfileId | `providerReference`, and the same value inside the signature |
| customerName, customerMobile, customerEmail | From the booking. Mobile is the national number Fawry expects; keep `phone` in E.164 in Payload and ask the client for the Fawry mobile format if staging rejects it |
| paymentMethod | `CARD` |
| amount | Number matching the two-decimal string, for example `150.00` written into the JSON from `toMajor` so it is not a binary float |
| currencyCode | `EGP` |
| enable3DS | `true` |
| returnUrl | Token-free booking return URL |
| chargeItems | One item: `itemId` `consultation`, `description` the service title, `price` the same amount, `quantity` `1` |
| signature | SHA-256 hex of the concatenation above |
| language | `en-gb` or the code the charge page lists for Arabic. Do not put Arabic script in source files |

`paymentMethod` in the signature is the exact string in the body. `CARD` and `PayAtFawry` are different.

Store `referenceNumber` or `fawryRefNumber` from the response as `providerRef`. Redirect the browser to the response redirect URL (published 3DS examples call it `redirectUrl`). If the sandbox uses another key, use that key and record it in `PROJECT.md`.

## Webhook

Fawry POSTs the V2 notification to the URL registered on the merchant account. The merchant must register `https://<host>/api/webhooks/fawry` for staging and for production. The body field `messageSignature` is the digest.

`providerEventId` is `requestId` when it is present, otherwise `` `${fawryRefNumber}:${orderStatus}` ``. Confirm only when `orderStatus` is `PAID`. `NEW`, `CANCELED`, `EXPIRED`, `FAILED`, `REFUNDED`, and `PARTIAL_REFUNDED` do not confirm. A `REFUNDED` notification moves a confirmed booking to `refunded` only after an admin refund, and it must not send another confirmation email.

Find the booking by `merchantRefNumber === providerReference`. Compare `paymentAmount` (two-decimal form, then `toMinor`) to `amountMinor`.

Compare the digest with `timingSafeEqualString` after lowercasing both hex strings.

## Refunds

Do not refund from the webhook. Fawry's refund request has its own signature order. Read that section of the developer portal before an admin refund action exists.

## Common errors

| Symptom | Cause |
| --- | --- |
| Wrong signature / 9965 | Amount not forced to two decimals, `customerProfileId` omitted in only one of the body and the hash, or commas inserted |
| Notification hash mismatch | `paymentRefrenceNumber` dropped when empty, or `paymentAmount` stringified without two decimals |
| Customer paid, booking pending | The kiosk product was used, or the server notification URL was not registered |
| Card data requested | The direct card charge was implemented. Stop. Use `enable3DS` and a redirect |
