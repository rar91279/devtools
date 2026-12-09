# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Hook

- [x] 1.1 Failing unit tests: "Alias registered first", "Prototype method is no alias", Used in through `hl`, "Attribute and element", "Aliased require counted once".
- [x] 1.2 D1-D3: `v1Aliases` in `v1.ts`, `listV1`, `definitionInfo`, `v1Dependencies`; make 1.1 pass.

## 2. Fixture and e2e

- [x] 2.1 D4: `aliases: ['hl']` and one `hl` use with its hint; rebuild the v1 fixture.
- [x] 2.2 E2E "Aliases on the v1 fixture" and Definition Aliases `hl` on the selected attribute; three times.
- [x] 2.3 D5: v2 "local to service-scope" Show in Services e2e, once.

## 3. Docs

- [x] 3.1 Guide `:355` (Aurelia 1 Aliases for attributes) and `:2138` ("no Show in Services" only); Antora `aurelia-1.adoc`, `resources.adoc`.

## 4. Close

- [x] 4.1 `openspec validate v1-attribute-aliases --strict`.
- [x] 4.2 Senior Engineer code-quality review; fix should-fix findings. Approved, no actionable finding.
- [x] 4.3 `bun run build` so `dist/` is current.
