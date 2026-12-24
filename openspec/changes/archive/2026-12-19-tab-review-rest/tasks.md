# Tasks

Rules for every task:
- TDD: write the failing test first.
- Developers run only the touched unit spec files, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright, e2e or the docs screenshot run; QA runs them.
- Never set `HEADED`. Never start, stop or reuse the user servers on 5173, 4180, 4181, 4190 and 4191.
- No dependency, permission, manifest, hook or pre-hook change. `build/hook.js` stays at its size after `tab-review-top`.
- Never edit, stage or commit `e2e/fixtures/aurelia-app/package.json`. No git worktrees.
- Commit each finished task with `git commit -- <paths>`.
- First do the design "Verify first" steps and record the results under "Verified" in design.md.

## 1. Profiler (7, 3.41, 3.44, 3.45, 3.47, 3.48, statusMatch)

- [x] 1.1 Verify first 1 and 6.
- [x] 1.2 D1: failing unit tests (Waterfall row duration; Compile and render rows name the component; Activity list in a split pane; Differences table with "unchanged" and no Slow interactions row; Interaction label; One match pass per filter); then `profiler-*`, `shared/profile.ts` and the router-hook token in `tokens.css` (light and dark).
- [x] 1.3 e2e text: the profiler specs that read row names, the Differences table or the legend colours.

## 2. Memory and leak check (11, 3.51, 3.52, 3.55, 3.56)

- [x] 2.1 Verify first 3.
- [x] 2.2 D2: failing unit tests (Memory notes only where they apply; Counts table row names; Leak line without removal time; Creation flame labels); then `memory-tab.*`, `leak-check.*`, `creation-flame.*`.
- [x] 2.3 e2e text: `memory-*.spec.ts`, `leak-check*.spec.ts`.

## 3. Resources and Router (3.30, 3.31, 3.33, 3.34, 3.57, 3.58)

- [x] 3.1 D3 and D4: failing unit tests (Resource detail link; Used in text and title; local badge; Quiet hook rows; "Could not check"); then `resources-tab.*`, `router-tab.*`.
- [x] 3.2 e2e text: `resources-devtools.spec.ts` (Show in Services through the container link, also the 30-times local-tag case), router specs.

## 4. Messaging (3.65-3.69)

- [x] 4.1 Verify first 2 and 4.
- [x] 4.2 D5: failing unit tests (Message log `0` without "⚠"; Received by names the owner; Subscribers view defaults); then `messaging-tab.*`. Received by owner link and Sources: backlog (Verified 4).
- [x] 4.3 e2e text: `messaging-panel.spec.ts`, plus a new Preserve log e2e across a reload on both fixtures (round 65 leftover).

## 5. Settings, tab bar and palette (3.73-3.77, 3.78, 3.80)

- [x] 5.1 Verify first 5.
- [x] 5.2 D6: failing unit tests (Settings page groups; Picker hidden in Settings); then `settings-page.*` and the picker host.
- [x] 5.3 D7: failing unit tests (Tab keyboard navigation titles; Timeline tab title; Plugins tab title; Shortcuts in the palette); then `panel-app.ts`, `tab-bar.*`, `command-palette.*`.
- [x] 5.4 e2e text: `panel.spec.ts`, `command-palette-devtools.spec.ts`, `settings*` e2e, `plugins-devtools.spec.ts`.

## 6. Leftovers and docs

- [x] 6.1 D8 race: read `failed-activation-row-devtools.spec.ts` and the error badge path (30 minutes); fix with a failing unit test if a gap is found, else record "no race found by reading" in design.md "Verified".
- [x] 6.2 e2e (QA runs it): Store toolbar order on a non-current row (round 65 leftover).
- [x] 6.3 `docs/user-guide.md` and the Antora pages for items 1-5 (profiler, memory, resources, router, messaging, settings, shortcuts). Screenshots: QA.
- [x] 6.4 `bun run lint`, `bun x openspec validate tab-review-rest --strict`, the touched unit specs, `bun run build`; `build/hook.js` unchanged.
- [x] 6.5 Manual checklist for the user (roadmap "Next: round 66"). **Closed 2026-12-24.** Overruled: the checklist of round 66 is gone, and later rounds changed the same tabs.
