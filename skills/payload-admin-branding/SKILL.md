---
name: payload-admin-branding
description: "Brand the Payload CMS 3 admin panel to match the website. Ships a modern default admin UI: collapsible custom sidebar, Light/Dark theme token system, branded login card, modern tables, and a unified clean card dashboard. Brand colors, logo assets, and collection/global slugs stay parameterized per project. Use when the client wants the admin to look like their brand, when designing or restyling the admin, or before creating any custom admin view."
license: MIT
metadata:
  version: "1.0.0"
---

# Payload admin branding

Goal: a fresh project built with these skills opens on a modern, branded admin — collapsible sidebar, Light/Dark parity, clean card dashboard — while brand colors, logo assets, and collection/global slugs come from `PROJECT.md`. Everything is delivered through documented CSS variables and component slots so Payload upgrades stay safe.

Before designing or styling, read [references/admin-anatomy.md](references/admin-anatomy.md). It describes the admin's regions and which parts may change.

## Default admin UI (modern pattern)

The default is the collapsible sidebar + unified clean card dashboard, not the stock-only minimal baseline. It uses:

- `assets/custom.scss`: the full Light/Dark token set (21-step neutral elevation scale, brand, and sidebar tokens), branded login wrap, primary buttons, modern `.table`, dashboard KPI/section/sub-card/chip styles, and the collapsible sidebar BEM layout.
- `assets/AdminSidebar.tsx` and `assets/AdminSidebarClient.tsx`: a Server/Client nav pair registered through `admin.components.Nav`.
- `assets/DashboardCards.tsx`: KPI, section, mini breakdown, chip, pill, and banner patterns registered through `admin.components.views.dashboard.Component`.

Keep the token structure intact per project; swap only the brand palette (`--brand-*`) at the top of `custom.scss`. Never hardcode a client name, logo path, or collection slug in the assets — those come from `PROJECT.md` and `admin.group`.

## Theme token system (Light & Dark parity)

`admin.theme` is `'all'` by default (each user chooses). `custom.scss` defines every token under `:root`, `[data-theme='light']`, `html[data-theme='light']`, `[data-theme='dark']`, and `html[data-theme='dark']`. Change all 21 `--theme-elevation-*` steps together for each theme; partial overrides produce unreadable contrast. Verify text contrast of at least 4.5:1 on nav, buttons, and cards in both themes. The shipped light `--sidebar-text-muted` and the matching `--theme-elevation-300` are `#526f7f` (5.33:1 on the white sidebar, 5.07:1 on the card); do not darken them back to `#5c7f8e`, which fails 4.5:1. Keep dark-theme values as shipped.

The mobile drawer at 1024px or less is anchored with `inset-inline-start` and hidden with a direction-aware transform: `translateX(-100%)` in LTR and `translateX(100%)` in RTL. A single physical `translateX(-100%)` leaves an RTL drawer visible over the content. Use logical border radii on the active indicator so the rounded edge follows the text direction.

The scale: `--theme-elevation-0` outer cards, `-50` inset sub-cards/chips/zebra rows, `-100` table headers/hover, `-150` 1px borders, `-200` interactive borders, `-250`/`-300` muted, `-400`/`-500` secondary text, `-800`/`-1000` high-emphasis ink. Both theme blocks define all 21 steps from `0` to `1000` in increments of `50`; the steps these assets do not use are still paired, so stock Payload components that use them keep the same palette. Sidebar tokens (`--sidebar-bg`, `--sidebar-border`, `--sidebar-text`, `--sidebar-text-muted`, `--sidebar-hover-bg`, `--sidebar-active-bg`, `--sidebar-active-color`, `--sidebar-card-bg`) drive the rail.

## Collapsible sidebar

Install the translations package at the same version as `payload` (from `versions.json`), if `payload-localization` has not already added it: `pnpm add @payloadcms/translations@<payload version>`. `AdminSidebar.tsx` imports `getTranslation` from it.

Register `AdminSidebar.tsx` as `admin.components.Nav` and run `pnpm generate:importmap`. The Server Component filters `collections` and `globals` with `visibleEntities`, `admin.hidden({ user })`, and `permissions`, then calls `groupNavItems(entities, permissions, i18n)` from `@payloadcms/ui/shared` (`EntityType.collection`, `EntityType.global`) with `i18n` from the server props. It maps each returned `NavGroupType` to the Client Component's shape: `label` goes through `getTranslation` from `@payloadcms/translations`, and each `entity` becomes `{ label: getTranslation(entity.label, i18n), href: '/admin/<entity.type>/<entity.slug>' }`. It prepends a fixed Dashboard item (`/admin`) and passes serialized `groups`, `dashboardItem`, and `user` to the Client Component. This respects Payload RBAC: never render a link the user cannot open.

