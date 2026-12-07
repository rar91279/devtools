# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E needs `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Title

- [ ] 1.1 `tests/panel-app.spec.ts`: expect the D1 title; see it fail.
- [ ] 1.2 Change the title in `src/panel/panel-app.ts`; update the guide or Antora text if it quotes the old title.

## 2. Layer preference

- [ ] 2.1 Unit (Timeline tab): the three `timeline-tab-ui` scenarios; see them fail.
- [ ] 2.2 Implement D2 (`PREF_TIMELINE_LAYERS_OFF` in `src/sidebar/preferences.ts`, read/migrate/write in `timeline-tab.ts`).
- [ ] 2.3 Timeline e2e green.

## 3. Turn on

- [ ] 3.1 Unit: `turnOnUpdateHighlight()` twice leaves `updateHighlight` on; called while on stays on; see it fail.
- [ ] 3.2 Implement D3 in `src/sidebar/devtools-shell.ts`; bind it in `components-tab.html` and `sidebar-app.html`.
- [ ] 3.3 The `in-place-switches` Turn on e2e stays green.

## 4. Archive, docs, build

- [ ] 4.1 D4: archive the round 15 changes in build order; `openspec validate --all --strict` green; only `round-15-leftovers` and the round 16 changes stay under `openspec/changes/`.
- [ ] 4.2 Add this change's specs to `openspec/specs/devtools-panel`, `timeline-tab-ui`, `component-inspector`.
- [ ] 4.3 Senior Engineer code-quality review; fix must-fix findings.
- [ ] 4.4 `bun run build`.
