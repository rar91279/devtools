# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest, pre-hook or hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Archive `overview-tab` before this change. Commit each finished task.

## 1. Model

- [x] 1.1 D1, D2: failing unit tests in `tests/overview-tab.spec.ts` (root-named sections, no "App N"/"None"/Version, Route only for the router-snapshot app, counts with the Components rule, errors summed per app, "No router, no store"); rework `appCards` and the `AppCard` fields; `getErrorCounts` in `load()`.
- [x] 1.2 D4: failing unit tests for the "This page" items (quiet page, Timeline recording with link, Profiler recording, iframe apps); extend `OverviewShell` with the tabs' `recording` flags and `frames`; `PanelApp` already has both.

## 2. View

- [x] 2.1 D1, D3, D6: `overview-tab.html|css` (header strip, `dl` of present facts, one row height, no card borders, `aria-label` "<root> app", dots `aria-hidden`); Components-header button style for every link; lint clean.

## 3. e2e and docs

- [x] 3.1 `e2e/tests/overview-devtools.spec.ts`: Two apps and Aurelia 1 scenarios rewritten to the new text; Show root still selects `second-app`; iframe apps on `frames.html`.
- [x] 3.2 `e2e/docs/screenshots.spec.ts`: refresh `docs/antora/modules/ROOT/images/overview.png` (light, `?twoApps`); look at it in light and dark at 420 px. Judge the counts line (user decision 2026-12-18): if "N components · N attributes" does not read well, switch to the round 63 wording "N custom elements, N custom attributes", update the Counts scenario and the unit test, and record why in design.md.
- [x] 3.3 `docs/user-guide.md` Overview section and `docs/antora/modules/ROOT/pages/overview.adoc`: root-named sections, the facts, "This page"; backlog row closed after QA.
- [x] 3.4 Manual checklist for the user in real DevTools: Overview on the two-app page, light and dark, docked narrow; Timeline recording shows in "This page" after switching back. **Closed 2026-12-24.** Overruled: round 94 rebuilt the Overview (overview-page), and round 95 changes it again.
