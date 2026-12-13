# Turnstile

Official validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

Official test keys: https://developers.cloudflare.com/turnstile/troubleshooting/testing/

The widget package is `@marsidev/react-turnstile` 1.7.0. The component is `Turnstile`. The site key prop is `siteKey`. `onSuccess` receives the token. `options.action`, `options.theme`, and `options.size` are the render options. A ref exposes `reset()`, `getResponse()`, and `isExpired()`. The form in the `payload-forms-crm` skill uses that ref.

## Server check

`src/lib/turnstile-build-checks.ts` — no `server-only` import, so plain Node can load it from `next.config.ts` or the Payload config module.

```ts
export const TEST_SECRETS = new Set([
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
])

export const TEST_SITE_KEYS = new Set([
  '1x00000000000000000000AA',
  '2x00000000000000000000AB',
  '1x00000000000000000000BB',
  '2x00000000000000000000BB',
  '3x00000000000000000000FF',
])

export function assertTurnstileKeysForBuild(): void {
  if (process.env.VERCEL_ENV !== 'production') return
  const secret = process.env.TURNSTILE_SECRET_KEY
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  if ((secret && TEST_SECRETS.has(secret)) || (siteKey && TEST_SITE_KEYS.has(siteKey))) {
    throw new Error('Cloudflare Turnstile test keys must not be used when VERCEL_ENV is production')
  }
}
```

`next.config.ts` loads `next.config` in plain Node, so import the guard from the build-checks module only. Never import `src/lib/turnstile.ts` there.

```ts
import { assertTurnstileKeysForBuild } from './src/lib/turnstile-build-checks'

assertTurnstileKeysForBuild()

const nextConfig: NextConfig = {}
export default nextConfig
```

`src/lib/turnstile.ts` — the server-only verification module. Keep `verifyTurnstile` here; it is loaded from the Next.js app graph.

```ts
import 'server-only'
import { TEST_SECRETS } from './turnstile-build-checks'

type Siteverify =
  | { success: true; hostname?: string; action?: string }
  | { success: false; 'error-codes'?: string[] }

export async function verifyTurnstile(token: string, remoteIp: string | undefined, expectedAction = 'lead_submit'): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret || token.length === 0 || token.length > 2048) return false

  if (process.env.VERCEL_ENV === 'production' && TEST_SECRETS.has(secret)) {
    console.error('TURNSTILE_SECRET_KEY is a Cloudflare test secret on production')
    return false
  }

  let result: Siteverify
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: remoteIp }),
    })
    result = (await response.json()) as Siteverify
  } catch {
    return false
  }

  if (!result.success) return false
  if (TEST_SECRETS.has(secret)) return true

  const host = new URL(resolveServerURL()).hostname
  if (!host || result.hostname !== host) return false
  if (result.action !== expectedAction) return false
  return true
}
```

`secret`, `response`, and `remoteip` are the Siteverify fields. `remoteip` is optional. The token's maximum length is 2048 characters. It expires 300 seconds after it is issued. A second validation returns `timeout-or-duplicate` once the first redemption has propagated. Reset the widget after every submit so the next attempt gets a new token.

Test secrets always report hostname `example.com` and omit `action`. Skip the hostname and action checks for those three documented secrets only, and **never** on `VERCEL_ENV === 'production'`: `verifyTurnstile` returns `false` and logs one error if a test secret reaches production. Call `assertTurnstileKeysForBuild()` from `next.config.ts`, importing it only from `src/lib/turnstile-build-checks.ts`, so a production build fails when either key is a documented test key. The build-checks module must not import `server-only`: Next.js loads `next.config.ts` in plain Node without the React Server condition, and the Payload config module is also loaded outside that boundary.

Production must compare `hostname` to the site host returned by `resolveServerURL`, not to a host the browser sent, and must compare `action` to the `expectedAction` the caller passed. `verifyTurnstile(token, remoteIp, expectedAction)` defaults to `lead_submit` for the lead form; a builder or booking form passes the exact `options.action` its widget renders, for example `form_submit` for the builder form and `booking_hold` for the booking form in `payload-bookings-payments`. Keep this check: removing it drops a real anti-replay control.

`resolveServerURL` is the helper from `payload-deploy-vercel`'s environment reference. Put it in `src/utilities/getURL.ts` and import it into `src/lib/turnstile.ts` so it returns `NEXT_PUBLIC_SERVER_URL` on Production, the Vercel preview URL on Preview, and `http://localhost:3000` locally.

Do not log the token or the secret. On failure the caller returns `verification_failed`. The visitor sees the translated sentence from the form, not the Cloudflare error code.

Local `.env`:

```bash
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

To test the failure path, switch the secret to `2x0000000000000000000000000000000AA` and submit again. Switch it back before sharing the environment. Production uses the keys from the Cloudflare widget, and the widget's hostname list includes the production domain. Dummy keys work on localhost. Production keys should not allow localhost. Never copy these test values into the Vercel Production environment.
