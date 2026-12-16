# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Commit each finished task.

## 1. No-match states (QA 14)

- [x] 1.1 Failing unit tests per tab (Store, Resources, Messaging messages, Services): a filter that hides every row shows `No <things> match "q".` and "Clear filter"; Clear empties the filter and focuses it.
- [x] 1.2 Design D1; 1.1 passes.
- [x] 1.3 E2e on the v2 fixture (Resources and Store) and the v1 fixture (Services): type a query that matches nothing, read the line, press Clear filter.

## 2. Component name links (QA 12)

- [x] 2.1 Design D2 in `inspector-view.html` and `resources-tab.html`; update the rendered tests that look for the select icon.
- [x] 2.2 E2e: Resources "Used in" `app` is a `link-btn` and selects `app` in Components.

## 3. Component count (UX 9)

- [x] 3.1 Failing unit test in `tests/components-tab.spec.ts`: a tree with 3 elements, 2 custom attributes and 1 template controller shows "3 components · 3 attributes"; a tree without attributes shows "3 components"; the announcement says "Tree updated, 3 components.".
- [x] 3.2 Design D3; 3.1 passes; e2e count expectations on both fixtures updated; guide sentences that quote the count updated.

## 4. Check

- [x] 4.1 `openspec validate empty-and-link-consistency --strict`.
