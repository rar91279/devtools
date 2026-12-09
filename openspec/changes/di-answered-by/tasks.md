# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Hook

- [x] 1.1 Baseline: DI read time on `di-modes` (v2) and `service-scope` (v1), median of 7.
- [x] 1.2 Failing unit tests: "Own registration hides the root's", "Root singleton", "Not registered class", "Aurelia 1 resolver key", "Nothing is created" (container spy).
- [x] 1.3 D1-D4: export `lifetimeOf`; extend `findProvidingContainer`, `v1Dependency`, `extractEnhancedDependencies`; `EnhancedDependencyInfo` fields.

## 2. Inspector

- [x] 2.1 Failing rendered test "Line rendered" (panel and pane).
- [x] 2.2 D5 in `inspector-view.html|ts` and the DI styles.

## 3. E2E and docs

- [x] 3.1 E2E v2 `service-scope` and `di-modes`; "Aurelia 1 aggregator in real DevTools" three times.
- [x] 3.2 Guide DI row, Antora `components.adoc`; the DI read time after, into `design.md`.

## 4. Close

- [x] 4.1 `openspec validate di-answered-by --strict`.
- [x] 4.2 Senior Engineer code-quality review; fix should-fix findings. Changes asked, one should-fix (Aurelia 1 `Parent.of` answered from the parent container), fixed in `9c362f0`.
- [x] 4.3 `bun run build` so `dist/` is current.
