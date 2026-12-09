# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` (CSS changes) and `e2e/tests/performance-track.spec.ts` (settings order).

## 1. Baseline

- [x] 1.1 Components filter time on `?many=1000` on the starting commit (Measurement in `design.md`); numbers here. No rule 7.8 / 6.8 / 6.8 ms (design Results).

## 2. Setting and filter

- [x] 2.1 Failing unit tests "Stored value from before", "Rule hides and moves children up", "Rule off or invalid", "Show it", and a match on `tag`.
- [x] 2.2 `TreeHide` fields and parsing, the cached `RegExp`, `hideFlagOf` `'names'`, `showSelection`, announcement (D1-D3, D5).

## 3. Settings UI

- [x] 3.1 Failing rendered tests "Field and error", the checkbox and its label.
- [x] 3.2 Settings row with checkbox, field, 300 ms emit and error text (D4).

## 4. E2E

- [x] 4.1 "Aurelia 2 rule"; "Aurelia 1 rule" once.
- [x] 4.2 Settings order in `performance-track.spec.ts` gains the new box (D6).

## 5. Docs and close

- [x] 5.1 Guide Settings ("Components tree") and Components, Antora `settings.adoc`; the Settings docs screenshot with the rule.
- [x] 5.2 Re-measure 1.1 with a rule matching 100 rows and with none; numbers here. See design Results: within noise, faster with a rule that hides rows (1,000 rows, as no fixture names exactly 100).
- [x] 5.3 `openspec validate tree-name-rules --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Changes asked, fixed in `86202f02` (Show it clears every setting hiding the row).
- [x] 5.5 `bun run build` so `dist/` is current.
