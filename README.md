<p align="center">
  <img src="docs/banner.svg" alt="Payload CMS Skills — Agent Skills that make coding agents build Payload CMS 3 and Next.js websites the same way every time." width="100%">
</p>

<p align="center">
  <a href="https://github.com/sponsors/RamezHany"><img src="https://img.shields.io/badge/Sponsor-My%20open%20source-%23EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="GitHub Sponsors"/></a>
  <a href="https://github.com/RamezHany/payload-cms-skills"><img src="https://img.shields.io/badge/Star-on%20GitHub-181717?style=for-the-badge&logo=github&logoColor=white" alt="Star on GitHub"/></a>
  <a href="https://skills.sh/RamezHany/payload-cms-skills"><img src="https://skills.sh/b/RamezHany/payload-cms-skills" alt="skills.sh installs"/></a>
</p>

# Payload CMS Skills

**What it is and who it's for:** Payload CMS Skills is a free, MIT-licensed library of 20 Agent Skills for developers and teams who use Cursor, Claude Code, Codex, OpenCode, Gemini CLI, or another agent that reads `SKILL.md` files to build Payload CMS 3 and Next.js websites. Created by [Ramez Hany](https://ramez-hany.com).

Agent Skills that make coding agents build **Payload CMS 3 + Next.js** websites the same way every time: started from the official template, with working live preview and saves, uploads that go straight from the browser, and guardrails for unattended runs.

