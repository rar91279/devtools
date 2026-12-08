# Tasks

TDD: write the failing test first in each group. Every group ends with `bun test` and `bun run lint` green. E2E headless, never `HEADED`, never ports 4180/4181. Record the unit count and `dist/build/prehook.js` size first; the pre-hook stays byte-identical. Never assert DOM elements with `toBe`/`toEqual`.

## 1. Measure before

- [ ] 1.1 Write the M1 script (design "Measurement") in the session scratch folder; run it on the commit this item starts from; write the number and script name here.

## 2. Hook

- [ ] 2.1 Unit first (D1, D3): repeat into a child bindable; nested repeats (depth 2); `with`; `if`/`else` follows only the rendered branch; a repeat local shadowing an owner property; Map and number iterables.
- [ ] 2.2 Unit first (D2): 50 identical views give one hop `in each of 50 items`; 250 views read 200 and end with `and 50 more`.
- [ ] 2.3 Implement D1-D3; `DataFlowHop.depth`.
- [ ] 2.4 Unit first (D4): Aurelia 1 repeat into a child. Implement.

## 3. Panel

- [ ] 3.1 Unit first (D5): a depth-1 hop is indented one step, depth 2 two steps; the controller hop is plain text.
- [ ] 3.2 Implement D5.
- [ ] 3.3 User guide (Reactivity) and Antora `components.adoc`: Copy section; remove the Limits sentence.

## 4. Close

- [ ] 4.1 Measure after: M1 on the item's last commit; number here next to 1.1.
- [ ] 4.2 E2E: on the v2 fixture `app`'s `users` Goes to shows `user-card · name` `in each of 4 items` one step in; v1 the same; `reactivity.spec.ts` budget green with `stressItems` on; Aurelia 1 specs three times; full unit suite.
- [ ] 4.3 Sync specs `reactivity-inspection`, `reactivity-section`; `openspec validate data-flow-into-views --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.5 `bun run build` so `dist/` is current.
