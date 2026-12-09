# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Text, Aurelia 1 first

- [x] 1.1 Failing unit tests "Aurelia 1 text", "Aurelia 2 text", "Secrets hidden" and the 1 MB cut against `storeActionTest`. Not a recording path: no baseline measurement (panel-side, on click).
- [x] 1.2 `storeActionTest` in `store-format.ts` (D1, D2).

## 2. Panel

- [x] 2.1 Failing rendered tests: the button, "Dropped state" and a row from before a reload disable it with the title.
- [x] 2.2 `copyAsTest`, fetch of missing states, `copyAsTestDisabled`, announcement (D3).

## 3. E2E

- [x] 3.1 "Aurelia 1 clipboard" with the test's clipboard permission; three times.
- [x] 3.2 The same once on the Aurelia 2 fixture.

## 4. Docs and close

- [x] 4.1 Guide Store, Antora `store.adoc`.
- [x] 4.2 `openspec validate store-action-as-test --strict`.
- [x] 4.3 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding (roadmap round 30 status).
- [x] 4.4 `bun run build` so `dist/` is current.
