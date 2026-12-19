# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1 and 2; outcome in Results.

## 2. Open on Overview

- [ ] 2.1 Unit first ("No stored tab", "Invalid stored value" in the devtools-panel delta), then D1 in `src/panel/panel-app.ts`.
- [ ] 2.2 D2 in the e2e helpers (or the per-spec clicks), the new fresh-panel spec, and `panel.spec.ts` "falls back … invalid" expecting Overview (written, not run).

## 3. i18n columns

- [ ] 3.1 Unit first ("Missing columns", "Keys locale columns", "Hide a locale", "Same locales keep the columns"), then D3 and D4 in `src/panel/tabs/i18n-tab.ts|html|css`.
- [ ] 3.2 E2E "i18n columns in Chrome" on both fixtures (`?plugins` v2, `?plugin` v1), written, not run.

## 4. Docs and check

- [ ] 4.1 `docs/user-guide.md` (starting tab sentence in two places, i18n columns), Antora `index.adoc` (lines 76 and 89), `overview.adoc` (line 51), `i18n.adoc`; backlog: "Open on Overview" and plugin tabs row 5 marked built.
- [ ] 4.2 `bun run lint`, `bun x openspec validate overview-first-and-i18n-columns --strict`, `bun run build`.
