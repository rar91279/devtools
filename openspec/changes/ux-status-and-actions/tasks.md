# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees; never open a real IDE (stub editor). TDD. The UX expert reviews each changed UI before its commit. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.

## 2. Specs

- [x] 2.1 Add MODIFIED deltas for the requirements that quote the old forms (grep `openspec/specs` for "History ", "Select <", "attributes", "Save is disabled", "channel"): at least `messaging-tab` "Received by owner", `timeline-tab-ui` "Save the Timeline", the Components status requirement in `component-tree-ui`, the Router sub-tab requirement in `panel-router-tab`. `openspec validate ux-status-and-actions --strict`.

## 3. Build (unit first, then code)

- [x] 3.1 Status bar: Components (two items, custom attributes only), Messaging Subscribers (one item per group), Resources "N hidden", Store "N before reload", Router "History" label; zero items hidden (D1, D2).
- [x] 3.2 1.5 hover-only glyphs: Inspector Internals and Timeline stack frames join the Router hooks rule (D3).
- [x] 3.3 1.6 Sources and Editor pair: Resources detail and Memory leak row; disabled with the reason without a class; Resources "Class (unknown)" row hidden (D4).
- [x] 3.4 1.11 Validation and Messaging "Select in Components" (D5).
- [x] 3.5 1.12 Timeline Save hidden while empty.
- [x] 3.6 e2e (written, not run) and docs (`docs/user-guide.md`, Antora) for every changed text.

## 4. QA

- [ ] 4.1 QA: unit, lint, build; full Playwright suite; the status bar at narrow width (`Status bar at narrow width`); keyboard focus shows the hover-only glyphs.
