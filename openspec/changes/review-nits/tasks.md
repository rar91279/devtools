# Tasks

TDD. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. One commit per nit.

## 1. Nits

- [x] 1.1 Nit 1: unit for `selectParent` unchanged behaviour; `selectComponent` returns `void`; callers adjusted; `tsc` green.
- [x] 1.2 Nit 2: unit first: a 1000-view repeat, 100 `mousemove` events on the same element scan the views at most once; a move to another element scans again; the hit is the same as before. Implement D1.
- [x] 1.3 Nit 3: unit first: `withRoot` called once for a report with three leaked components; reasons unchanged. Implement.
- [x] 1.4 Nit 6: named `const`; the existing settings-page text tests unchanged and green.
- [x] 1.5 Nit 7: `readonly jetbrainsPorts`; `open-in-editor-devtools.spec.ts` green.
- [x] 1.6 Nit 9: unit first: new rows keep the list at the top when scrolled to the top, and raise "Show <n> new" otherwise; remove `stick`.

## 2. Restore notice

- [x] 2.1 Unit first (the three scenarios of the delta spec, fake timers on `RESTORE_MS`).
- [x] 2.2 Implement D2 in `components-tab.ts|html`; announce once.
- [x] 2.3 User guide (Components, selection after reload) and Antora `components.adoc`: one sentence with the note.

## 3. Audit items

- [x] 3.1 D3.1: unit first: 100 publishes to 5 subscribers parse each subscription stack once; rows unchanged. Implement.
- [x] 3.2 D3.2: unit first: 100 events on a listener whose binding no walk finds run one walk; a tree change allows one more. Implement.
- [x] 3.3 D3.3: unit first: a miss of `getComponentByKey` answers not found and evaluates no `getComponentTree` or `getAllInfo`. Delete the fallbacks and the two dead functions; `grep -rn getSimplifiedComponentTree src` empty.
- [x] 3.4 D3.4: unit first (fake timers): the Elements pane hidden runs no detection eval and no property poll; shown again resumes both. Implement; panel tests unchanged.
- [x] 3.5 D3.5: delete the pairs; templates and tests read `status`; `tsc` and lint green.

## 4. Close

- [x] 4.1 Full unit suite, full Playwright suite once, docs screenshots unchanged beyond noise.
- [x] 4.2 Sync specs `component-tree-ui`, `elements-sidebar`; `openspec validate review-nits --strict`.
- [x] 4.3 Senior Engineer review: changes; both should-fix findings fixed (picker hit dropped on stop in 3fc1e5d, inspector read-only during the restore in a2c4bfc).
