## Why

On Aurelia 1 the Memory tab counts only DOM nodes, listeners and page memory, shows "–" for every component row and has no leak check ("Component counts and the leak check need Aurelia 2."). The user put Aurelia 1 memory and the leak check in round 12 (backlog round-12 item 3); round 12's feedback items pushed it out.

Roadmap feature id: `aurelia1-memory-and-leaks` (roadmap "Next: round 13", item 5; architecture §19 R13-5; `profiler-rethink.md` §7).
Dependencies: `aurelia1-profiler` (v1 `Controller.prototype` lookup and the v1 owner stack for leak reasons).

## What Changes

- `getMemoryCounts` counts components, views, bindings, message subscribers and signal subscribers on Aurelia 1.
- The leak check runs on Aurelia 1 with the same steps, words and reasons; "kept for reuse" covers views held by a bound `if`/`else` or the router.
- The Aurelia 1 line under the table goes; "Check for leaks" shows on Aurelia 1.
- v1 fixture: `leaky-panel` behind `?leak`, as in the v2 fixture.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `memory-inspection`: MODIFIED "Memory counts contract"; ADDED "Exact Aurelia 1 counts".
- `memory-tab`: MODIFIED "Memory states" (no Aurelia 1 line).
- `leak-check`: MODIFIED "Leak check contract", "Check guide" (Aurelia 1 scenario); ADDED "Aurelia 1 weak tracking", "Aurelia 1 kept for reuse".

## Impact

`src/hook/memory.ts`, `src/hook/leaks.ts`, `src/hook/v1.ts`, `src/panel/tabs/memory-tab.*`, `leak-check.*`; v1 fixture (`components/leaky-panel.*`, `pages/home-page.*`, `main.js`, `bun.lock` normalized); specs, user guide "Memory tab", "Check for leaks", "Aurelia 1 limitations"; Antora `memory.adoc`, `aurelia-1.adoc`.
