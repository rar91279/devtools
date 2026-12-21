# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). `build/hook.js` at or under 260,000 (this change about +700, at most +800); `hook-plugins.js` and the pre-hook unchanged. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. TDD. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; outcome in the commit bodies.

## 2. Build

- [ ] 2.1 Unit first: "Counter write", "Off without Track updates", "Cap"; then D1 (`TrackName` Updates, one span per component per frame).
- [ ] 2.2 Unit first: "Hidden write"; then D2 (one Hide values pattern for the hook).
- [ ] 2.3 Unit first: "Label with time", "Label without recording"; then D3.
- [ ] 2.4 Measure `build/hook.js` (Verify first 4) and write it in the commit body.
- [ ] 2.5 e2e "Updates in Chrome" and "Time in Chrome" on both fixtures (written, not run).
- [ ] 2.6 Docs: `docs/user-guide.md` Show Aurelia in the Performance panel (Updates row in the track table; the "never values" sentence becomes the masked exception; Track updates must be on) and Track updates (the time while profiling, what it measures); the Antora pages that describe the track and Track updates.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; performance-track and update-highlighting e2e on both fixtures; `HOOK_MEASURE` A/B (Timeline 500 clicks, Track updates cost) against `bd8eff84`; record the three byte sizes.
