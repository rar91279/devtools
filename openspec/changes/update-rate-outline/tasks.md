# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [x] 1.1 Recording cost with Track updates on, both fixtures, and the Components filter time on `?many=1000`, on the starting commit; numbers in `design.md` Results.

## 2. Outline strength

- [ ] 2.1 Failing unit tests "Strength by count" and the label at 12.
- [ ] 2.2 `drawBox` classes, CSS, forced colours, `shortcut:` wording (D1).

## 3. Most updated order

- [ ] 3.1 Failing unit tests "Ordered flat", "Rows without updates left out" and the unknown-filter text.
- [ ] 3.2 `sort:updates` in `QUALIFIERS`, `parseTreeQuery`, the flat item list (D2, D3).

## 4. E2E

- [ ] 4.1 "Hot flash" and "Most updated first" on the v2 fixture.
- [ ] 4.2 The same on the v1 fixture, three times.

## 5. Docs and close

- [ ] 5.1 Guide Track updates and Components ("Search"), Antora `components.adoc`; a docs screenshot of a `sort:updates` search.
- [ ] 5.2 Re-measure 1.1; numbers here and in `design.md`.
- [ ] 5.3 `openspec validate update-rate-outline --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
