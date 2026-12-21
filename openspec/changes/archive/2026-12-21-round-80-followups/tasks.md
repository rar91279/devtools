# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Build

- [x] 2.1 `shortcut:` comment on `deadMembers` in `tests/lean-source.spec.ts` (D1); run that spec.
- [x] 2.2 Move the maintainer checklist from `docs/user-guide.md` to `docs/team/release-checks.md` (D2); run `tests/docs-structure.spec.ts`.

## 3. QA

- [x] 3.1 QA: unit, lint, build; the guide has no "for maintainers" text.
