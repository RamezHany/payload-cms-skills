# Google Sheets, Drive, and Search Console

Install the exact pins: `pnpm add @googleapis/sheets@18.3.0 @googleapis/drive@27.1.0 @googleapis/searchconsole@11.1.0 google-auth-library@11.4.0`. These numbers are also in the pin table shipped with `agent-guardrails`.

## Auth

`src/lib/google.ts` starts with `import 'server-only'`.

```ts
import 'server-only'

import { Readable } from 'node:stream'

import { JWT, OAuth2Client } from 'google-auth-library'
import { drive } from '@googleapis/drive'
import { searchconsole } from '@googleapis/searchconsole'
import { sheets } from '@googleapis/sheets'

import { escapeSpreadsheetCell } from '@/utilities/escapeSpreadsheet'
import { getPayloadClient } from '@/lib/payload'

type GoogleAuthMode = 'service-account' | 'oauth'

function privateKeyFrom(name: 'GOOGLE_PRIVATE_KEY' | 'GOOGLE_CALENDAR_PRIVATE_KEY'): string {
  const raw = process.env[name] ?? ''
  const unquoted = raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw
  return unquoted.split('\\n').join('\n')
}

export function privateKey(): string {
  return privateKeyFrom('GOOGLE_PRIVATE_KEY')
}

function firstEnv(calendar: boolean, overrideName: string, sharedName: string): string | undefined {
  if (calendar && process.env[overrideName]) return process.env[overrideName]
  return process.env[sharedName]
}

function readMode(calendar: boolean): GoogleAuthMode | null {
  const selected = calendar
    ? process.env.GOOGLE_CALENDAR_AUTH_MODE || process.env.GOOGLE_AUTH_MODE
    : process.env.GOOGLE_AUTH_MODE
  switch (selected) {
    case 'service-account':
    case 'oauth':
      return selected
    default:
      return null
  }
}

export function googleCredentialsReady(calendar = false): boolean {
  const mode = readMode(calendar)
  switch (mode) {
    case 'oauth':
      return Boolean(
        firstEnv(calendar, 'GOOGLE_CALENDAR_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_ID') &&
          firstEnv(calendar, 'GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_CLIENT_SECRET') &&
          firstEnv(calendar, 'GOOGLE_CALENDAR_OAUTH_REFRESH_TOKEN', 'GOOGLE_OAUTH_REFRESH_TOKEN'),
      )
    case 'service-account':
      return Boolean(
        firstEnv(calendar, 'GOOGLE_CALENDAR_CLIENT_EMAIL', 'GOOGLE_CLIENT_EMAIL') &&
          (calendar && process.env.GOOGLE_CALENDAR_PRIVATE_KEY
            ? process.env.GOOGLE_CALENDAR_PRIVATE_KEY
            : process.env.GOOGLE_PRIVATE_KEY),
      )
    case null:
      return false
    default: {
      const unhandled: never = mode
      return unhandled
    }
  }
}

export function googleAuth(
  scopes: string[],
  options?: { calendar?: boolean; subject?: string },
): JWT | OAuth2Client {
  const calendar = options?.calendar === true
  const mode = readMode(calendar)
  switch (mode) {
    case 'oauth': {
      const auth = new OAuth2Client(
        firstEnv(calendar, 'GOOGLE_CALENDAR_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_ID'),
        firstEnv(calendar, 'GOOGLE_CALENDAR_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_CLIENT_SECRET'),
      )
      auth.setCredentials({
        refresh_token: firstEnv(calendar, 'GOOGLE_CALENDAR_OAUTH_REFRESH_TOKEN', 'GOOGLE_OAUTH_REFRESH_TOKEN'),
      })
      return auth
    }
    case 'service-account':
      return new JWT({
        email: firstEnv(calendar, 'GOOGLE_CALENDAR_CLIENT_EMAIL', 'GOOGLE_CLIENT_EMAIL'),
        key:
          calendar && process.env.GOOGLE_CALENDAR_PRIVATE_KEY
            ? privateKeyFrom('GOOGLE_CALENDAR_PRIVATE_KEY')
            : privateKey(),
        scopes,
        subject: options?.subject,
      })
    case null:
      throw new Error('Google auth mode must be service-account or oauth')
    default: {
      const unhandled: never = mode
      throw new Error(`Unhandled Google auth mode: ${String(unhandled)}`)
    }
  }
}
```

`JWT` takes `email`, `key`, `scopes`, and an optional `subject` (`google-auth-library` 11.4.0). `OAuth2Client` takes the client id and secret, then `setCredentials({ refresh_token })`. Do not pass `keyFile`. The key file is not on the server.

Sheets, Drive, and Search Console call `googleAuth(scopes)`. Calendar calls `googleAuth(scopes, { calendar: true, subject })`. `subject` is the Workspace user to impersonate. The OAuth branch ignores it. A calendar override env var is used only when that calendar account is not the Sheets account. Leave the override empty to reuse the shared credential.

Do not log `privateKey()` or a client email together with a request. When `googleCredentialsReady()` is false, log "Google credentials are missing" and return.

## Sheets

