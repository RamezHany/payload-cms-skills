# Verified package pins

This table ships **inside the `agent-guardrails` skill**. The `skills` CLI installs skill folders, not the repository-root `versions.json`, so after a CLI install this file is the reachable pin source. The repository-root `versions.json` is the source of truth when editing this library; both are updated in the same pull request.

Install exact `package@version` specs from this table. Never use `@latest`, a floating `@3`, or `pnpm view <package> version` to choose a version for a client project. If a skill inlines a pin in a command, that number is the same as this table.

| Package | Version |
| --- | --- |
| `payload` | 3.94.2 |
| `@payloadcms/next` | 3.94.2 |
| `@payloadcms/db-sqlite` | 3.94.2 |
| `@payloadcms/richtext-lexical` | 3.94.2 |
| `@payloadcms/ui` | 3.94.2 |
| `@payloadcms/live-preview-react` | 3.94.2 |
| `@payloadcms/plugin-seo` | 3.94.2 |
| `@payloadcms/plugin-form-builder` | 3.94.2 |
| `@payloadcms/plugin-import-export` | 3.94.2 |
| `@payloadcms/plugin-mcp` | 3.94.2 |
| `@payloadcms/storage-s3` | 3.94.2 |
| `@payloadcms/email-resend` | 3.94.2 |
| `@payloadcms/email-nodemailer` | 3.94.2 |
| `next` | 16.5.0 |
| `sharp` | 0.35.6 |
| `graphql` | 16.15.0 |
| `next-intl` | 4.16.2 |
| `zod` | 4.6.7 |
| `react-hook-form` | 7.92.0 |
| `@hookform/resolvers` | 7.0.10 |
| `@tanstack/react-query` | 5.108.4 |
| `@libsql/client` | 0.18.0 |
| `payload-cloudinary` | 2.4.0 |
| `@oversightstudio/mux-video` | 1.4.1 |
| `@mux/mux-player-react` | 3.14.1 |
| `@googleapis/calendar` | 20.2.0 |
| `@googleapis/sheets` | 18.1.3 |
| `@googleapis/drive` | 27.1.0 |
| `@googleapis/searchconsole` | 11.0.1 |
| `libphonenumber-js` | 1.13.17 |
| `google-auth-library` | 11.3.4 |
| `vanilla-cookieconsent` | 3.3.0 |
| `stripe` | 23.2.0 |
| `create-payload-app` | 3.94.2 |
| `create-next-app` | 16.5.0 |
| `shadcn` | 4.23.1 |
| `lucide-react` | 1.86.0 |
| `react-aria-components` | 1.23.0 |
| `@marsidev/react-turnstile` | 1.6.4 |
| `ics` | 3.12.1 |

## Watch rules

- `graphql` follows the `peerDependencies` range of the pinned `payload` (3.94.2 requires `^16.8.1`). Do not move it past that range while Payload stays on 3.x.
- Payload 4 is not stable. When `latest` reaches 4.x, open a migration issue before changing any skill.
