# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names, attributes and numbers. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times. Run `tests/spacing.spec.ts` and `tests/styles.spec.ts` when CSS changes.

## 1. Baseline and checks

- [ ] 1.1 Tree read time on `?many=1000` (v2) and the v1 tree read on the starting commit; numbers here.
- [ ] 1.2 Re-read the anchors in `design.md` Context on the starting commit; pick the fixture element (D6).
- [ ] 1.3 Check the Aurelia 2 host tag for `<import as>` and `aliases` (D2); finding in `design.md`.

## 2. Hook, Aurelia 1 first

- [ ] 2.1 Failing unit tests "Aurelia 1 require as", "Same name or containerless", "Dependencies by used name".
- [ ] 2.2 `v1HostTag`, `buildV1Tree` `tag`, `v1Dependencies` (D1, D5), `ComponentNode.tag`.
- [ ] 2.3 If 1.3 confirms the gap: the same tests and `buildTree` for Aurelia 2 (D2).

## 3. Panel

- [ ] 3.1 Failing rendered unit tests "Label parts" and "Either name".
- [ ] 3.2 Label getters for tree rows and the inspector header, search on both names (D3, D4).

## 4. E2E

- [ ] 4.1 v1 fixture `<require as>` (D6); rebuild the fixture.
- [ ] 4.2 "Aurelia 1 row", "Search selects it", "Header and Dependencies"; three times.
- [ ] 4.3 Aurelia 2: the row check once on an aliased element if 2.3 was built; else the existing tree specs stay green.

## 5. Docs and close

- [ ] 5.1 Guide Components ("Names"), "Aurelia 1 differences" (attributes under `as`), Antora `components.adoc`.
- [ ] 5.2 Re-measure 1.1; numbers here.
- [ ] 5.3 `openspec validate v1-require-as-names --strict`.
- [ ] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.5 `bun run build` so `dist/` is current.
