# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; outcome in the commit body.

## 2. Leftovers

- [x] 2.1 Unit first ("Stacked start before measure"), then D1 in `split-pane.ts`.
- [x] 2.2 Unit first ("Section while loading"), then D2 in `services-tab.ts`.

## 3. QA

- [x] 3.1 QA: unit, lint, build; the Profiler narrow and Services e2e specs.
- [x] 3.2 The user's manual check: Profiler at 360 px opens without a jump; selecting a name held by two containers in Services does not blink. **Closed 2026-12-24.** Not checked by hand: two small visual effects from round 70; nothing was reported since, and round 95 changes both toolbars.