The skills follow the open [Agent Skills](https://agentskills.io) format. They work in Cursor, Claude Code, Codex, OpenCode, Gemini CLI, and any other agent that reads `SKILL.md` files, regardless of which model runs them.

Documentation, including the phase list, is published at <https://ramezhany.github.io/payload-cms-skills/>.

<!-- skills-installs:start -->

📦 **40 total installs** on [skills.sh](https://skills.sh/RamezHany/payload-cms-skills) (updated daily).

<!-- skills-installs:end -->

## Why this exists

Generic agents building Payload sites tend to:

- scaffold from scratch instead of using the official template, then drift from Payload conventions
- implement live preview client-side only, which breaks drafts, locales, and caching
- fail saves on SQLite or in production because of transaction settings, missing migrations, or uploads that pass through a 4.5 MB serverless body limit
- loop for hours in unattended mode, rerun the same failing command, and write throwaway scripts that wander the machine

Each skill here is a short, ordered procedure with explicit file paths, verified snippets, decision tables, and a "Done when" checklist. Agents load only the skills a task needs, which keeps token use low.

## Frequently asked questions

**What is Payload CMS Skills?**

A free, MIT-licensed library of 20 Agent Skills that give coding agents ordered procedures for building Payload CMS 3 and Next.js websites.

**Who is it for?**

Developers and teams using Cursor, Claude Code, Codex, OpenCode, Gemini CLI, or another agent that reads `SKILL.md` files.

**How do I install one skill?**

Run `npx skills add RamezHany/payload-cms-skills --skill payload-live-preview` from the website project.

**Does it support Payload 4?**

Not yet. All skills stay on Payload 3.x until Payload 4 is stable and the migration work is done.

**How much does it cost?**

The library is free and MIT-licensed.

## How it compares

| Approach | What you get | Trade-off |
| --- | --- | --- |
| Starting from scratch | Full freedom over every file | Agents drift from Payload conventions; live preview, drafts, and cache rules must be reinvented |
| Official Payload skill alone | The complete Payload API reference | No phased stack decisions, free-tier limits, or unattended-run guardrails |
| Other skill packs | Broad framework guidance | Not pinned to verified Payload 3 + Next.js snippets with a save-and-persist test gate |
| Payload CMS Skills | 20 ordered skills, exact pins, and Done-when checks | Scoped to Payload 3 + Next.js + Turso on Vercel Hobby |

## Install

```bash
npx skills add RamezHany/payload-cms-skills
```

This installs every skill into the agent folders you pick. To install a single skill:

```bash
npx skills add RamezHany/payload-cms-skills --skill payload-live-preview
```

Manual install and per-tool paths are in [docs/INSTALL.md](docs/INSTALL.md).

## Use

Open the project and tell your agent:

> Use the `payload-project-kickoff` skill. The brief is in PROJECT.md.

The kickoff skill loads the guardrails, detects the scenario (new site, backend for an existing frontend, feature, or fix), writes a phased plan into `PROJECT.md`, and routes each phase to the right skill.

Two defaults ship with every build. A quiet footer signature — the credit text `Developed by Ramez Hany` linking to `https://ramez-hany.com`, with an optional logo that stays empty unless the user adds one — is seeded by `payload-seo-geo` in phase 4 after `site-settings` exists; at first setup the agent tells the user they may replace the name and link once. Before delivery, the `payload-testing` skill runs an 11-item final presence checklist; a missing item is fixed to its owning skill's spec or asked for, never marked done.

## Phases

The kickoff skill writes these into `PROJECT.md` and works on one phase at a time. Skip a phase the brief does not need. Keep this order.

A Figma URL adds a design handoff before phase 1. Motion, 3D, or a copied component adds the creative frontend step after that handoff and before bootstrap.

**Written.** Every phase in this table has its skill in this repository. Design, Creative, and phases 1 through 8 are available to install.

**Still open.** Payload 4, after it is stable. That is library work, not a client-site phase. Skills stay on Payload 3.x until the migration issue is closed. On a client site, the phases below still start unchecked in `PROJECT.md`.

| Phase | In this repo | Work | Skills |
| --- | --- | --- | --- |
| Design | Written | Only when the brief has a Figma file | `figma-handoff` |
| Creative | Written | Only when the design needs motion, 3D, or a copied component | `creative-frontend` |
| 1 | Written | Folder layout, and a refactor when the frontend already exists | `project-architecture` |
| 2 | Written | App shell and data model | `payload-bootstrap` |
| 3 | Written | Roles, admin brand, languages | `payload-auth-rbac`, `payload-admin-branding`, `payload-localization` |
| 4 | Written | Preview, media, SEO, legal pages | `payload-live-preview`, `payload-media`, `payload-seo-geo`, `payload-legal-trust` |
| 5 | Written | Forms, bookings, integrations, client MCP | `payload-forms-crm`, `payload-bookings-payments`, `payload-integrations`, `payload-mcp` |
| 6 | Written | Cache cost and speed | `payload-performance` |
| 7 | Written | Save, preview, and invalidation checks | `payload-testing` |
| 8 | Written | Vercel, migrations, env, cron | `payload-deploy-vercel` |

The same checklist is what the [project pack](project-pack/index.html) writes into `PROJECT.md`.

## Skills

| Skill | Use it for |
| --- | --- |
| [payload-project-kickoff](skills/payload-project-kickoff/SKILL.md) | Entry point: reads the brief, detects the scenario, plans phases, routes to skills |
| [agent-guardrails](skills/agent-guardrails/SKILL.md) | Hard rules for scope, shell use, loop breaking, secrets, and unattended runs |
| [project-architecture](skills/project-architecture/SKILL.md) | Canonical folder layout, code conventions, refactor-first playbook for existing frontends |
| [figma-handoff](skills/figma-handoff/SKILL.md) | Figma frames mapped onto locale routes, tokens in the existing theme |
| [creative-frontend](skills/creative-frontend/SKILL.md) | Free motion, 3D, and copied components after a license check |
| [payload-bootstrap](skills/payload-bootstrap/SKILL.md) | New project from the official template, or Payload added to an existing Next.js app |
| [payload-admin-branding](skills/payload-admin-branding/SKILL.md) | Admin panel that matches the site brand with minimal, upgrade-safe CSS |
| [payload-localization](skills/payload-localization/SKILL.md) | Content locales, RTL, admin language that follows the content locale, localized routes |
| [payload-live-preview](skills/payload-live-preview/SKILL.md) | Server-side live preview with drafts, autosave, locales, and cache bypass |
| [payload-media](skills/payload-media/SKILL.md) | Direct browser uploads (Cloudinary, R2, S3), in-browser WebP optimization, Mux video |
| [payload-seo-geo](skills/payload-seo-geo/SKILL.md) | SEO, AEO, GEO: metadata, JSON-LD, sitemap, `/llms.txt`, Summarize with AI links |
| [payload-legal-trust](skills/payload-legal-trust/SKILL.md) | Admin-editable policy pages, trust center, cookie consent, GDPR badge |
| [payload-forms-crm](skills/payload-forms-crm/SKILL.md) | Frontend forms (React Hook Form + Zod), leads collection, simple CRM, CSV export |
| [payload-bookings-payments](skills/payload-bookings-payments/SKILL.md) | Consultation booking with Paymob, Stripe, PayPal, or Tap, plus Google Calendar. Kashier and Fawry are documented but not verified |
| [payload-integrations](skills/payload-integrations/SKILL.md) | Resend, Mailgun, Google Sheets, Drive, Search Console, Turnstile |
| [payload-mcp](skills/payload-mcp/SKILL.md) | Optional MCP endpoint tuned for Vercel limits |
| [payload-auth-rbac](skills/payload-auth-rbac/SKILL.md) | Multiple admins, roles, field-level access, safe defaults |
| [payload-performance](skills/payload-performance/SKILL.md) | Caching and revalidation, bundle size, images, lazy loading, Core Web Vitals |
| [payload-testing](skills/payload-testing/SKILL.md) | Save-and-persist tests, live preview tests, save-failure diagnosis |
| [payload-deploy-vercel](skills/payload-deploy-vercel/SKILL.md) | Vercel Hobby limits, migrations in CI, env vars, cron, Turso |

These skills sit on top of the **official Payload skill**, which covers the full Payload API. The kickoff skill makes sure it is installed in the project, version-matched to Payload 3.

## Default stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js (latest stable, App Router) + Payload 3.x + Tailwind CSS |
| Database | libSQL / Turso through `@payloadcms/db-sqlite` |
| Hosting | Vercel (Hobby limits respected) |
| Images | Cloudinary, or Cloudflare R2 / S3, uploaded directly from the browser |
| Video | Mux (alternatives: Vimeo, unlisted YouTube) |
| Email | Resend, or Mailgun over SMTP |
| Client data | TanStack Query |
| Forms | React Hook Form + Zod |
| Payments | Paymob, Stripe, PayPal, Tap (Kashier and Fawry are not verified) |

Exact verified versions live in [versions.json](versions.json) for contributors. A `skills` CLI install does not copy that file into your project: the same pins ship with `agent-guardrails` as `references/versions.md`, and skills that install optional packages inline their exact `package@x.y.z`. A weekly workflow opens an issue when upstream versions drift.

## Mixing models

The skills are written so that smaller and cheaper models can follow them step by step. A setup that works well:

| Role | Example models |
| --- | --- |
| Design in Figma | Muse, Gemini |
| Build features | Gemini, Claude, Grok |
| Small scoped tasks | DeepSeek, Xiaomi MiMo, OpenCode Big Pickle |
| Review | Claude, Opus |

See [skills/payload-project-kickoff/references/model-roles.md](skills/payload-project-kickoff/references/model-roles.md).

## Repository layout

```text
skills/            one folder per skill (SKILL.md + references/ + assets/)
project-pack/      static brief form (no server)
scripts/           validator, upstream check, and the library MCP server
docs/              GitHub Pages site (index.html) plus architecture, install, roadmap, versions
.github/           CI workflows, issue and pull request templates
versions.json      verified package versions
```

## Project pack

Open [project-pack/index.html](project-pack/index.html) in a browser. It downloads `PROJECT.md`, `AGENTS.md`, and `skills-install.txt`. Nothing is uploaded. Details are in [project-pack/README.md](project-pack/README.md).

## Library MCP

This is a local stdio server for the skills in this repository. It is not the Payload MCP plugin inside a client website (`payload-mcp`).

```bash
node scripts/library-mcp.mjs
```

Point the editor at that command with the absolute path of this clone. The server speaks newline-delimited JSON-RPC (`2025-03-26` and `2024-11-05`) and exposes `list_skills`, `read_skill`, and `read_reference`. Confirm the config file path in the current editor docs before saving it.

```json
{
  "mcpServers": {
    "payload-cms-skills": {
      "command": "node",
      "args": ["<absolute-path-to-this-clone>/scripts/library-mcp.mjs"]
    }
  }
}
```

## Roadmap

Payload 4 waits until it is stable. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first; run `npm run validate` before opening a pull request.

## License

[MIT](LICENSE). The official Payload skill that projects install separately is MIT-licensed by Payload CMS, Inc.
