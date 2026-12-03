# Environment variables

Set these in the Vercel project for the environments in the table. Names match the `payload-bootstrap` skill and the `payload-media` skill. Email, Google, payment, and Turnstile variables use the names those features already document. If a feature is not in the project, do not invent the variable.

`NEXT_PUBLIC_` values are baked into the client bundle at build time. Everything else stays on the server.

System variables Vercel provides (enable "System Environment Variables" if the project settings show that checkbox): https://vercel.com/docs/environment-variables/system-environment-variables

| Variable | Available | Notes |
| --- | --- | --- |
| `VERCEL_ENV` | build and runtime | `production`, `preview`, or `development` |
| `VERCEL_URL` | build and runtime | Hostname only, no `https://`. This deployment's URL. |
| `VERCEL_PROJECT_PRODUCTION_URL` | build and runtime | Production hostname, set on preview deployments too. Do not use it as the preview admin origin. |

## Application variables

| Name | Public | Production | Preview | Development |
| --- | --- | --- | --- | --- |
| `PAYLOAD_SECRET` | no | long random | different random | local random |
| `DATABASE_URL` | no | `libsql://` of `<project>-prod` | `libsql://` of `<project>-preview` | `file:./payload.db` |
| `DATABASE_AUTH_TOKEN` | no | prod token | preview token | empty |
| `NEXT_PUBLIC_SERVER_URL` | yes | `https://<production-domain>` | unset | `http://localhost:3000` |
| `NEXT_PUBLIC_IMAGE_TRANSFORM_BASE` | yes | `https://<media-domain>/cdn-cgi/image` when Cloudflare Image Transformations is enabled, else unset | same rule as production | unset unless testing the custom loader locally |
| `PREVIEW_SECRET` | no | random | can match production | local random |
| `CRON_SECRET` | no | random, header-safe | unset unless you invoke the route there | local random |
| `LEAD_IP_HASH_SALT` | no | long random; required by the lead action and the booking route | can differ from production | local random |
| `LEAD_RETENTION_DAYS` | no | positive integer from `PROJECT.md` when the retention-purge cron runs; required or the route returns 500 | unset | local test value when exercising the cron |
| `HSTS_INCLUDE_SUBDOMAINS` | no | `true` only after `PROJECT.md` confirms every subdomain serves HTTPS; otherwise unset | unset | unset |
| `GOOGLE_DRIVE_FOLDER_ID` | no | Drive archive folder id when Drive upload is enabled | unset | local folder id when testing Drive |
| `GOOGLE_DRIVE_FULL_SCOPE` | no | `true` only when `PROJECT.md` records a pre-existing folder that needs full `drive`; otherwise unset (default `drive.file`) | unset | unset |
| `PAYLOAD_MCP_ENABLED` | no | `true` only when the client approved AI write access, else unset | unset | `true` when testing the endpoint locally |
| `CLOUDINARY_CLOUD_NAME` | no | set | set if preview uploads | set |
| `CLOUDINARY_API_KEY` | no | set | same rule | set |
| `CLOUDINARY_API_SECRET` | no | set | same rule | set |
| `CLOUDINARY_FOLDER` | no | production folder only | **different** folder from production (required) | **different** folder from production (required) |
| `R2_ACCOUNT_ID` | no | set when using R2 | set | set |
| `R2_BUCKET` | no | production bucket only | **different** bucket from production (required) | **different** bucket from production (required) |
| `R2_ACCESS_KEY_ID` | no | production token scoped to the production bucket | preview token (not the production token) | local/dev token (not the production token) |
| `R2_SECRET_ACCESS_KEY` | no | matches the production token | matches the preview token | matches the local token |
| `R2_PUBLIC_URL` | no | `https://media.<domain>` | preview media host or path | local/dev media host |
| `MEDIA_PREFIX` | no | `production` or omit when the bucket is production-only | `preview` (or rely on a separate bucket) | `local` (or rely on a separate bucket) |
| `MUX_TOKEN_ID` | no | set when using Mux | set | set |
| `MUX_TOKEN_SECRET` | no | set | set | set |
| `MUX_WEBHOOK_SIGNING_SECRET` | no | production webhook secret | unset | local |
| `RESEND_API_KEY` | no | set when Resend is the email provider | unset unless preview sends mail | local |
| `EMAIL_FROM_ADDRESS` | no | set with Resend | same rule | local |
| `EMAIL_FROM_NAME` | no | set with Resend | same rule | local |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | no | set when SMTP is the email provider, instead of Resend | unset | local |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | no | live keys when Stripe is enabled | unset | test keys |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` | no | live when PayPal is enabled. `PAYPAL_MODE=live` | unset | sandbox, `PAYPAL_MODE=sandbox` |
| `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_IDS` | no | live when Paymob is enabled. `PAYMOB_PUBLIC_KEY` is not a `NEXT_PUBLIC_` variable | unset | test keys |
| `KASHIER_MERCHANT_ID`, `KASHIER_SECRET_KEY`, `KASHIER_API_KEY` | no | not verified: do not set | unset | do not set |
| `FAWRY_MERCHANT_CODE`, `FAWRY_SECURE_KEY`, `FAWRY_MODE` | no | not verified: do not set | unset | do not set |
| `TAP_SECRET_KEY` | no | live when Tap is enabled | unset | test key |
| `GOOGLE_AUTH_MODE` | no | `service-account` or `oauth` for Sheets, Drive, and Search Console | unset | local |
| `GOOGLE_CLIENT_EMAIL`, `GOOGLE_PRIVATE_KEY` | no | service-account credential. Leave empty when the mode is oauth | unset | local |
| `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN` | no | oauth credential for a dedicated website Google account only. Leave empty when the mode is service-account | unset (do not reuse the production refresh token) | separate test-account oauth values, or empty |
| `GOOGLE_CALENDAR_AUTH_MODE` | no | `service-account` or `oauth`, independent of `GOOGLE_AUTH_MODE` | unset | local |
| `GOOGLE_CALENDAR_CLIENT_EMAIL`, `GOOGLE_CALENDAR_PRIVATE_KEY` | no | only when the calendar service account is a different key | unset | local |
| `GOOGLE_CALENDAR_OAUTH_CLIENT_ID`, `GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET`, `GOOGLE_CALENDAR_OAUTH_REFRESH_TOKEN` | no | only when the calendar OAuth user is not the Sheets user | unset | local |
| `GOOGLE_CALENDAR_OWNER_EMAIL`, `GOOGLE_CALENDAR_ID` | no | delegation subject for service-account calendar, and the calendar id (`primary` is allowed) | unset | local |
| `TURNSTILE_SECRET_KEY` | no | production secret only (never a `1x`/`2x`/`3x` Cloudflare test secret) | unset | a documented test secret |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | yes | production site key only (never a Cloudflare test site key) | production or test site key | documented test site key |

Generate random secrets with `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`. `CRON_SECRET` must be valid inside an HTTP header: letters and numbers, no spaces or line breaks. The cron docs ask for at least 16 characters. A 32-byte hex string satisfies that. Use a separate random value for `LEAD_IP_HASH_SALT`; both the lead action and the booking route refuse requests when it is missing. `NEXT_PUBLIC_IMAGE_TRANSFORM_BASE` is baked into the client bundle at build time, so set it before the build when the custom image loader is enabled; leave it unset otherwise so `payload-media` keeps Next.js's own optimizer.

Never enable the production database variables for Preview. In the Vercel UI that means the Production checkbox only. The preview token is a different token from `turso db tokens create <project>-preview`.

Never share one R2/S3 bucket or one Cloudinary folder across Production, Preview, and Development. Each environment has its own database, so Payload's filename uniqueness check cannot see production objects. A shared bucket lets a local seed or a preview delete overwrite production media. Prefer a separate bucket (or Cloudinary folder) per environment, with API tokens that can access only that bucket. If one physical bucket is unavoidable, set a required per-environment `MEDIA_PREFIX` (`payload-media`) so object keys never collide. Enable object versioning or a backup on the production bucket when the provider supports it.

A `file:` URL on Vercel fails. The filesystem is read-only and is discarded on the next deploy. The `payload-bootstrap` skill states this.

## Origin used by Payload

`NEXT_PUBLIC_SERVER_URL` is wrong for preview, because the preview hostname changes and the value would point at production. Resolve the server origin once in `src/utilities/getURL.ts` and import it wherever server code needs an origin:

```ts
export function resolveServerURL(): string {
  const configured = process.env.NEXT_PUBLIC_SERVER_URL
  if (configured) return configured

  if (process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }

  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`

  return 'http://localhost:3000'
}
```

Import `resolveServerURL` in `src/payload.config.ts` and pass it to `serverURL`, and pass `[serverURL]` to both `cors` and `csrf`. On Production, `NEXT_PUBLIC_SERVER_URL` is set, so the custom domain wins over `VERCEL_PROJECT_PRODUCTION_URL`. On Preview it is unset, so the deployment hostname is used. On a laptop, the localhost value in `.env` is used. The `payload-seo-geo` robots, JSON-LD and metadata references, the `payload-integrations` Turnstile check, the `payload-bookings-payments` checkout return URL, and the `payload-media` Mux origin use the same helper.

Client components do not read this function. They use `window.location.origin`, as the `payload-live-preview` skill requires. A client component that reads `NEXT_PUBLIC_SERVER_URL` on a preview deployment gets an empty string and must fall back to the window origin.
