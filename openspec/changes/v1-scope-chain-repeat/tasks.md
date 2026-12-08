# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Aurelia 1 e2e three times. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes).

## 1. Move

- [x] 1.1 Run the Reactivity data-flow and scope-chain spec files; record counts. `hook-data-flow`, `hook-scope-chain` and `inspector-reactivity`: 72 passed.
- [x] 1.2 Move `v1TemplateController` and `v1Declaration` to `v1.ts` (D1); 1.1's files pass with the same counts. `v1TemplateController` takes the `refs` function instead of the data-flow deps; same 72 passed (`ad1c556`).

## 2. Labels

- [x] 2.1 Failing units first (D2): the v1 repeat label, the `[key, value]` declaration, the `with` frame, the no-anchor fallback; update the existing Aurelia 1 scenario to the new label. Failed first: the v1 label, `[id, user]`, `i of 5`, the `with` frame with its item context, and the no-anchor fallback.
- [x] 2.2 Implement D2 (`v1ItemOf` dep from `install.ts`, `describeV1`, `itemFrameOf`); remove the `scope-chain.ts` `shortcut:`. `itemFrameOf` reads a v1 frame with a `parentOverrideContext` and no `$index` as a `with` frame without a DOM walk (component contexts have none) (`7e0f148`).

## 3. Node start

- [x] 3.1 Failing unit first (D3): a plain node in the second repeat view starts at that view's frame; a node outside any view starts at the component. Failed first; a second case passes the Elements pane dom path, which starts `html > html:nth-of-type(1)` and never resolved (`41620bf`).
- [x] 3.2 Implement D3 in `nodeScopeChain`; remove the `install.ts` `shortcut:`. New `v1ViewHolding` in `v1.ts`; the chain starts from `{ host: node }` so the v1 lookups walk up from the node. Beyond the design: the inspector now asks for the node chain for any Elements selection that is not a component (`312098e`), because the pane shows the nearest component and so never asked for `{ nodeId }`; this also fixes Aurelia 2, which the user guide already described.

## 4. E2E

- [x] 4.1 Aurelia 1 fixture: inspector Scope chain of a component in the repeat shows the `repeat.for` label; an Elements selection of a plain node inside an item shows that item first. Three times. The user-card repeat label, and a message-log `li` on `/about` after two `counter:changed` publishes (no fixture change); plus an Aurelia 2 team `div` on `?scopes`. Aurelia 1 tests passed 3 of 3 with `--repeat-each=3` (`bed9160`).
- [x] 4.2 `scope-chain-devtools`, `aurelia1-devtools` and the Reactivity e2e stay green. `scope-chain-devtools` 7 passed; `aurelia1-devtools`, `aurelia1-hook`, `reactivity-devtools`, `reactivity` and `inspector-devtools` 83 passed.

## 5. Close

- [x] 5.1 User guide and Antora pages: the Aurelia 1 Scope chain labels and node start (replace "(Aurelia 1: `repeat item 2`)"). No screenshot shows these labels; none regenerated.
- [x] 5.2 Sync spec `scope-chain`; `openspec validate v1-scope-chain-repeat --strict`. Plus a scenario for the Elements selection inside a component.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings. Own review of the diff only; no separate reviewer.
- [x] 5.4 `bun run build` so `dist/` is current.