```ts
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets'

export async function appendLeadRow(leadId: number | string): Promise<void> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_LEAD_ID
  if (!spreadsheetId || !googleCredentialsReady()) return

  const payload = await getPayloadClient()
  // Payload 3 findByID throws NotFound by default. disableErrors returns null,
  // so the guard below quietly skips a lead deleted before the after() callback.
  const lead = await payload.findByID({ collection: 'leads', id: leadId, depth: 0, overrideAccess: true, disableErrors: true })
  if (!lead) return

  const row = [
    lead.createdAt,
    lead.locale,
    lead.source,
    lead.name,
    lead.email,
    lead.phone ?? '',
    lead.message,
    lead.pageUrl ?? '',
    lead.utmSource ?? '',
    lead.utmMedium ?? '',
    lead.utmCampaign ?? '',
    lead.utmTerm ?? '',
    lead.utmContent ?? '',
    lead.status,
  ].map(escapeSpreadsheetCell)

  const client = sheets({ version: 'v4', auth: googleAuth([SHEETS_SCOPE]) })
  let lastError: unknown
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await client.spreadsheets.values.append({
        spreadsheetId,
        range: 'Leads!A1',
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: [row] },
      })
      return
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 200 * attempt))
    }
  }
  payload.logger.error(`lead ${leadId} sheet append failed: ${lastError instanceof Error ? lastError.name : 'error'}`)
}
```

Header row, in this order: created at, locale, source, name, email, phone, message, page URL, utm source, utm medium, utm campaign, utm term, utm content, status. The person who owns the sheet writes that header once. Append finds the table at `Leads!A1`.

`valueInputOption: 'RAW'` is the Sheets enum that stores values without parsing. `INSERT_ROWS` inserts a row instead of overwriting the next blank-looking cells. Both are in the spreadsheets.values.append reference.

The `escapeSpreadsheet` helper lives in the `payload-forms-crm` skill. If this file is added first, copy that helper into `src/utilities/escapeSpreadsheet.ts` before importing it.

## Drive

```ts
const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive'

export async function uploadToSharedDrive(filename: string, mimeType: string, body: Buffer): Promise<string | null> {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID
  if (!folderId) return null

  const mode = process.env.GOOGLE_AUTH_MODE
  const scope =
    mode === 'oauth' && process.env.GOOGLE_DRIVE_FULL_SCOPE !== 'true'
      ? DRIVE_FILE_SCOPE
      : DRIVE_SCOPE

  const client = drive({ version: 'v3', auth: googleAuth([scope]) })
  const created = await client.files.create({
    supportsAllDrives: true,
    fields: 'id',
    requestBody: { name: filename, parents: [folderId] },
    media: { mimeType, body: Readable.from(body) },
  })
  return created.data.id ?? null
}
```

In `oauth` mode, default to `drive.file`. Create the archive folder with that same token (or set `GOOGLE_DRIVE_FOLDER_ID` to a folder the app created) so the refresh token cannot read or delete the rest of the account. Set `GOOGLE_DRIVE_FULL_SCOPE=true` only when `PROJECT.md` records that the folder must be a pre-existing human-created folder that needs full `drive`.

In `service-account` mode, `folderId` is a folder inside a Shared Drive, and the service account is a member of that drive (Contributor or Content manager). `supportsAllDrives: true` is required for shared drives (`drive.files.create` in `@googleapis/drive` 27.1.0). Uploading with no parent lands in the service account's My Drive, which has no quota and returns a storage error. Keep `supportsAllDrives: true` so a Shared Drive folder still works.

Do not use this for images on the public site. Those use the `payload-media` skill. Drive here is for an export file or a lead attachment the client asked to archive.

## Search Console

```ts
const WEBMASTERS_READONLY_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
const WEBMASTERS_SCOPE = 'https://www.googleapis.com/auth/webmasters'

export async function topQueries(): Promise<{ query: string; clicks: number; impressions: number }[]> {
  const siteUrl = process.env.SEARCH_CONSOLE_SITE_URL
  if (!siteUrl) return []

  const end = new Date()
  end.setUTCDate(end.getUTCDate() - 3)
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - 28)
  const day = (date: Date) => date.toISOString().slice(0, 10)

  const client = searchconsole({ version: 'v1', auth: googleAuth([WEBMASTERS_READONLY_SCOPE]) })
  const response = await client.searchanalytics.query({
    siteUrl,
    requestBody: {
      startDate: day(start),
      endDate: day(end),
      dimensions: ['query'],
      rowLimit: 10,
      type: 'web',
    },
  })

  return (response.data.rows ?? []).map((row) => ({
    query: row.keys?.[0] ?? '',
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
  }))
}

export async function submitSitemap(feedpath: string): Promise<void> {
  const siteUrl = process.env.SEARCH_CONSOLE_SITE_URL
  if (!siteUrl) return
  const client = searchconsole({ version: 'v1', auth: googleAuth([WEBMASTERS_SCOPE]) })
  await client.sitemaps.submit({ siteUrl, feedpath })
}
```

`searchanalytics.query` and `sitemaps.submit` are the method names on `@googleapis/searchconsole` 11.1.0. `requestBody`, `siteUrl`, and `feedpath` match that package's types. `rowLimit` max is 25000; this widget asks for 10. Query dates are Pacific Time on Google's side; shifting the window back three days avoids an empty "today".

The query widget uses `webmasters.readonly` only. Sitemap submit uses `webmasters`. Pass only that call's scope to `googleAuth`. For `oauth`, mint a refresh token with `webmasters.readonly` by default; add `webmasters` only when sitemap submit is enabled, or mint a separate token for submit. Do not reuse a Drive-scoped client for Search Console.

Render `topQueries()` from a server component behind admin auth. Cache it with `unstable_cache` and a tag that is not shared with content queries, for example `search-console-widget`, and revalidate that tag on a timer (`revalidate: 86400`) rather than on every lead or post save. Do not call `revalidatePath` for this widget.

`submitSitemap` is a manual admin action or a post-deploy step, not a per-request call. The sitemap URL must already return XML. `feedpath` is the full sitemap URL.
