# Retention and erasure

Record each retention period in `PROJECT.md` under `## Decisions` (leads, form-submissions, bookings, payment-events). Do not put a period on the privacy page until this job exists for every category that page names (`payload-legal-trust`).

## Daily purge cron

Add a route next to the booking hold cron from `payload-deploy-vercel`:

`src/app/api/cron/retention-purge/route.ts`

Authenticate with `CRON_SECRET` the same way as `expire-holds`. On success:

1. Read the periods from env or a small config module that mirrors `PROJECT.md` (for example `LEAD_RETENTION_DAYS=365`). If `LEAD_RETENTION_DAYS` is missing, empty, or not a positive integer when leads are in scope, log that fact (no row contents) and return 500. Do not skip the purge silently.
2. For each collection with a period, delete or anonymize rows older than that period:
   - `leads`: delete, or clear name/email/phone/message and set a status such as `purged`.
   - `form-submissions`: delete matching rows (and any linked lead the builder hook created, if that id is stored).
   - `bookings` and `payment-events`: follow the period in `PROJECT.md`. Prefer anonymizing payment rows that finance still needs (strip personal fields, keep amounts and provider ids) when counsel says so.
3. Log counts purged, never row contents.
4. Return 200.

Register the path in `vercel.json` on the same daily Hobby schedule as other crons (`0 3 * * *`), or combine into one authenticated cron handler that runs hold expiry then retention. Do not run more than once per day on Hobby.

Sheets: the cron cannot reliably delete Google Sheet rows by lead id unless the sheet stores that id. Prefer appending only, and document that Sheet retention is a manual monthly filter, or stop appending when the privacy page cannot cover it.

## Erasure runbook

When a person asks for erasure, an admin works this list and records each step in `PROJECT.md` or the ticket:

1. `leads` — find by email/phone; delete or anonymize.
2. `form-submissions` — search `submissionData` for the same email; delete.
3. `bookings` and `payment-events` — find by email/phone; anonymize or delete per counsel.
4. Google Sheet — remove matching rows in the lead sheet.
5. Notification mailbox — delete or purge the lead notification threads for that address.
6. Backups / Turso restore copies — note that point-in-time copies may still hold the data until they age out; do not promise instant removal from backups the site does not control.
7. Confirm to the requester only after steps 1–5 are done.
