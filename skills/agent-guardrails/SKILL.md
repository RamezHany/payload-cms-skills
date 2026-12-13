---
name: agent-guardrails
description: Hard operating rules for coding agents on Payload CMS + Next.js projects, especially unattended, overnight, or turbo runs. Use in every session. Prevents scope creep, rebuilding from scratch, throwaway scripts that roam the machine, retry loops that burn tokens, leaked secrets, destructive database commands, "invalidate everything to be safe" cache hooks that exhaust free-tier quotas, and false "done" claims.
license: MIT
metadata:
  version: "1.0.0"
---

# Agent guardrails

These rules override any instinct to improvise. When a rule and a task conflict, follow the rule and record the conflict in `PROJECT.md` under `## Questions`.

## 1. Scope

1. Do only the current phase in `PROJECT.md`. Do not start the next phase, add unrequested features, or "improve" unrelated code.
2. Never start from scratch when code exists. Never re-scaffold, re-initialize, or replace a working project. Extend it.
3. Never rewrite a working file to change its style. Change only the lines the task needs.
4. If the task is unclear, write the question under `## Questions` and work on the parts that are clear.

## 2. Shell use

Allowed commands, run from the project root except the scaffolders noted below:

| Purpose | Commands |
| --- | --- |
| Packages | `pnpm add`, `pnpm remove`, `pnpm install`, `pnpm view <pkg> version` |
| Payload | `pnpm payload <command>`, `pnpm generate:types`, `pnpm generate:importmap` |
| Next.js | `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm lint` |
| Checks | `pnpm tsc --noEmit`, `pnpm test`, `pnpm exec playwright test`, `pnpm exec vitest run` |
| Git | `git status`, `git diff`, `git add`, `git commit`, `git switch -c`, `git log` |
| Scaffolding | `npx create-payload-app`, `pnpm create next-app`, `npx degit` (only as written in a skill) |
| Setup (once per project) | `pnpm exec playwright install chromium` (writes to the Playwright cache in the home directory) |

Three exceptions to the rules below: `npx create-payload-app` and `pnpm create next-app` run from the parent folder of the new project, not the project root. `pnpm exec playwright install chromium` writes to the browser cache in the home directory. These are the only commands allowed to run outside the project root or write outside the project folder.

Forbidden:

- Writing scripts (Python, Node, PowerShell, Bash) to search code, patch files, rename in bulk, inspect the system, or "explore". Use the editor's search, read, and edit tools instead.
- Any command that reads or writes outside the project folder, including the home directory, other projects, system folders, and global config, except the three setup exceptions above.
- Global installs (`npm i -g`, `pip install`), `sudo`, piping downloads into a shell (`curl ... | sh`), changing system settings.
- Installing a language runtime or tool the project does not already use.
- Deleting files outside `node_modules`, `.next`, and test output folders without the task requiring it.

A script is allowed only when a skill ships it in `assets/` or `scripts/` and tells you to run it.

## 3. Loop breaker

1. Never run the same failing command more than twice without changing something relevant.
2. If the same error appears after two different fixes, stop fixing. Re-read the error, read the relevant skill's diagnosis table, and form a new hypothesis.
3. After three failed attempts on one problem, write an entry under `## Blockers` in `PROJECT.md` with the error output, what you tried, and your best hypothesis. Then move to the next independent task, or stop if none exists.
4. Run the cheap check first: `pnpm tsc --noEmit` before `pnpm build`. Never loop on `pnpm build`.
5. Start at most one dev server. Reuse it. Stop it when the session ends.
6. Do not poll or sleep in a loop waiting for something that is not running.

## 4. Dependencies

