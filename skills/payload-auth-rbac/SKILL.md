---
name: payload-auth-rbac
description: Multiple admins and role-based access control for Payload CMS 3 - users collection with typed roles saved to the JWT, first user becomes admin, collection and field access helpers, privilege escalation protection, login hardening, CSRF and CORS settings, and an access matrix for content, CRM, bookings, and settings. Use when adding admin users, roles, permissions, restricting who can edit or see data, or when saves fail with "You are not allowed to perform this action".
license: MIT
metadata:
  version: "1.0.0"
---

# Payload auth and RBAC

## Step 1: Define roles

Default roles. Adjust in `PROJECT.md` before coding.

| Role | Can do |
| --- | --- |
| `admin` | Everything, including users, settings, and technical collections |
| `editor` | Pages, posts, media, header, footer, SEO settings; legal pages except delete |
| `sales` | Leads and bookings: read and update status and notes; read services |
| `mcp-agent` | Optional. Only for the owner of a `payload-mcp` API key: find, create, and update drafts of pages, posts, and legal pages; read the header, footer, and site-settings globals. No delete, no users, leads, bookings, payments, or settings writes |

Access matrix:

| Collection or global | admin | editor | sales | mcp-agent | public |
| --- | --- | --- | --- | --- | --- |
| `users` | CRUD | read and update self | read and update self | none | none |
| `pages`, `posts` | CRUD | CRUD | read | create, read, update; no delete | read published |
| `legal-pages` | CRUD | create, read, update | read | create, read, update; no delete | read published |
| `categories` | CRUD | CRUD | read | none | read |
| `media` | CRUD | CRUD | read | none | read |
| `services` | CRUD | CRUD | read | none | read published |
| `leads` | CRUD | none | read, update | none | create (through server action only) |
| `bookings` | CRUD | none | read, update | none | none (server code creates them) |
| `payment-events` | read | none | none | none | none |
| `header`, `footer`, `site-settings`, `consent-settings` | update | update | read | read header, footer, site-settings only; none on consent-settings | read |
| `booking-settings` | update | none | read | none | read (through server code) |
| `redirects`, `forms` | CRUD | CRUD (`forms` delete: admin only) | none | none | read |
| `search` | read, update, delete | read, update, delete | none | none | read |

Add `mcp-agent` only when `payload-mcp` is enabled. Create a dedicated user with that role for each MCP key owner. The role limits what the MCP handler can do as that owner; the drafts-only rule comes from the MCP hook in that skill. Never give the key owner `admin`, and never demote the site admin to `mcp-agent` to satisfy the key form. The API-keys collection must let an admin set the `user` field (`payload-mcp` setup reference).

`services` has drafts (`versions.drafts`), so its public column is `read published`: `authenticatedOrPublished` filters on `_status`. Keep drafts on; that field is what lets the helper separate published from draft documents. Widening public read to `anyone` would expose drafts to anonymous visitors; it is not a fix for a read error. A "cannot be queried" error on `_status` means drafts were removed from that collection while `authenticatedOrPublished` still expects the field. Restore drafts or use an access rule that does not filter on `_status`.

## Step 2: Access helpers

`src/access/hasRole.ts`:

```ts
import type { Access, FieldAccess } from 'payload'

import type { User } from '@/payload-types'

export type Role = User['role']

export const hasRole =
  (...roles: Role[]): Access =>
  ({ req: { user } }) =>
    Boolean(user && user.collection === 'users' && roles.includes(user.role))

export const hasRoleField =
  (...roles: Role[]): FieldAccess =>
  ({ req: { user } }) =>
    Boolean(user && user.collection === 'users' && roles.includes(user.role))

export const adminOrSelf: Access = ({ req: { user } }) => {
  if (!user || user.collection !== 'users') return false
  if (user.role === 'admin') return true
  return { id: { equals: user.id } }
}
```

Replace the template's `authenticated` and `authenticatedOrPublished` helpers so they reject non-`users` principals the same way. Keep `anyone` as-is. Use `hasRole` for everything role-specific.

`src/access/authenticated.ts`:

```ts
import type { Access } from 'payload'

export const authenticated: Access = ({ req: { user } }) =>
  Boolean(user && user.collection === 'users')
```

`src/access/authenticatedOrPublished.ts`:

```ts
import type { Access } from 'payload'

export const authenticatedOrPublished: Access = ({ req: { user } }) => {
  if (user && user.collection === 'users') return true
  return { _status: { equals: 'published' } }
}
```

An API key from another auth collection (for example `payload-mcp-api-keys`) sets `req.user` to that key document, with `user.collection` equal to the key collection slug. It is not the owner user. Without the `collection === 'users'` check, `adminOrSelf` matches key id N to user id N, and `Boolean(user)` helpers treat the key as a staff user.

## Step 3: Users collection

`src/collections/Users/index.ts`:

```ts
import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'

import { adminOrSelf, hasRole, hasRoleField } from '@/access/hasRole'
import type { User } from '@/payload-types'

const firstUserIsAdmin: CollectionBeforeChangeHook<User> = async ({ data, operation, req }) => {
  if (operation !== 'create') return data
  const { totalDocs } = await req.payload.count({ collection: 'users', req })
  return totalDocs === 0 ? { ...data, role: 'admin' } : data
}

export const Users: CollectionConfig<'users'> = {
  slug: 'users',
  auth: {
    tokenExpiration: 60 * 60 * 8,
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
  },
  admin: {
    group: 'Settings',
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role', 'updatedAt'],
  },
  access: {
    admin: ({ req: { user } }) =>
      Boolean(user && user.collection === 'users' && ['admin', 'editor', 'sales'].includes(user.role)),
    create: hasRole('admin'),
    read: adminOrSelf,
    update: adminOrSelf,
    delete: hasRole('admin'),
  },
  hooks: {
    beforeChange: [firstUserIsAdmin],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      saveToJWT: true,
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Editor', value: 'editor' },
        { label: 'Sales', value: 'sales' },
        { label: 'MCP agent', value: 'mcp-agent' },
      ],
      access: {
        create: hasRoleField('admin'),
        update: hasRoleField('admin'),
      },
    },
  ],
}
```

- The `admin` rule must not be `Boolean(user)`: a `payload-mcp-api-keys` principal on REST would pass it. Requiring `user.collection === 'users'` and only `admin`, `editor`, or `sales` roles keeps a leaked API-key document and an `mcp-agent` key owner out of the Admin Panel. The key owner works through MCP, not `/admin`.
- `saveToJWT: true` puts the role in the token, so access checks do not query the database.
- Field-level access on `role` prevents editors from promoting themselves.
- When the Users collection is created together with this hook (a project with no users yet), the first-user registration screen bypasses collection access and the hook makes that user an admin. A project that already has users must follow "Projects that already have users" below.
- Run `pnpm generate:types` so `User['role']` becomes a typed union.

### Projects that already have users

`firstUserIsAdmin` runs only when `operation === 'create'`. A project that already has user rows (for example, one bootstrapped in phase 2 before this skill ran) never triggers the hook for those rows, so their `role` is empty. Field-level access on `role` then stops anyone from setting it, which locks every user out of admin-only collections. For such a project, apply the field in three ordered steps:

1. Add the `role` field to `Users` with `defaultValue: 'editor'` but WITHOUT the field `access` block. Run `pnpm generate:types`.
2. Backfill every existing user through the Local API with `overrideAccess: true`. Give the chosen owner `role: 'admin'` and the other users `role: 'editor'`. Confirm no row has an empty role.
3. Add the field `access` block back (`create` and `update` with `hasRoleField('admin')`) and run `pnpm generate:types` again.

Keep this order. Adding the access block before the backfill leaves no user able to set a role.

## Step 4: Apply access to every collection

1. Every collection and global declares all of `create`, `read`, `update`, `delete` explicitly. Never rely on defaults. Payload's `defaultAccess` is `Boolean(user)` ([Access Control](https://payloadcms.com/docs/access-control/overview)): any authenticated principal, including a `payload-mcp-api-keys` document on REST, passes. Setting only `read` does not close the other operations.
2. Public forms never get `create: anyone` on a collection when a server action can create the document with the Local API. Keep `create` restricted and let the server action write after validation.
3. Hide technical collections from the sidebar for non-admins: `admin: { hidden: ({ user }) => user?.role !== 'admin' }`.
4. In server code that runs for a visitor or a logged-in user, pass `overrideAccess: false` and `user` to the Local API **for reads and for writes on behalf of an authenticated user**. A validated public write is the exception: a server action with no logged-in user validates the input, then calls `payload.create` with an explicit `overrideAccess: true`. Do not pass a visitor as `user` or force `overrideAccess: false` for that write, or a closed `create` rule rejects the lead form. Always pass `overrideAccess` explicitly: Payload 3 defaults to `true`, but Payload 4 flips the default to respect access control, so relying on it would silently fail after a migration. This is the same rule as the Local API access section in `project-architecture`.

### Template `pages`, `posts`, and `categories`

The website template still uses `authenticated` for create/update/delete on these three. After Step 2 that helper admits every `users` principal, so `sales` and `mcp-agent` get full write access and the access spec fails. Replace with the matrix rules. Import `authenticatedOrPublished` and `hasRole`.

`src/collections/Pages/index.ts` and `src/collections/Posts/index.ts`:

```ts
access: {
  create: hasRole('admin', 'editor', 'mcp-agent'),
  delete: hasRole('admin', 'editor'),
  read: authenticatedOrPublished,
  update: hasRole('admin', 'editor', 'mcp-agent'),
},
```