The Client Component:

- Desktop (at least 1025px): `.template-default` becomes CSS Grid `var(--nav-width, 260px) minmax(0, 1fr)`, transitioning to `72px minmax(0, 1fr)` when `body[data-sidebar-collapsed='true']`; `aside.nav` is `position: sticky; top: 0; height: 100vh; z-index: 100`. Persist collapse in `localStorage`, sync `--nav-width`, call `useNav().setNavOpen(true)` on desktop mount, and hide Payload's `#nav-toggler`, `.nav__header`, `.nav__mobile-close`, and `.nav__wrap`.
- Mobile (at most 1024px): a fixed off-canvas drawer (260px, max-width 85vw, z-index 1000, `translateX(-100%)` to `translateX(0)` on `.nav--nav-open`, shadow `0 0 24px rgba(8, 45, 82, 0.25)`). Drive `.nav--nav-open` from `useNav().navOpen`, so Payload's restored `.template-default__nav-toggler-wrapper` hamburger opens the drawer. Call `setNavOpen(false)` on a link click and on a route change at this width; do not keep a second local open state.
- Anatomy (`.admin-sidebar` BEM): `__header` (32x32 icon, uppercase title and subtitle, 30x30 collapse toggle with `ChevronsLeft`/`ChevronsRight` from `lucide-react`), `__nav` (4px scrollbar, uppercase group titles swapped for a 1px divider when collapsed), `__item` (40px expanded with 18x18 slug-mapped Lucide icons and a `Layers` fallback; 44x44 centered collapsed; `.is-active` uses `--sidebar-active-bg` / `--sidebar-active-color` plus a 3px inline-start accent bar), `__footer` (user card with a gradient avatar and role label, logout link with a red hover).

## Unified clean card dashboard

Core rule: neutral elevation surfaces only. No colored top borders and no per-status pastel fills on KPI or status cards. Outer cards and KPIs use `--theme-elevation-0` with `1px solid var(--theme-elevation-150)`; inset sub-cards and chips use `--theme-elevation-50`.

- Shell: `padding: 12px 24px 40px`, system UI font stack; header row with `<h1>` (`1.65rem/800`), subtitle, a right-side status pill, and a `.btn--style-primary` CTA.
- KPI grid: `repeat(auto-fit, minmax(200px, 1fr))`, `gap: 16px`; each card a clickable `<Link>` with 3-tier type (12px label, 26px/800 value, 12px sub-label).
- Section cards: `--theme-elevation-0`, 12px radius, 20px padding, flex header with right-aligned action links.
- Mini breakdown: `repeat(auto-fit, minmax(135px, 1fr))`, `--theme-elevation-50`, 10px radius.
- Chips, count pills, inputs/selects, segmented toggles, semantic banners, and document `ui` field cards follow the patterns in `assets/DashboardCards.tsx`.

Data comes from the Payload Local API with `overrideAccess: false` and the current user; never hardcode counts.

## Global overrides

- Branded login (`.template-minimal`): centered `min-height: 100vh` with a radial accent glow; `.template-minimal__wrap` max-width 440px, 18px radius, soft shadow; `.login__brand` centered with a bottom divider.
- `.btn--style-primary`: `--brand-primary` / `--brand-primary-foreground`, 10px radius, hover `--brand-primary-hover`.
- `.table`: `border-collapse: separate`, 12px radius, uppercase `thead th`, zebra `tbody tr`, hover `--theme-elevation-100`.
- Optional client-facing chrome: hide `.doc-controls__meta-api-url`, `.payload__api-url`, `[class*='api-url']`, and `[data-tab='api']`.

## Accessible interactive primitives (React Aria)

