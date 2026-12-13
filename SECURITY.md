# Security Policy

## Scope

This repository contains instructions and code snippets that agents copy into production websites. A security issue here is any instruction or snippet that leads to:

- missing or incorrect webhook signature verification
- secrets exposed to the browser or committed to a repository
- access control that lets anonymous users read or write protected data
- unsafe shell behavior in agent guardrails

## Reporting

Do not open a public issue for a vulnerability. Email rramezhany@gmail.com with:

- the skill and file path
- what goes wrong and the impact
- a suggested fix, if you have one

You will get a reply within 7 days. Fixes land on `master` with credit in the changelog unless you ask otherwise.

## Supported versions

This repository does not publish Git tags or GitHub Releases. Support covers the current `master` branch and the version recorded in `package.json`; the matching `CHANGELOG.md` entry describes what changed. To identify a build, record the commit SHA along with that version.