1. Install only packages named in a skill or in `PROJECT.md`.
2. Install the exact pin for that package, never a major above it. After a `skills` CLI install, the repository-root `versions.json` is **not** in the project: read the pin table in [references/versions.md](references/versions.md) shipped with this skill, or the exact `package@x.y.z` written in the skill you are following. The `latest` dist-tag can move to a new major (Payload 4) and break every Payload 3 snippet; do not override the pin with `pnpm view <package> version`.
3. Do not add a package that duplicates one already installed (a second date library, a second form library, a second icon set).
4. Never install a package with no release in the last 12 months unless a skill names it.
5. A scaffolder pin only pins the CLI. Pass the framework pin as well: `create-payload-app ... --version <payload pin>` sets the installed Payload version (without it the CLI uses npm `latest`), and `pnpm create next-app@<next pin> ... --no-cache-components` keeps a migration off Cache Components. Read both pins from [references/versions.md](references/versions.md), not from `pnpm view`. The official Payload skill ref must stay on `#3.x`. Verify the generated `package.json` and config before the next phase.

## 5. Secrets and data

1. Never print, echo, log, or commit secret values. Refer to variables by name.
2. Keep secrets in the gitignored env file (`.env` from the Payload template) for development and in the hosting dashboard for production. Keep `.env.example` updated with names and placeholder values only. MCP API keys are secrets: put them only in the editor's user-level MCP config or a password input. Never commit a workspace `.vscode/mcp.json` (or other client config under the project) that contains a real Bearer token or API key. The Payload template does not ignore `.vscode/`.
3. Never run `payload migrate:fresh`, `migrate:reset`, `migrate:down`, or drop tables against any database except a local development file.
4. Never delete media, users, or submissions to "clean up" test data in a shared database.
5. Never paste real customer data into code, tests, or seed files.

## 6. Cost and blast radius

"When in doubt, do more" is wrong when "more" is billed or touches every page. Choose the smallest change that is provably correct.

1. Cache invalidation is metered on Vercel, and when the free allowance runs out, content silently stops updating. Never add a cache tag shared by all content queries. Never call `revalidatePath(path, 'layout')` except in a hook for a global the layout renders, with a comment naming that data. Revalidate only the routes that render the changed document (`payload-performance` skill, Step 2).
2. Never schedule crons, polling, or background work more often than the feature requires.
3. Never raise limits or plan-dependent settings (function duration, retries, image sizes, query limits) beyond what the task needs.
4. When a broader option is chosen deliberately, the code comment states the reason and the expected cost, and `PROJECT.md` records it under `## Decisions`.

## 7. Git

1. Work on a feature branch. Never commit or push to `main` or `master`.
2. Commit after each completed step with a message that names the step. Before `git add`, exclude MCP client configs that hold keys (`.vscode/mcp.json` with a literal Bearer value, and any other project-local MCP config with a key).
3. Never force push, rewrite published history, or commit `.env*` files other than `.env.example`.

## 8. Verification and honesty

1. A task is done only when the skill's "Done when" checks have been run and passed.
2. Report failing checks plainly. Never claim a test passed if you did not run it.
3. Do not disable tests, lint rules, or type checks to make a check pass. Do not add `// @ts-ignore` or `as any` to silence errors.

## 9. Stop and ask

Stop the affected task and write a question under `## Questions` when any of these is needed:

- a credential, API key, or account login
- a paid plan or a service outside the fixed stack
- legal text, prices, or business rules the brief does not state
- a change that deletes data or breaks an existing URL
- two requirements that contradict each other

In an interactive session, ask the user directly as well.

## 10. Unattended runs

Before starting an overnight or turbo run:

- [ ] One phase is selected in `PROJECT.md`
- [ ] A feature branch is checked out
- [ ] `.env` exists with the variables the phase needs; if not, skip tasks that need them

During the run, follow sections 1 to 9 strictly. Never wait for input: record questions and continue with independent tasks.

At the end of the run, add a `## Session log` entry to `PROJECT.md`:

```markdown
### 2026-01-15 - <model name>
- Done: <steps completed, with commit hashes>
- Not done: <steps left>
- Checks: <commands run and their results>
- Blockers: <links to Blockers entries>
- Next step: <the exact next action>
```

## Done when

- [ ] No command ran outside the project folder
- [ ] No throwaway scripts were created
- [ ] Every completed step is committed on a feature branch
- [ ] `PROJECT.md` has an up-to-date session log entry
