## 1. Verify
- [x] 1.1 Real snapshots of `app`, `counter` and `user-card` as test data, for Aurelia 1 and 2
- [x] 1.2 Tokens, icons and the dynamic import decision
## 2. Model and layout (round item 2)
- [x] 2.1 Red tests: model, chain of one property, left-out hops, no arrow for containment
- [x] 2.2 Red tests: no overlap, no arrow through a box, determinism, cycles, 50, 150 and 300 boxes
- [x] 2.3 Typed pure module, moved from the prototype
## 3. View (round item 3)
- [x] 3.1 Element with boxes, arrows, kinds, reasons and hidden values
- [x] 3.2 Highlight, details column, choice of the whole component or one property
- [x] 3.3 Zoom, pan, Fit, arrow keys, accessible names, reduced motion, forced colours
- [x] 3.4 UX expert compares with the prototype before the commit **Closed 2026-12-24.** Overruled: round 94 gave the graph a new look, which the UX expert reviewed.
## 4. Opening, refresh, limits and docs (round item 4)
- [x] 4.1 `show-graph` callback, header and row buttons, palette entry, focus return
- [x] 4.2 Keyed refresh, selection change, reload, detach
- [x] 4.3 Limit of 300 boxes (built); time for 150 and 300 recorded in the design (open: QA runs `reactivity-graph-devtools`, which logs it)
- [x] 4.4 e2e spec for both fixtures (written, not run) and a screenshot step for the Components page
- [x] 4.5 Components page, shortcuts page if keys are listed there, store text, CHANGELOG (Unreleased)
- [x] 4.6 Delete the prototype and its test in `tests/release-files.spec.ts`; mark the decision in `docs/team/reactivity-graph-exploration.md`
- [x] 4.7 Lint, unit tests, build; report the bytes of `panel.js`, `panel.css` and the shared chunk; no graph code in the sidebar and Sources bundles
## 5. QA
- [x] 5.1 Side by side with the prototype (`git show` gives the file) for counter, user-card and app, light and dark, as `.playwright-mcp/r93-graph-*.png`
- [x] 5.2 e2e once headed and once with SLOW=4; screen reader names; keyboard only
- [x] 5.3 Panel responsive with 150 and 300 boxes under continuous changes
