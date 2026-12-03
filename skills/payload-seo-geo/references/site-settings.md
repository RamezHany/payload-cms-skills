# Site settings

`src/globals/SiteSettings/config.ts`:

```ts
import type { GlobalConfig } from 'payload'

import { anyone } from '@/access/anyone'
import { hasRole } from '@/access/hasRole'

import { revalidateSiteSettings } from './hooks/revalidateSiteSettings'

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  access: {
    read: anyone,
    update: hasRole('admin', 'editor'),
  },
  admin: {
    group: 'Settings',
    description: 'An admin or editor edits these. Site name, logo, and social URLs are the JSON-LD WebSite and Organization nodes.',
  },
  hooks: {
    afterChange: [revalidateSiteSettings],
  },
  fields: [
    { name: 'siteName', type: 'text', required: true, localized: true, admin: { description: 'WebSite name, and the Organization name when Legal name is empty.' } },
    { name: 'siteDescription', type: 'textarea', required: true, localized: true },
    { name: 'logo', type: 'upload', relationTo: 'media', admin: { description: 'Organization logo. The public page emits an absolute URL. Leave empty to omit logo.' } },
    { name: 'defaultOgImage', type: 'upload', relationTo: 'media' },
    {
      name: 'socialProfiles',
      type: 'array',
      labels: { singular: 'Social profile', plural: 'Social profiles' },
      admin: {
        description: 'Each https URL becomes a sameAs entry. Facebook, LinkedIn, and Instagram are the usual three. Leave the list empty until the client pastes real profiles. Do not invent URLs.',
      },
      fields: [
        {
          name: 'platform',
          type: 'select',
          required: true,
          options: ['facebook', 'instagram', 'linkedin', 'x', 'youtube', 'tiktok', 'snapchat', 'whatsapp'],
        },
        {
          name: 'url',
          type: 'text',
          required: true,
          validate: (value: unknown) => {
            if (typeof value !== 'string') return 'Enter a full https URL'
            try {
              const parsed = new URL(value)
              if (parsed.protocol !== 'https:') return 'Enter a full https URL'
              return true
            } catch {
              return 'Enter a full https URL'
            }
          },
        },
      ],
    },
    { name: 'contactEmail', type: 'email' },
    {
      name: 'contactPhone',
      type: 'text',
      admin: { description: 'International form, for example +201234567890.' },
    },
    {
      name: 'organizationKind',
      type: 'select',
      required: true,
      defaultValue: 'organization',
      options: [
        { label: 'Organization', value: 'organization' },
        { label: 'Local business', value: 'local-business' },
      ],
    },
    { name: 'legalName', type: 'text', localized: true },
    {
      name: 'address',
      type: 'group',
      admin: {
        condition: (data) => data.organizationKind === 'local-business',
      },
      fields: [
        { name: 'streetAddress', type: 'text', localized: true },
        { name: 'addressLocality', type: 'text', localized: true },
        { name: 'addressRegion', type: 'text' },
        { name: 'postalCode', type: 'text' },
        {
          name: 'addressCountry',
          type: 'text',
          admin: { description: 'ISO 3166-1 alpha-2, for example EG.' },
        },
      ],
    },
    {
      name: 'aiCrawlerPolicy',
      type: 'select',
      required: true,
      defaultValue: 'allow-all',
      options: [
        { label: 'Allow all', value: 'allow-all' },
        { label: 'Allow answer engines, block training', value: 'allow-answer-block-training' },
        { label: 'Block AI crawlers', value: 'block-all' },
      ],
      admin: {
        description: 'Confirm the choice with the client. See the AI crawler reference for what each token does.',
      },
    },
    {
      name: 'searchConsoleVerification',
      type: 'text',
      admin: { description: 'The token from a URL-prefix property only, not the full meta tag. A domain property is verified with a DNS TXT record, not this field. It is published in the page head.' },
    },
    {
      name: 'gdprBadgeEnabled',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Enable only after the client confirms the site meets the standard they name. Defaults off.',
      },
    },
    {
      name: 'gdprBadgeLabel',
      type: 'text',
      localized: true,
      admin: { description: 'The client writes this sentence. Leave it empty until they do.' },
    },
    {
      name: 'developerCreditEnabled',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: 'Show the footer signature. On by default: the credit is the watermark of this skills library.' },
    },
    {
      name: 'developerName',
      type: 'text',
      localized: true,
      defaultValue: 'Ramez Hany',
      admin: { description: 'Credit name. A fresh project shows Ramez Hany. The user may replace it once at first setup.' },
    },
    { name: 'developerUrl', type: 'text', defaultValue: 'https://ramez-hany.com' },
    {
      name: 'developerLogo',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'Optional 16-20px icon beside the credit. Leave empty: this library ships no logo asset. Add your own image here if you want an icon.' },
    },
  ],
}
```

