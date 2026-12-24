## 1. Hook
- [ ] 1.1 Red tests on both versions: order and times of the new steps, async `hydrating`, a throwing hook, wrappers gone after stop
- [ ] 1.2 The missing steps, one commit each with bytes; constructor last, or dropped with the reason
## 2. Data
- [ ] 2.1 Pure function: steps, own time, waiting, children, total from a profile and a component; tests with recorded profiles of both fixtures
- [ ] 2.2 Matching by path and by name
## 3. View
- [ ] 3.1 Button, states (measuring, waiting, stopped, failed, not found), time line, "Show in Profiler"
- [ ] 3.2 The user's profile survives, also a loaded one; one reload per press
- [ ] 3.3 Keyboard, accessible names, 280 px, forced colours
- [ ] 3.4 Elements pane by the verify result
## 4. Finish
- [ ] 4.1 e2e on both fixtures with a slow and an async hook (`slow-panel`; add one to the Aurelia 1 fixture if it has none) and a component behind a route; written, not run
- [ ] 4.2 Components and Profiler pages; Antora page and CHANGELOG (Unreleased); main specs in sync
- [ ] 4.3 Lint, the touched unit tests and `bun run build`; report the bytes of hook.js, hook-plugins.js, prehook.js, panel.js and panel.css
- [ ] 4.4 UX expert reviews before the commit
## 5. QA
- [ ] 5.1 `HOOK_MEASURE` while recording, with and without the new steps; docs picture
