# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit body.

## 2. One chip look (P3)

- [x] 2.1 Unit first ("Chips without swatch"), then D3 in `profiler-waterfall.html|css`.

## 3. Keys after a divider, narrow keys (P2)

- [x] 3.1 Unit first ("Keys after a divider"), then D1 and D2 in `profiler-waterfall.html|css`.
- [x] 3.2 e2e "Chip underline and narrow keys in Chrome" (written, not run) in the Profiler devtools spec.

## 4. Docs

- [x] 4.1 `docs/user-guide.md` (Profiler legend: underline, keys after a divider, hidden below 420 px with the bar titles) and Antora `profiler` (same text; alt text that names a swatch or the keys).

## 5. QA

- [x] 5.1 QA: unit, lint, build; the Profiler e2e on both fixtures; screenshot run (`profiler*.png` change).
- [x] 5.2 The user's manual check: Profiler legend in light and dark, docked wide and below 420 px; Timeline and Profiler chips look alike. **Closed 2026-12-24.** Overruled: round 94 rebuilt the Profiler list, and round 95 changes its toolbar.