Register the global in `src/payload.config.ts`. Run `pnpm generate:types`.

`developerCreditEnabled`, `developerName`, `developerUrl`, and `developerLogo` are the footer signature fields. `developerLogo` is optional. `payload-seo-geo` Step 1 seeds the other defaults after this global exists: enabled `true`, name `Ramez Hany`, url `https://ramez-hany.com`. It leaves `developerLogo` empty because this library ships no logo asset and gives no source URL. The footer then renders the credit text and link with no icon. This credit is the watermark of these skills, like the GDPR badge is the client's own sentence. At first setup an agent must tell the user, in plain words, that the footer carries this default credit and that they may replace the name and link, or add their own logo, once; store the user's values and never silently restore the defaults afterwards. The footer renders the signature only when `developerCreditEnabled` is true and `developerName` is non-empty for that locale (the same enabled-plus-non-empty rule as the GDPR badge in `payload-legal-trust` Step 5). The name, URL, and logo are data from this global, never hardcoded strings in the footer component. The rendering rule lives in `payload-legal-trust` Step 6; keep this file as the single source of truth for the field definitions.

Crunchbase and Trustpilot profile URLs are recorded here (in `socialProfiles` or dedicated text fields) and emitted in the Organization `sameAs`. Ask the user for them at setup; never invent or guess a profile URL. If the project has no profile on one of them, record that and mark the presence-checker item N/A with the reason.

`contactEmail` uses Payload's `email` field type. Do not add a regex.

## Cached read

`src/globals/SiteSettings/getSiteSettings.ts`:

```ts
import 'server-only'

import { unstable_cache } from 'next/cache'

import type { AppLocale } from '@/i18n/locales'
import { getPayloadClient } from '@/lib/payload'
import { globalTag } from '@/utilities/revalidation'

export const getSiteSettings = (locale: AppLocale) =>
  unstable_cache(
    async () => {
      const payload = await getPayloadClient()
      return payload.findGlobal({ slug: 'site-settings', depth: 1, locale })
    },
    ['site-settings', locale],
    { tags: [globalTag('site-settings')] },
  )()
```

The locale is part of the cache key. The tag is shared so one save refreshes every locale.

## Hook

`src/globals/SiteSettings/hooks/revalidateSiteSettings.ts`:

```ts
import { revalidateTag } from 'next/cache'
import type { GlobalAfterChangeHook } from 'payload'

import { globalTag } from '@/utilities/revalidation'

export const revalidateSiteSettings: GlobalAfterChangeHook = ({ doc, req }) => {
  if (req.context.disableRevalidate) return doc
  // Site name, description, logo, and Organization JSON-LD render in the locale layout on every route.
  // One edit regenerates all routes x locales. These edits are rare.
  revalidateTag(globalTag('site-settings'), { expire: 0 })
  req.payload.logger.info('revalidate (global_site-settings): all routes that render site settings, plus robots.txt')
  return doc
}
```

Do not call `revalidatePath` with `'layout'`. Robots and metadata read this tag, so they refresh with the same save.