When a custom admin dashboard, collapsible sidebar, or custom `ui` field needs an interactive control beyond stock Payload fields, use `react-aria-components` (Apache-2.0, https://react-aria.adobe.com/) as the recommended accessible primitive layer. It complements the collapsible sidebar and clean card dashboard above: style its `data-*` states with the `--theme-elevation-*`, `--brand-primary`, and `--sidebar-*` tokens so Light and Dark stay consistent.

- Collapsed 72px sidebar: `TooltipTrigger` + `Tooltip` on icon-only nav items.
- Dashboard forms and filters: `ComboBox` / `Select` for search, `DatePicker` / `Calendar` for scheduling, `ToggleButtonGroup` for mode switches, `Tabs` for dashboard views.
- Overlays and confirmations: `Dialog` / `Modal` / `Menu`.
- Keep primitives in `'use client'` leaf components; wire `RouterProvider` with Next.js navigation where needed and `I18nProvider` for RTL/localized projects. Install in the target website project only with `pnpm add react-aria-components@1.23.0` (the pin in `versions.json`).

## Customization tiers

| Tier | What | Risk | Use |
| --- | --- | --- | --- |
| 1 | CSS variables in `custom.scss` (tokens, fonts, radius, colors) | None | Always |
| 2 | Graphics (`Logo`, `Icon`), meta, component slots | Low | Always |
| 3 | `admin.components.Nav` sidebar pair, dashboard view | Medium | Default modern UI |
| 4 | Custom field components, custom cells | Medium | Only when a field needs special input |
| 5 | Replacing list or edit views | High | Only if `PROJECT.md` requires it |

The default modern UI uses tiers 1 to 3. Do not replace list or edit views unless the brief says so.

## Steps (mechanics)

1. Put `logo.svg` and `icon.svg` in `public/brand/`; create `Logo.tsx` / `Icon.tsx` Server Components (plain `<img>` with `width`, `height`, `alt`); register under `admin.components.graphics` and `admin.meta`; run `pnpm generate:importmap`.
2. Copy `assets/custom.scss` to `src/app/(payload)/custom.scss`; replace the `--brand-*` palette at the top with `PROJECT.md` values; keep the full elevation scale for both themes.
3. Copy `assets/AdminSidebar.tsx` and `assets/AdminSidebarClient.tsx` into `src/components/admin/`; register the server file as `admin.components.Nav`; add `lucide-react@1.91.0` (the pin in `versions.json`); run `pnpm generate:importmap`.
4. Copy the dashboard patterns from `assets/DashboardCards.tsx`; register the dashboard component as `admin.components.views.dashboard.Component`; run `pnpm generate:importmap`.
5. Group collections with `admin.group` (`Content`, `Leads & Bookings`, `Media`, `Settings`), hide technical collections from non-admins with `admin.hidden: ({ user }) => user?.role !== 'admin'`, and order collections in `buildConfig` by editor frequency.
6. Self-host the brand font (`woff2` in `public/fonts/`, `@font-face` in `custom.scss`, `--font-body` with a system fallback). Include an Arabic-glyph font for Arabic admin users.

Payload 3 wraps its own styles in the `payload-default` cascade layer, so unlayered rules in `custom.scss` win without `!important`. Never add `!important`.

## Stop and ask

- Brand colors fail contrast (below 4.5:1 on the nav background) in either theme. Propose an adjusted shade instead of shipping it.
- The project cannot add `lucide-react` or a custom Nav/view component (tier 3). Fall back to the tier 1-2 minimal baseline and record the reason in `PROJECT.md`.
- A logo asset, brand palette, or collection/global slug is missing from `PROJECT.md`.

## Done when

- [ ] Logo on login, icon in nav, favicon and title suffix set
- [ ] `custom.scss` sets the full Light/Dark token set, with all 21 `--theme-elevation-*` steps from `0` to `1000` in both theme blocks, plus the brand font, radius, login wrap, `.table`, buttons, and collapsible sidebar BEM styles without `!important`
- [ ] `AdminSidebar.tsx` / `AdminSidebarClient.tsx` are registered as `admin.components.Nav`, `pnpm generate:importmap` passes, and `pnpm tsc --noEmit` passes with no sidebar prop or label errors
- [ ] Dashboard KPI/section/sub-card/chip patterns are registered as `admin.components.views.dashboard.Component`
- [ ] Every admin screen (login, dashboard, list, edit, live preview, account) is readable in Light and Dark with contrast of at least 4.5:1, including the group titles, inactive nav labels and icons, role labels, and logout link on the sidebar, card, and hover surfaces
- [ ] Desktop grid collapse (at least 1025px) works with the state persisted; on a viewport at most 1024px, Payload's hamburger opens the drawer, a nav link closes it, and a route change closes it. With Arabic admin language (RTL), the closed drawer is fully off-screen on the right and opens from the right; no content is obscured in either direction
- [ ] No list or edit view is replaced unless `PROJECT.md` requires it
