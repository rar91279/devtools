# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` when CSS changes.

## 1. Baseline and checks

- [x] 1.1 Panel heap after 20 reloads with 50 dispatches each on the starting commit (v1 fixture); number here. 13.0 MB (see design Results).
- [x] 1.2 Check that `onPageNavigated` fires before the new page's first snapshot on both fixtures (D6); finding in `design.md`.

## 2. Panel, Aurelia 1 first

- [x] 2.1 Failing unit tests "Kept under a divider", "Option off", "Earlier row", "Cap and Clear".
- [x] 2.2 Pages, divider rows, `${page}:${index}` fetch keys, read-only getter, cap and Clear (D2-D5).

## 3. Rendered

- [x] 3.1 Failing rendered tests: the checkbox, the divider text, the read-only title and "State not kept (page reloaded)".
- [x] 3.2 Toolbar checkbox with `preferences.ts` key (D1), divider row style from tokens.

## 4. E2E

- [x] 4.1 "Aurelia 1 reload" and "Earlier row selected"; three times.
- [x] 4.2 The same once on the Aurelia 2 fixture.

## 5. Docs and close

- [x] 5.1 Guide Store ("Keep on reload"), Antora `store.adoc`; one docs screenshot of the log with a divider.
- [x] 5.2 Re-measure 1.1 with the option off and on; numbers here. Off 13.1 MB, on 13.5 MB (see design Results).
- [x] 5.3 `openspec validate store-keep-log-on-reload --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Changes asked, fixed in `b90f1b0b` (bound kept states, recover a trimmed earlier selection).
- [x] 5.5 `bun run build` so `dist/` is current. Done in the round 30 QA build.
