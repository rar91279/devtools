# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [x] 1.1 Dispatch cost on the starting commit (Measurement in `design.md`), v1 fixture; numbers here. Done: 52.3 and 47.9 ms per 500 dispatches (design.md, Measurement).

## 2. Hook, Aurelia 1 first

- [x] 2.1 Failing unit tests "Pinned preview", "Missing path", "No pin, no read", "Kept and dropped records", "Unpin" against an `aurelia-store` entry.
- [x] 2.2 `push` with the pin (D2), `storePin` (D3), `view` passing `pinned`, `StoreActionRecord.pinned`; the same tests against an `@aurelia/state` entry.

## 3. Panel

- [x] 3.1 Failing rendered unit tests "Row action and chip", "Row value", and the stored pin per origin and store name.
- [x] 3.2 `property-list` `pin` bindable, Store toolbar chip and Unpin, log row span, `preferences.ts` key (D4).

## 4. E2E

- [x] 4.1 "Aurelia 1 values per action" and "Reopen DevTools"; three times.
- [x] 4.2 "Aurelia 2 values per action"; once.

## 5. Docs and close

- [x] 5.1 Guide Store, Antora `store.adoc`; one docs screenshot of the log with a pinned path.
- [x] 5.2 Re-measure 1.1 with no pin and with a pin; numbers here. Done: within noise (design.md, Measurement).
- [x] 5.3 `openspec validate store-pinned-path --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.5 `bun run build` so `dist/` is current.
