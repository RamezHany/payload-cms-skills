# Verified package pins

This table ships **inside the `agent-guardrails` skill**. The `skills` CLI installs skill folders, not the repository-root `versions.json`, so after a CLI install this file is the reachable pin source. The repository-root `versions.json` is the source of truth when editing this library; both are updated in the same pull request.

Install exact `package@version` specs from this table. Never use `@latest`, a floating `@3`, or `pnpm view <package> version` to choose a version for a client project. If a skill inlines a pin in a command, that number is the same as this table.

| Package | Version |
| --- | --- |
| `payload` | 3.97.0 |
| `@payloadcms/next` | 3.97.0 |
| `@payloadcms/db-sqlite` | 3.97.0 |
| `@payloadcms/richtext-lexical` | 3.97.0 |
| `@payloadcms/ui` | 3.97.0 |
| `@payloadcms/live-preview-react` | 3.97.0 |
| `@payloadcms/plugin-seo` | 3.97.0 |
| `@payloadcms/plugin-form-builder` | 3.97.0 |
| `@payloadcms/plugin-import-export` | 3.97.0 |
| `@payloadcms/plugin-mcp` | 3.97.0 |
| `@payloadcms/storage-s3` | 3.97.0 |
| `@payloadcms/email-resend` | 3.97.0 |
| `@payloadcms/email-nodemailer` | 3.97.0 |
| `next` | 16.5.3 |
| `sharp` | 0.35.6 |
| `graphql` | 16.15.0 |
| `next-intl` | 4.17.5 |
| `zod` | 4.6.7 |
| `react-hook-form` | 7.94.0 |
| `@hookform/resolvers` | 7.0.34 |
| `@tanstack/react-query` | 5.108.11 |
| `@libsql/client` | 0.18.0 |
| `payload-cloudinary` | 2.4.0 |
| `@oversightstudio/mux-video` | 1.4.1 |
| `@mux/mux-player-react` | 3.14.1 |
| `@googleapis/calendar` | 20.2.0 |
| `@googleapis/sheets` | 18.3.0 |
| `@googleapis/drive` | 27.1.0 |
| `@googleapis/searchconsole` | 11.1.0 |
| `libphonenumber-js` | 1.13.19 |
| `google-auth-library` | 11.4.1 |
| `vanilla-cookieconsent` | 3.3.1 |
| `stripe` | 23.4.0 |
| `create-payload-app` | 3.97.0 |
| `create-next-app` | 16.5.3 |
| `shadcn` | 4.24.1 |
| `lucide-react` | 1.96.0 |
| `react-aria-components` | 1.23.0 |
| `@marsidev/react-turnstile` | 1.7.0 |
| `ics` | 3.14.0 |

## Watch rules

- `graphql` follows the `peerDependencies` range of the pinned `payload` (3.97.0 requires `^16.8.1`), so it stays at 16.x while npm `latest` is 17.
- `@googleapis/drive` stays at 27.1.0: npm `latest` 28.0.0 is a major bump that has not been re-verified against the Google reference.
- Payload 4 is not stable. When `latest` reaches 4.x, open a migration issue before changing any skill.
