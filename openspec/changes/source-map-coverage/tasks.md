# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild the v2 fixture (`dist` and `dist-prod`) before e2e. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes).

## 1. Baseline and checks

- [x] 1.1 Open in editor time for `user-card` on the v2 fixture on the starting commit; numbers in `design.md` Results.
- [x] 1.2 Check that `getResources` gives the document with content in the panel's frame, and whether the e2e static server can send a `SourceMap` header; record both in Findings.

## 2. Index maps

- [x] 2.1 Failing unit tests "Two sections" and "Section url fetched once" (`source-map.ts`, `source-locator.ts`).
- [x] 2.2 `SourceMap` sections and the locator's section fetch (D1).

## 3. Header

- [x] 3.1 Failing unit tests "SourceMap header" and "X-SourceMap header", and "No request while a comment exists".
- [x] 3.2 `fetchScript` in `LocatorDeps` and `sidebar-debug-host.ts`; `loadMap` order (D2).

## 4. Inline scripts

- [x] 4.1 Failing unit test "Inline script block".
- [x] 4.2 Document blocks as script sources with offsets (D3).

## 5. Fixture and E2E

- [x] 5.1 Fixture: index-mapped script and inline script (D5); rebuild.
- [x] 5.2 "Index-mapped function" and "Inline script function" e2e; the header case if the server can send it.
- [x] 5.3 The existing Open in editor, Open template and stack-site unit and e2e tests on both fixtures.

## 6. Docs and close

- [x] 6.1 Guide Open in editor ("Source maps"), Antora source navigation page.
- [x] 6.2 Re-measure 1.1; numbers here and in `design.md`.
- [x] 6.3 `openspec validate source-map-coverage --strict`.
- [ ] 6.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 6.5 `bun run build` so `dist/` is current.
