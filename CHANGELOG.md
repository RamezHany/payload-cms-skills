# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and version numbers follow [Semantic Versioning](https://semver.org/). This is a documentation version: it identifies the state of `master` and is recorded in `package.json`. No Git tag or GitHub Release is published for it; use the commit SHA to pin a build. See [SECURITY.md](SECURITY.md) for the support boundary.

## [1.3.1] - 2026-12-03

Risk-audit and audit follow-up fixes merged after 1.3.0 (#205 to #207, #213 to #228; PRs #209 to #211, #230 to #245).

### Security

- Shared access helpers reject non-`users` principals so a leaked MCP API key cannot pass `Boolean(user)` REST writes (#213).
- MCP API keys stay out of tracked workspace config (#215).
- Admins bind MCP keys only to `mcp-agent` owners (#214).
- Turnstile test keys are rejected on production (#222).
- Google Drive oauth scopes stay narrow; full `drive` needs an explicit Production flag (#224).
- Form-builder recipient fields reject submission tokens (`{{`) (#225).
- HSTS defaults without `includeSubDomains` (#227).
- Consent-gated analytics stay in place instead of `@next/third-parties` (#223).

### Fixed

- Per-IP limiters count only created rows (#205).
- Webhook idempotency test uses an accepted signature (#206).
- `schedulePublish` removed from the website template collections (#207).
- Template seed route removed before production (#216).
- Atomic `db.updateOne` for booking compare-and-set (#217).
- Restore points and rebuild proofs required before SQLite migrate (#218).
- Existing values copied when fields become localized on SQLite (#219).
- Production Turso token kept out of local `.env` (#220).
- Separate media buckets required per environment (#221).
- Retention purge cron and erasure runbook (#226).
- `add-to-existing-app` installs pinned to `versions.json` (#228).

## [1.3.0] - 2026-12-03

Features and fixes from the 68 reviewed issues #11 to #78 (PRs #79 to #147), plus the audit-fix pass for issues #148 to #175 (PRs #177 to #204).

### Added

- Footer signature defaults in `site-settings`, a one-time first-setup choice, and a final presence check (#11).
- A collapsible custom admin sidebar and a unified card dashboard, with starter assets registered through `admin.components.Nav` and `admin.components.views.dashboard.Component` (#29).
- React Aria Components as the recommended accessible primitive layer for admin and frontend controls (#30).
- The optional `mcp-agent` role for `payload-mcp`, defined in `payload-auth-rbac` (#167).

### Changed

- Refreshed the verified package pins and aligned `package.json`, this changelog, and the MCP server version (#12, #25).
- Reused one server-origin helper across server code and kept the Production canonical-host rule (#13).
- Narrowed the Local API access rule for validated public writes and aligned the core setup instructions (#73, #77).
- Hardened the validator (required metadata, inline paths, portable commands, malformed links) and the weekly drift workflow (#28, #70, #71, #72, #78).
- Aligned wording and examples across SEO and GEO, forms and legal pages, media, deploy, and testing (#74, #75, #76, #77).
- Seeded footer signature defaults in phase 4 with `payload-seo-geo`, after `site-settings` exists, and made the signature logo optional (#148, #149).
- Refreshed pins to Payload 3.94.2 and Next 16.5.0, pinned scaffold and starter packages to `versions.json`, and aligned package, changelog, and MCP versions (#150, #162, #164, #175).
- Used `resolveServerURL` for every server-side origin (#151).
- Narrowed the `overrideAccess: false` rule, let admins write media, and stated the real cause of the services read error (#163, #172, #174).
- Hardened the validator and library MCP server: scoped inline paths, portable Windows commands, and replies to invalid JSON-RPC batches (#156, #157, #171).
- Synced Project Pack rules with the current setup and added the missing image-transform and IP-hash-salt env rows (#166, #173).
- Aligned the admin starter with the default custom Nav and dashboard, nav groups, the mobile drawer, and all 21 elevation steps (#158 to #161).

### Fixed

- Preview and sitemap URLs, `robots.txt` sitemap lines, and Search Console URL-prefix verification (#13, #14, #37).
- Booking holds: Turnstile action and rate-limit order, idempotency keys and expiry, amount handling, compare-and-set retries, refund slot keys, and provider references (#15, #40, #44, #60 to #66).
- Provider guidance: Kashier and Fawry verification status, PayPal SDK pin, Tap amount scanning, and the Stripe client and currency claims (#16, #17, #27, #59, #63, #65).
- Portable Done-when commands, localized metadata, cookie-banner escaping, Playwright base URLs and env typing, and reduced-motion reads in a client island (#18 to #23, #46).
- Official Payload skill install paths, first-user roles, services drafts, sitemap published filter, JSON-LD LocalBusiness, lead form `pageUrl`, legal write gating, and form-builder email exposure (#24, #31, #32, #35, #36, #38, #39, #41).
- Lead follow-up `findByID`, Hobby cron limits, CSP directives, image loader transform base, locale sync, malformed YouTube URLs, and OptimizedUpload (#42, #43, #45, #47 to #50).
- MCP least-privilege API keys, JSON-RPC batch replies, and `list_skills` handling of folders without `SKILL.md` (#51, #67, #68).
- Revalidation factories, Vitest server-only aliasing, the expire-holds cron helper, Mux CSP sources, and webhook body reads (#52 to #56).
- Project Pack downloads, validator malformed escapes, drift issue de-duplication, and upstream request timeouts (#69 to #72).
- Booking holds: added the missing schema fields, checked the per-IP rate limit before Turnstile, and verified holds with a dedicated Turnstile action (#152 to #154).
- Removed `schedulePublish` and the nonexistent jobs cron pointer from live preview (#165).
- Built the Stripe client lazily inside provider calls (#168).
- Required a unique prefixed `providerEventId` and checked the provider before refunds (#169).
- Kept `publicToken` out of gateway return URLs (#170).
- Disabled unverified Kashier and Fawry (#155).

## [1.2.2] - 2026-11-20

### Changed

- The SEO skill builds the WebSite and Organization JSON-LD graph from Site settings. An admin edits the site name, logo, and social URLs in that global.

## [1.2.1] - 2026-11-20

### Changed

- README, the Pages site, and the roadmap say Design, Creative, and phases 1 through 8 are written. Payload 4 is the remaining library work. A client project still starts those phases unchecked.

## [1.2.0] - 2026-11-20

### Added

- Static documentation site in `docs/index.html` for GitHub Pages. The phase list is the main section. The published URL is `https://ramezhany.github.io/payload-cms-skills/`.

## [1.1.0] - 2026-11-20

### Added

- README phase table for the kickoff order, including design handoff and creative frontend when the brief needs them.
- `figma-handoff` and `creative-frontend` skills. Free libraries only, with a license record checked on 2026-11-20. Paid and Pro components stay out. recent.design stays blocked until its page states a license.
- Static Project Pack page that downloads `PROJECT.md`, `AGENTS.md`, and the skills install command.
- Stdio MCP server (`scripts/library-mcp.mjs`) that lists skills and reads one skill or one reference file.

## [1.0.0] - 2026-11-20

### Added

- Focused skills in the Agent Skills format under `skills/`, replacing the single `SKILL.md`.
- `payload-project-kickoff` router skill with a `PROJECT.md` template and model role guidance.
- `agent-guardrails` skill for scope control, shell limits, loop breaking, and unattended runs.
- `project-architecture` skill with a canonical folder layout and a refactor-first playbook.
- Payload skills for bootstrap, admin branding, localization, live preview, media, SEO and GEO, legal and trust pages, forms and CRM, bookings and payments, integrations, MCP, auth and RBAC, performance, testing, and Vercel deployment.
- Skill validator and weekly upstream version check in GitHub Actions.
- Contributor documentation, issue templates, and pull request template.

### Changed

- All guidance pinned to Payload 3.x stable (verified 3.94.0) and Next.js 16.
- SQLite configuration keeps Payload's default transaction behavior; `transactionOptions: {}` is no longer recommended.
- Cache revalidation uses the two-argument `revalidateTag` required by Next.js 16.
- Cache invalidation is designed as a metered cost, based on a production audit where a site used 72% of the Vercel Hobby ISR write allowance: no shared tags on content queries, no layout-wide revalidation for ordinary content, per-document targets functions, media uploads that revalidate nothing, no time-based revalidation on pages covered by targets, and an invalidation map in `PROJECT.md`.
- Uploads go directly from the browser to storage instead of through serverless functions.

### Removed

- Legacy `SKILL.md` and `reference/` folder, including links to files that did not exist.
