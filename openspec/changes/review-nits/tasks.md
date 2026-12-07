# Tasks

TDD. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. One commit per nit.

## 1. Nits

- [ ] 1.1 Nit 1: unit for `selectParent` unchanged behaviour; `selectComponent` returns `void`; callers adjusted; `tsc` green.
- [ ] 1.2 Nit 2: unit first: a 1000-view repeat, 100 `mousemove` events on the same element scan the views at most once; a move to another element scans again; the hit is the same as before. Implement D1.
- [ ] 1.3 Nit 3: unit first: `withRoot` called once for a report with three leaked components; reasons unchanged. Implement.
- [ ] 1.4 Nit 6: named `const`; the existing settings-page text tests unchanged and green.
- [ ] 1.5 Nit 7: `readonly jetbrainsPorts`; `open-in-editor-devtools.spec.ts` green.
- [ ] 1.6 Nit 9: unit first: new rows keep the list at the top when scrolled to the top, and raise "Show <n> new" otherwise; remove `stick`.

## 2. Restore notice

- [ ] 2.1 Unit first (the three scenarios of the delta spec, fake timers on `RESTORE_MS`).
- [ ] 2.2 Implement D2 in `components-tab.ts|html`; announce once.
- [ ] 2.3 User guide (Components, selection after reload) and Antora `components.adoc`: one sentence with the note.

## 3. Close

- [ ] 3.1 Full unit suite, full Playwright suite once, docs screenshots unchanged beyond noise.
- [ ] 3.2 Sync spec `component-tree-ui`; `openspec validate review-nits --strict`.
- [ ] 3.3 Senior Engineer review.
