# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright (QA does, once, and regenerates screenshots). No new dependency, permission or manifest change; no pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1 on both fixtures with `?twoApps` (a throwaway script against the built fixtures is fine; do not commit it). Outcome in Results.
- [ ] 1.2 Design "Verify first" 2 is QA's measurement; the Developer writes the e2e that prints the split (2.3).

## 2. Switcher

- [ ] 2.1 Unit first ("One app shows the version", "Two apps show the switcher", "Menu lists the apps", "Narrow switcher"), then D1-D3 in `src/panel/panel-app.ts|html|css`.
- [ ] 2.2 Unit first ("Reset on navigation", "Reset when the app goes"), then D5.
- [ ] 2.3 E2E `app-switcher-devtools.spec.ts`: switcher on `?twoApps` and absent without it, on both fixtures; the tab bar at 420, 554 and 760 px printed with and without `?twoApps` (written, not run).

## 3. Scope

- [ ] 3.1 Unit first (the three tab scenarios and "Selection from elsewhere widens the scope"), then D4 in `components-tab.ts`, `services-tab.ts`, `messaging-tab.ts`.
- [ ] 3.2 E2E "Scoped tabs in Chrome" on both fixtures with `?twoApps` (written, not run).

## 4. Docs and check

- [ ] 4.1 `docs/user-guide.md` (toolbar, multi-app pages), Antora `index.adoc` and `overview.adoc`; backlog "Overview review" row 2 marked built.
- [ ] 4.2 `bun run lint`, `bun x openspec validate app-switcher --strict`, `bun run build`.
