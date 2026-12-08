# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`; compare ids and names. The pre-hook stays byte-identical (3753 bytes).

## 1. Hook

- [x] 1.1 Failing unit tests for the four unit scenarios (fake v2 controllers with synthetic views and `nodes`, as the `nodeScopeChain` tests build them).
- [x] 1.2 D1: extract the innermost-view walk from `nodeScopeChain`; existing Scope chain `{ nodeId }` tests stay green.
- [x] 1.3 D2/D3: the new step in `resolveOverrideContextFromNode`; make 1.1 pass.

## 2. E2E

- [x] 2.1 Failing e2e first on the starting commit: v2 fixture `?scopes`, select the second `div.team` in the Elements panel, Repeat context shows `team` and `$index` 1. Then green after 1.3.
- [x] 2.2 Aurelia 1 regression once: `message-log` `<li>` still shows `message` in the Elements pane.

## 3. Close

- [x] 3.1 User guide and Antora: none needed beyond checking the Repeat context sentence still holds (it says what is shown, not how).
- [x] 3.2 `openspec validate elements-repeat-item --strict`.
- [x] 3.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 3.4 `bun run build` so `dist/` is current.
