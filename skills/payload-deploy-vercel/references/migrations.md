# Migrations

Source: https://github.com/payloadcms/payload/blob/3.x/docs/database/migrations.mdx and the SQLite adapter page on the same branch (`docs/database/sqlite.mdx`).

Payload stores migrations in `src/migrations`. Each file exports `up` and `down`. On SQLite, transactions are off by default and must stay off, so a failed `up` is not rolled back. Read the SQL before you commit it. An `up` that drops a column is not safe to deploy in the same release that removes the field from the config; use expand/contract below.

Push is enabled in development only. Production does not push. The two modes must not be used on the same database. Payload warns if you migrate a database that push has been altering.

## Commands

Run them through the package script so the template's `NODE_OPTIONS` applies.

| Command | When |
| --- | --- |
| `pnpm payload migrate:create` | After a schema change, before the deploy that needs it. Add a short name: `pnpm payload migrate:create posts-excerpt`. |
| `pnpm payload migrate` | Applies migrations that have not run. This is the production and preview path, via the `ci` script. |
| `pnpm payload migrate:status` | Read-only list of what has run. Safe against any database you are willing to connect to. |

Forbidden against Turso, production or preview: `migrate:fresh`, `migrate:reset`, `migrate:down`, `migrate:refresh`. The `agent-guardrails` skill allows them only on a local file created for that experiment. `migrate:fresh` drops every table.

If `migrate:create` reports no schema changes, do not force a blank file.

## Prove a migration on an empty file

The dev database was built by push. Do not apply the new migration to it.

`cross-env` is already a dependency of the website template.

```bash
mkdir -p .data
pnpm exec cross-env DATABASE_URL=file:./.data/migrate-check.db NODE_OPTIONS=--no-deprecation payload migrate
pnpm exec cross-env DATABASE_URL=file:./.data/migrate-check.db NODE_OPTIONS=--no-deprecation payload migrate:status
```

Delete `.data/migrate-check.db` afterwards. Both commands must succeed before the first production deploy. The status output should list every committed migration as run.

The first production deploy of an empty Turso database runs this same sequence inside `pnpm run ci`. If `src/migrations` is empty, `payload migrate` succeeds and creates nothing, push is off, and every API call fails with a missing table. The initial migration is required even when you have not "changed" anything since push created the local file.

Empty-file proof is not enough for a table-rebuild migration (next section). An empty database has no child rows to lose.

## SQLite table rebuilds (child-row loss)

On db-sqlite, Drizzle often changes a column by rebuilding the table (`CREATE TABLE __new_<name>`, copy, `DROP TABLE <name>`, rename). Payload child tables (`_rels`, `_locales`, arrays, blocks, versions) use `ON DELETE CASCADE`. If foreign keys stay on during that rebuild, `DROP TABLE` on the parent deletes every child row with no error. Upstream reports: [payloadcms/payload#16644](https://github.com/payloadcms/payload/issues/16644), [drizzle-team/drizzle-orm#5782](https://github.com/drizzle-team/drizzle-orm/issues/5782). Remove this section when those are fixed in the pinned Payload version.

Treat a generated migration as a **table rebuild** when its SQL contains `__new_` or `PRAGMA foreign_keys`. A bare `DROP TABLE` / `DROP COLUMN` review is the wrong model: rebuild SQL always includes `DROP TABLE` as part of the rename pattern.

When a field gains `localized: true`, the migration often creates `<table>_locales` and drops the old column. On the pinned Payload 3.x SQLite that move does **not** copy existing values ([payloadcms/payload#16644](https://github.com/payloadcms/payload/issues/16644)). Follow `payload-localization` Step 4 item 5: insert default-locale rows from the old columns before the drop, then prove counts on a production-data copy.

Before any production migration (rebuild or not):

1. Create a restore point and record its name in `PROJECT.md`:

```bash
turso db create <project>-prod-premigrate-<YYYYMMDD> --from-db <project>-prod --group <project>
```

2. For a table rebuild, also create a disposable copy, run the migration there first, and compare counts. Do not use an empty local file as the only proof.

```bash
turso db create <project>-prod-migtest-<YYYYMMDD> --from-db <project>-prod --group <project>
turso db tokens create <project>-prod-migtest-<YYYYMMDD>
# Point a one-off shell at that URL + token (not the gitignored .env that pnpm dev loads).
# Record SELECT COUNT(*) for each affected parent and every matching _rels, _locales, array, block, and version table.
pnpm exec cross-env DATABASE_URL=<migtest-libsql-url> DATABASE_AUTH_TOKEN=<migtest-token> NODE_OPTIONS=--no-deprecation payload migrate
# Re-count the same tables. Counts must match (or match a documented backfill). Run PRAGMA foreign_key_check; it must return no rows.
turso db destroy <project>-prod-migtest-<YYYYMMDD>
```

If child counts drop, stop. Do not deploy. Fix the migration SQL (or wait for an upstream fix) before production sees it.

3. Gate automatic production migrate for rebuilds. Keep the normal build script for non-rebuild migrations:

```json
"ci": "pnpm payload migrate && pnpm build"
```

When the pending migration is a table rebuild, temporarily set the Vercel Build Command to `pnpm build` only (or use a `ci` script without `payload migrate`), apply `payload migrate` once against production from a controlled shell after the copy proof and restore point succeed, then restore `pnpm run ci` for later deploys. Do not let the first rebuild hit production only through an unattended build.

## Build script

```json
"ci": "pnpm payload migrate && pnpm build"
```

Vercel Build Command: `pnpm run ci` for ordinary migrations. Install command stays the platform default (`pnpm install`). Do not set an output directory. For table rebuilds, follow the gate in the previous section.

Preview deployments use the same build command. That is safe only because Preview's `DATABASE_URL` is the preview database. Check the build log's host if you are unsure which database was migrated. Preview still needs its own restore-point or recreate when a rebuild migration is involved and preview data matters.

Do not add `prodMigrations` to `sqliteAdapter`. On Vercel that runs during cold start. The migrate-then-build script is the path Payload documents for CI.

## Expand then contract

Use two deploys when a change would drop or rename a column, or stop writing a field that old code still reads.

1. Expand. Add the new field as optional. Deploy. Backfill old documents in a script that passes `context: { disableRevalidate: true }` on every Local API call, then revalidates once if the public pages need it (the `payload-performance` skill).
2. Contract. After every running deployment reads the new field, remove the old field and deploy the migration that drops the column.

Vercel can roll back the code of step 1. It cannot put back a column that step 2 dropped. Do not combine the steps because "it is a small field".

Review every generated migration for `__new_` and `PRAGMA foreign_keys` (table rebuild) and for a true contract `DROP COLUMN` / drop of a table that is not part of a `__new_` rebuild. Rebuilds follow the SQLite table-rebuilds section. Contract drops still need the old code to be gone first.
