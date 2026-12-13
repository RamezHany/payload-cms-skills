# Payload 3 admin anatomy

Use this map when designing the admin in Figma or styling it in code. Payload renders the shell and the list, edit, and version views; branding changes tokens, graphics, and slot content. The default in these skills is a custom collapsible Nav and a unified card dashboard, registered through `admin.components.Nav` and `admin.components.views.dashboard.Component`. Keep the stock layout only as the tier 1-2 fallback when a custom component is not possible. Do not redesign the list, edit, live preview, or version views unless `PROJECT.md` requires it.

## Shell

| Region | What it contains | Brandable through |
| --- | --- | --- |
| Nav (left sidebar; right in RTL) | Icon, collection and global links grouped by `admin.group`, logout | Default: the custom Server/Client Nav pair from `assets/AdminSidebar.tsx` and `assets/AdminSidebarClient.tsx`, registered as `admin.components.Nav`. Also uses `.nav*` classes, `--nav-width`, and the `Icon` graphic. Fallback: `.nav*` tokens, `beforeNavLinks` / `afterNavLinks` slots |
| App header (top bar) | Breadcrumbs (step nav), locale selector, account avatar | Tokens only |
| Main content | The current view | Tokens, view slots |

Height and spacing variables: `--app-header-height`, `--doc-controls-height`, `--gutter-h`, `--base`.

## Views

| View | Layout | Slots and customization points |
| --- | --- | --- |
| Login | Centered card with the `Logo` graphic, email and password | `graphics.Logo`, `beforeLogin`, `afterLogin` |
| Dashboard | Default: one clean card layout with KPI, section, sub-card, chip, pill, and banner patterns. Fallback: cards for each collection and global, grouped | Default: `assets/DashboardCards.tsx` registered as `admin.components.views.dashboard.Component`. Fallback: `beforeDashboard`, `afterDashboard` |
| List | Title, create button, search, filters, columns picker, table, pagination, bulk actions | `admin.defaultColumns`, field `admin.components.Cell`, `beforeList`, `beforeListTable`, `afterListTable`, `afterList` |
| Edit | Document controls bar (save draft, publish, preview, live preview toggle, status), main fields column, sidebar fields (`admin.position: 'sidebar'`), tabs | Field components, `beforeDocumentControls`, `edit.Upload` for uploads |
| Live preview | Split view: fields on one side, iframe on the other, breakpoint selector | `admin.livePreview.breakpoints` |
| Versions | Version list and diff view | Tokens only |
| Account | User fields, language picker, theme picker | Tokens only |

## Field anatomy

Each field renders: label, optional description, input, error message. Layout fields (`row`, `tabs`, `collapsible`, `group`) arrange them. Use `admin.width` on fields inside a `row` for side-by-side inputs. Use `admin.description` for editor guidance instead of custom help components.

## Design rules for the admin

1. Brand: logo, icon, accent color, nav colors, typography, radius, dashboard card content, login message.
2. Keep: the grouped collection and global links whether the Nav is custom or stock, list tables, edit layout, document controls, and live preview split. A custom Nav may replace the stock navigation, but it must respect `visibleEntities`, `admin.hidden`, and permissions.
3. Contrast: body text and nav links at least 4.5:1 against their backgrounds, in every enabled theme.
4. RTL: the nav moves to the right and the layout mirrors automatically for RTL admin languages. Do not design a separate RTL layout; check that icons and the logo still work mirrored. For the mobile drawer, a closed `aside.nav` must be off-screen on the right in RTL: use `html[dir='rtl'] aside.nav { transform: translateX(100%) }` alongside the LTR `-100%` rule, and keep the open state at `translateX(0)` for both. Use logical border radii on the active indicator.
5. Density: Payload's spacing scale is based on `--base`. Do not redesign spacing per component.
6. States: design hover, focus-visible, active (current page), and disabled states for nav links and primary buttons only. Everything else inherits.

## What a design handoff for the admin contains

- Brand tokens: accent, accent hover, accent contrast, nav background, nav text, nav muted text, font family, radius small, medium, and large.
- Logo (wide) and icon (square) as SVG.
- Dashboard card content: KPI labels and values, section links, mini breakdown labels, and chips. Quick links stay inside the unified card layout.
- Collection groups and their order.
- Screenshots of the login, dashboard, list, and edit views with tokens applied, in each enabled theme.
