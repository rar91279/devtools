# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Move

- [ ] 1.1 Run the Reactivity data-flow and scope-chain spec files; record counts.
- [ ] 1.2 Move `v1TemplateController` and `v1Declaration` to `v1.ts` (D1); 1.1's files pass with the same counts.

## 2. Labels

- [ ] 2.1 Failing units first (D2): the v1 repeat label, the `[key, value]` declaration, the `with` frame, the no-anchor fallback; update the existing Aurelia 1 scenario to the new label.
- [ ] 2.2 Implement D2 (`v1ItemOf` dep from `install.ts`, `describeV1`, `itemFrameOf`); remove the `scope-chain.ts` `shortcut:`.

## 3. Node start

- [ ] 3.1 Failing unit first (D3): a plain node in the second repeat view starts at that view's frame; a node outside any view starts at the component.
- [ ] 3.2 Implement D3 in `nodeScopeChain`; remove the `install.ts` `shortcut:`.

## 4. E2E

- [ ] 4.1 Aurelia 1 fixture: inspector Scope chain of a component in the repeat shows the `repeat.for` label; an Elements selection of a plain node inside an item shows that item first. Three times.
- [ ] 4.2 `scope-chain-devtools`, `aurelia1-devtools` and the Reactivity e2e stay green.

## 5. Close

- [ ] 5.1 User guide and Antora pages: the Aurelia 1 Scope chain labels and node start (replace "(Aurelia 1: `repeat item 2`)").
- [ ] 5.2 Sync spec `scope-chain`; `openspec validate v1-scope-chain-repeat --strict`.
- [ ] 5.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.4 `bun run build` so `dist/` is current.
