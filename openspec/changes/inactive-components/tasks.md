# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [x] 1.1 Tree read time on `?many=1000` on the starting commit (Measurement in `design.md`); numbers here. Starting commit `b535d561`, `loadComponentTree` round trip, median of 7 after two warm-ups, three runs: 71.6 / 62.1 / 114.5 ms (the second read per run, also without the setting, gave 66.5 / 111.9 / 100.8 ms). The spread is garbage collection in the panel, not the walk.

## 2. Hook, Aurelia 1 first

- [x] 2.1 Failing unit tests "Aurelia 1 cached if", "Aurelia 1 without cache", "Option off", "Ids walk unchanged".
- [x] 2.2 `walkV1` and `buildV1Tree` with the cached option (D2); `ComponentNode.inactive`; the snapshot call takes the option.
- [x] 2.3 Failing unit test "Aurelia 2 else showing", plus stubs for a `Case.view` and a promise branch view; then `walk` and `buildTree` with the option.

## 3. Panel

- [x] 3.1 Failing unit tests "Default and stored", "Muted row", "Only cached rows", "Read-only cached component".
- [x] 3.2 The setting (D1), the badge and row class (D3), `is:cached` (D5), the inspector note and read-only mode (D4); muted style in `component-tree.css` with existing tokens, checked in both themes.

## 4. E2E

- [x] 4.1 "Aurelia 1 toggled panel"; three times.
- [x] 4.2 "Aurelia 2 toggled panel and no cache".

## 5. Docs and close

- [x] 5.1 Guide Components and Settings "Components tree", Antora `components.adoc`; one docs screenshot with a cached row.
- [x] 5.2 Re-measure 1.1 with the setting off and on; numbers here. Off 70.9 / 63.2 / 110.1 ms, on 63.0 / 108.8 / 101.1 ms: both within the noise of the starting commit (`INACTIVE_MEASURE=1` on `e2e/tests/inactive-components-devtools.spec.ts` prints them).
- [x] 5.3 `openspec validate inactive-components --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.5 `bun run build` so `dist/` is current.
