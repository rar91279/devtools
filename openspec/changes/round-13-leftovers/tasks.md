# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Pending selection

- [ ] 1.1 Components tab unit: unknown id, next snapshot has it: one extra tree read, row selected (compare ids, never DOM elements with `toBe`).
- [ ] 1.2 Unit: unknown id, next snapshot lacks it: selection unchanged, live region text exactly "This component is no longer on the page.".
- [ ] 1.3 Implement D1.
- [ ] 1.4 E2E (`timeline.spec.ts` or `navigation.spec.ts`): click User 1, activate the navigation row's component link at once: `user-detail` is selected.

## 2. Profile file check

- [ ] 2.1 `tests/profile-file.spec.ts`: the three broken variants give `NOT_A_PROFILE`; `kind: 'future-kind'` loads; a 65-deep span chain is refused.
- [ ] 2.2 Implement D2.

## 3. Settings scan

- [ ] 3.1 Settings unit: stored JetBrains prefs with `product`: zero fetch calls on open, option text "RustRover (port 63343)"; switching from VS Code to JetBrains asks 11 ports; "Search again" asks 11 ports.
- [ ] 3.2 Implement D4 (`EditorPrefs.product`).
- [ ] 3.3 Adjust the stub-IDE e2e to press "Search again" first.

## 4. Flaky e2e, docs, build

- [ ] 4.1 `profiler.spec.ts`: D3; run it with `--repeat-each=5`.
- [ ] 4.2 Sync `openspec/specs/component-tree-ui`, `profiler-tab-ui`, `devtools-settings`; user guide "Open in editor" (scan on preset switch and Search again); Antora `settings.adoc`.
- [ ] 4.3 `bun run build`.
