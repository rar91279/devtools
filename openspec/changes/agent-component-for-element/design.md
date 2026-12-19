## Context

Code read on HEAD `e5a9e1bb`. Contracts (docs/team/architecture.md section 4): the hook answers `devtoolstooldiscovery` on `window` with `respondWith(group)`; tool results are plain JSON or `{ error }`. No `types.ts` addition (the tool returns `{ id, name }`, built inside `agent-tools.ts`).

- `src/hook/agent-tools.ts`: six tools, `schema(properties, required)` builds a draft-07 object schema; `safely` turns throws into `{ error }`; `AgentToolDeps` gets its page reads injected from `install.ts:1148`.
- `src/hook/overlay.ts:301` `nearest(start)`: own `$au` refs (element first), Aurelia 1 `el.au.controller`, then `parentNode` and shadow host; returns `{ controller, id }` with the innermost active template controller. Exported from the overlay object (`overlay.nearest`, line 454) and already used for the Profiler's `ownerOf` (`install.ts:175-178`) with `componentName(found.controller)`.
- The tree ids: `getInstanceId` for Aurelia 2, `v1Id` for Aurelia 1, the same ids `aurelia_component_tree` returns.
- Spec `agent-tools` "Tool discovery" says every `inputSchema` parameter is a scalar; the element input is the first non-scalar one.
- No chrome-devtools-mcp source in the repo or `node_modules`; the input format comes from the user's research note (authorization of 2026-12-19).

## Verify first

1. The research note's format against what is reachable: the devtools-frontend `for_agents` third-party tools doc or the chrome-devtools-mcp release notes if the builder can read them; otherwise build to the note and let QA's manual check with chrome-devtools-mcp confirm (ASK USER A2 asks the user to try one call).
2. The unit spec of "Tool discovery" (`no tool's inputSchema has a property of type array`): it must keep passing with an `object` property.
3. `overlay.nearest` returns `null`, not a throw, for a detached element and for `document.body` on a page without Aurelia.
4. Measure: `build/hook.js` after the build, against item 1's 248,902 (expected about 249,383).

## Decisions

**D1 Tool.** `name: 'aurelia_component_for_element'`, `description: 'The Aurelia component that owns a page element: id and name for aurelia_component_state.'`, `inputSchema: schema({ element: { type: 'object', 'x-mcp-type': 'HTMLElement' } }, ['element'])`. `execute` inside `safely`: not `instanceof Element` → `{ error: 'element must be a page element.' }`; `deps.nearest(el)` null → `{ error: 'No Aurelia component owns this element.' }`; else `{ id, name: deps.name(controller) }`. `instanceof Element` uses the hook's realm; an element from a same-origin iframe fails it and gets the input error (agents address frames separately; shortcut noted in a code comment).

**D2 Deps.** `AgentToolDeps` gets `nearest: (node: Node) => { controller: unknown; id: string } | null` and `name: (controller: unknown) => string`; `install.ts` passes `overlay.nearest` and `componentName`.

**D3 No secrets.** The answer has only an id and a component name, so Hide values does not apply.

**D4 Same pick as Inspect.** The tool returns the innermost template controller when the element sits in an `if` or `repeat` view, as the Elements pane does; its id is in the tree (kind `template-controller`). The agent can ask `aurelia_component_tree` for the parent.

## Byte budget

Prototype on HEAD: +481 bytes (`build/hook.js` 249,030 → 249,511). With item 1 (-128) and item 4 (about +210): about 249,593 of 249,800. If the real build exceeds the bar, shorten this tool's description first; the bar is never raised.
