## Context

Read on HEAD `47100ab0`.

- `src/hook/router.ts` `testRoute(records, path)` (install.ts:657 `hooks.testRoute`): Aurelia 2 through `recognize()`, Aurelia 1 through the router's recognizers, child levels only for the open route; `{ error }` for an empty path or no router. The Router tab's Check match calls the same function.
- `src/hook/agent-tools.ts` `read()`: `CALLS` maps an area to a hook call; `byId` areas need an id; `definition` adds `declaredIn` from `getComponentByKey`.
- `definitionInfo` (definition.ts) has no class name; `ComponentInfo`-like types elsewhere carry `className` (types.ts:705, resources), so the hook already reads class names for resources.
- The agent tree (`deps.tree()`) holds parents implicitly; its ids are the panel's ids.
- A function's script and line are not readable from page JavaScript (DevTools reads `[[FunctionLocation]]`); the panel opens sources through `inspect()` and maps them with source maps.

## Verify first

1. `testRoute` result masking: the result is route config text, params and query; it goes through `mask` like other areas. Check a query param named `token` is hidden.
2. How resources read the class name (the existing `className` helper) on both versions; reuse it for `className`, do not add another.
3. Owners: walk `deps.tree()` once (one tree read per call, as `aurelia_component_tree` does); an id deeper than the 2000-node cap of the tree tool still resolves (the walk is not capped).
4. Measure `build/hook.js`: at most +350.

## Decisions

**D1 `route` is an area.** `aurelia_read { area: 'route', id: '/users/7?tab=a' }`; `id` required ("route needs an id" error reused, the description says id is the path). No new tool.

**D2 `owners` root first.** `[{ id, name }, …]` from the app root to the parent; empty for a root. Template controllers are included as the tree shows them (the agent can skip them by name).

**D3 `className`.** The view-model class name through the existing helper; `null` when there is none.

**D4 No source location.** Not built: page JavaScript cannot read where a function is defined, and the panel is not in the agent's path. The agent searches its sources for `className` or the definition name.

## Not done

- A source file and line for the definition (see D4).
- Navigating from the tool (writes stay one property; G9 is not approved).
