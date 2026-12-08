## Why

After `resources-view`, a resource row says how often an element or attribute renders but not where, and value converters and binding behaviours have no count at all. "Where is `date-format` used?" still needs a text search in the sources.

Roadmap feature id: `resources-used-in` (roadmap "Next: round 24", item 6; closes backlog #45). Dependencies: `resources-view` (its tab, hook module and `ResourceRow`).

## What Changes

- The Resources detail gains "Used in": the rendered components whose templates use the resource, each a link that selects the component in Components.
- Value converter and binding behaviour rows gain a use count, from the binding expressions of rendered components.
- A note under Used in: "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted."
- Fixture local resources: a v2 element registered through `dependencies` and a v1 `<require>`, so `local to` and Used in are tested on both.

## v1 behaviour

Same, through the v1 controller tree and v1 binding expressions (`ValueConverter`/`BindingBehavior` expression classes).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `resources-tab` (added by `resources-view`): ADDED "Used in" and "Converter and behaviour counts".

## Impact

`src/hook/resources.ts` (`getResourceUsage(key)`, counts in `listResources`), `src/hook/expression.ts` (reuse its AST kind reading), `src/shared/types.ts` (`ResourceUsage`), `src/sidebar/sidebar-debug-host.ts`, `src/panel/tabs/resources-tab.ts|html`; fixtures (v2 `dependencies`, v1 `<require>`); unit and e2e tests; user guide. No permission, dependency or pre-hook byte.