`src/collections/Categories.ts` (no drafts; public read stays open):

```ts
access: {
  create: hasRole('admin', 'editor'),
  delete: hasRole('admin', 'editor'),
  read: () => true,
  update: hasRole('admin', 'editor'),
},
```

When `payload-mcp` is off, still include `'mcp-agent'` in the `hasRole` lists above: nobody has that role until an admin creates the key owner. `legal-pages` uses the same create/update list and `delete: hasRole('admin')` in the `payload-legal-trust` policy reference.

### Template globals and plugins that still use defaults

The website template and its plugins set `read` only on several live surfaces. Close the write operations with the matrix rules above. Import `hasRole` from `@/access/hasRole`.

`src/Header/config.ts` and `src/Footer/config.ts` (or `src/globals/Header` / `src/globals/Footer` after `project-architecture` moves them):

```ts
access: {
  read: () => true,
  update: hasRole('admin', 'editor'),
},
```

In `src/plugins/index.ts`, pass access overrides on each plugin. Spread semantics replace the whole `access` object on redirects and search, so keep `read: () => true` in the override:

```ts
redirectsPlugin({
  collections: ['pages', 'posts'],
  overrides: {
    access: {
      read: () => true,
      create: hasRole('admin', 'editor'),
      update: hasRole('admin', 'editor'),
      delete: hasRole('admin', 'editor'),
    },
  },
})

searchPlugin({
  collections: ['pages', 'posts'],
  searchOverrides: {
    access: {
      create: () => false,
      read: () => true,
      update: hasRole('admin', 'editor'),
      delete: hasRole('admin', 'editor'),
    },
  },
})
```

For `forms`, set the same create/update/delete rules on `formOverrides.access` as in the `payload-forms-crm` form-builder reference (`delete: hasRole('admin')`). On the custom `leads` path that skill removes the plugin; when the plugin stays, those overrides are required here so a leaked MCP key cannot `PATCH /api/forms/<id>`.

Sibling surfaces already closed by this library (do not re-open them): `users`, `media`, `services`, `leads`, `bookings`, `payment-events`, `site-settings`, `consent-settings`, and `booking-settings` declare full `hasRole` / helper access in their owning skills. Keep `legal-pages` aligned with the snippet in `payload-legal-trust` (includes `mcp-agent` on create/update; admin-only delete). `form-submissions` create is owned by `payload-forms-crm`.

## Step 5: Request security

In `src/payload.config.ts`, resolve the origin once with the `resolveServerURL` helper from `payload-deploy-vercel` and reuse it:

```ts
const serverURL = resolveServerURL()

serverURL,
cors: [serverURL],
csrf: [serverURL],
```

`resolveServerURL` returns the configured `NEXT_PUBLIC_SERVER_URL`, the Vercel preview URL on Preview, or `http://localhost:3000` locally. Do not read `NEXT_PUBLIC_SERVER_URL` directly here.

`csrf` must list every origin that sends authenticated cookie requests. A missing production origin makes admin saves fail with 403 after deploy while working locally.

## Step 6: Inviting admins

1. An admin creates the user with a temporary password and the right role.
2. With an email adapter configured (`payload-integrations`), the new user can use "Forgot password" to set their own password.
3. Never share one login between people; each admin gets a user so changes are traceable.

## Diagnosis

| Symptom | Cause | Fix |
| --- | --- | --- |
| "You are not allowed to perform this action" on save | Collection `update` access denies the role | Check the matrix and the helper used |
| Field silently not saved | Field-level `update` access returns false | Check field `access` |
| Saves work locally, 403 in production | Production origin missing from `csrf` or wrong `serverURL` | Step 5 |
| Editor can see other users' emails | `read` on `users` not restricted | Use `adminOrSelf` |

## Done when

- [ ] Roles and matrix recorded in `PROJECT.md`
- [ ] First registered user is `admin`; later users default to `editor`
- [ ] An editor cannot change their own role (verified by trying it in the admin)
- [ ] Every collection and global declares all access functions, including `update` on `header`/`footer` and `create`/`update`/`delete` on `redirects`, `search`, and `forms`
- [ ] `csrf`, `cors`, and `serverURL` include the production origin
- [ ] `hasRole`, `hasRoleField`, `adminOrSelf`, `authenticated`, `authenticatedOrPublished`, and `Users.access.admin` all reject `user.collection !== 'users'`; a `payload-mcp-api-keys` principal fails the admin check while an `admin`, `editor`, or `sales` `users` principal passes
- [ ] With a `payload-mcp` API key, `GET /api/users/1` and a `PATCH` to a services document both return 403
- [ ] With that same key, `POST /api/globals/header`, `POST /api/globals/footer`, `POST /api/redirects`, `DELETE /api/search/<id>`, and `PATCH /api/forms/<id>` all return 403
