## Why

Round 78 item 2, gaps G3 and G4 of `docs/team/parity-research-2026-12-21.md`.

- G3: Vue's agent has `router-matches`. Our Router tab has Check match (`testRoute` in the hook, Aurelia 1 and 2), but no agent tool reaches it, so an agent debugging a 404 or a redirect must navigate to find out.
- G4: React's chrome-devtools-mcp gives the owner stack and the component's source. Our `aurelia_read definition` gives the definition facts and `declaredIn`, but no owner chain and no class name, so an agent cannot go from a runtime id to the code it must edit.

## What Changes

- `aurelia_read` area `route`: `id` is the path (with query); it answers what the Router tab's Check match answers (route, params, query, redirect, rest, child levels, fallback), read only, without navigating. Aurelia 1 and 2.
- `aurelia_read definition` adds `owners` (the component's parents in the component tree, root first, each `{ id, name }`) and `className` (the view-model class name as the page has it; minified builds show the minified name). Aurelia 1 and 2.
- No bundle file or line: the hook cannot read where a class is defined (only DevTools reads a function's location; the panel maps it through source maps). Dropped, see design.
- No UI change.

## Capabilities

### Modified Capabilities
- `agent-tools`: the route area, owners and class name in the definition area.

## Impact

`src/hook/agent-tools.ts`; unit `tests/hook-agent-tools.spec.ts`; e2e (written, QA runs) `e2e/tests/agent-tools-devtools.spec.ts`; docs `agent-tools.adoc`, `docs/user-guide.md` Agent tools. `build/hook.js` about +300. No dependency, permission or manifest change.
