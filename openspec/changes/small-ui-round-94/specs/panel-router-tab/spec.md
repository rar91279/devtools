## MODIFIED Requirements

### Requirement: Open route source in Sources
The detail toolbar SHALL offer Open in Sources for the route component (`aria-label` "Open <component> in Sources", `aria-keyshortcuts` "Alt+O"). Each hook row and a function fallback row SHALL offer one too (`aria-label` "Open <hook> of <owner> in Sources"), then Open in editor for the same function. Open in Sources SHALL evaluate `inspect()` on what `getRouteSource` returns. For a lazy route not loaded yet or a redirect, it SHALL be `aria-disabled` with the reason as `title`.

#### Scenario: Eval string
- **WHEN** `openRouteSource('/users/:id', 0)` is called on the host (unit test)
- **THEN** the evaluated string calls `inspect(` on the hook's `getRouteSource` with the JSON-encoded route id and `0`, and contains no other page-derived text

#### Scenario: Sources opens in real DevTools
- **WHEN** a route is selected in the Router tab of the real DevTools panel and the user activates Open in Sources (real DevTools over CDP, `store-devtools.spec.ts` pattern)
- **THEN** the DevTools Sources panel becomes the selected panel and, with the fixture's source maps, shows `user-detail.ts`, never the bundle or `@aurelia/*`

#### Scenario: Disabled for a lazy route that has not loaded
- **WHEN** the user selects `reports` before visiting it
- **THEN** the toolbar Open in Sources button has `aria-disabled="true"` and `title` "Component is not loaded yet", and activating it makes no host call

#### Scenario: Lifecycle hook method opens in Sources
- **WHEN** the user activates Open in Sources on a `(lifecycle)` hook row in real DevTools (manual check)
- **THEN** Sources opens on the lifecycle class's method
