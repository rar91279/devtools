# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture (`dist` and `dist-prod` for v2) before e2e. Never assert DOM elements with `toBe`/`toEqual`; compare ids, names and attributes. The pre-hook stays byte-identical (3753 bytes).

## 1. Aurelia 1 recording cost (a)

- [ ] 1.1 Baseline: build `6eca505` and HEAD into separate scratchpad copies; paired A-B-A-B runs, six each, v1 fixture, Profiler recording and Performance track on (D1); one set on v2 as a control. Numbers and the verdict into `design.md` and here.
- [ ] 1.2 If real (D2): the same run on `5846e4e^`, `133f213`, `abbe597`; a CPU profile through a page CDP session; a failing unit test for the cause; the fix; the paired run again within 15% of the base. If not real: record "noise, watch closed" and skip to 2.

## 2. Aurelia 1 with (b)

- [ ] 2.1 Fixture: `with.bind="users[0]"` in the v1 `app.html` with its hint; rebuild the v1 fixture.
- [ ] 2.2 E2E "Element inside a with on the v1 fixture" in `scope-chain-devtools.spec.ts`; fix a defect it shows with a failing unit test first; three times.

## 3. Open in Aurelia panel (c)

- [ ] 3.1 E2E "Link in real DevTools" on both fixtures (D4); record which path ran.

## 4. Object-valued setter (d)

- [ ] 4.1 `grep` that `contact` is free on both `user-card`s; add the pair (D5); rebuild both fixtures (`dist` and `dist-prod` for v2).
- [ ] 4.2 Failing rendered unit "Disclosure and no editor"; e2e "Children one step in" on both fixtures; fix `inspector-internals.css` if it fails.
- [ ] 4.3 Re-take only the docs screenshots that show `user-card` Computed.

## 5. Docs (e)

- [ ] 5.1 The fetch-client sentence in the guide's Memory chapter and Antora `memory.adoc`.

## 6. Close

- [ ] 6.1 `openspec validate round-27-leftovers --strict`.
- [ ] 6.2 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 6.3 `bun run build` so `dist/` is current.
