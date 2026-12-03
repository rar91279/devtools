# Proposal

## Why

Users who find a component or a value in our UI often need it in the Console, to call a method, check identity or "Store as global". Today the only way is to copy a serialized copy, which loses the live object. Angular DevTools solves this with `$ng0..$ng4` and "Log to console". The Project Owner adopted that as roadmap item 1 of "Next: inspired by Angular DevTools" (analysis A1, P1, effort S). The spike in `aurelia-capabilities.md` §13 covered A2, A3 and A5 only, so the A1 scope is unchanged.

Feature id: `console-references`. Depends on the shipped `controller-component-tree` (per-instance `aui-N` ids and the WeakRef registry), `aurelia-panel-shell` and `elements-sidebar` (both surfaces share `DevtoolsShell` and `inspector-view`), `services-tab` and `state-store-tab` (State rows). No dependency on later Angular-inspired changes. `property-watch-and-break` (A4) reuses the row-action pattern and the `pageLog` helper (`src/hook/page-console.ts`) from this change, so both features log with the same `[Aurelia]` prefix. The inspector's hidden-tab shortcut guard is shared with `router-route-details` (its D8): whichever change lands first adds it.

## What Changes

- Page globals `$au0..$au4`: getters on `window` holding the view-models of the last five components selected in the Aurelia panel or the Elements sidebar, resolved through the `aui-N` registry at read time. Re-selecting moves a component to `$au0` with no duplicate. A detached component reads `undefined` and the other slots keep their positions. No bare `$au` global. A slot the page already owns is left alone.
- "Log to console": one `console.log` in the page of the live value, with a magenta `[Aurelia]` prefix and a label (`<counter>.count`, `Services › X.path`, `Store <name> › path`).
  - A row action on property rows in Bindables, Properties, Repeat context, custom attribute bindables, Computed, Services State and Store state.
  - A header button in the inspector that logs the whole view-model.
- A muted "== $au0 in the Console" line in the inspector header (both surfaces), and a `== $auN` hint on the selected or hovered tree row in the panel.
- Alt+L: logs the focused property row, otherwise the selected component. It is skipped in editable fields. Feedback is a polite live-region message only, with no toast and no switch to the Console.
- User guide: a section on console references, and an Alt+L row in the shortcut table.
- Aurelia v1: works as for v2. The view-model comes from the v1 controller (`element.au.controller.viewModel`).
- Out of scope: a settings toggle, globals for services or stores, a "Store as global" action (the Console offers it on the logged object), opening the Console automatically, log actions in the Router and Timeline tabs (their rows are copies, not live values).

## Capabilities

### New Capabilities
- `console-references`: the page console globals for recently selected components, the "Log to console" actions, and the hints and shortcut that expose them in the panel and the Elements sidebar.

### Modified Capabilities
(none: the inspector, tree and tab specs keep their requirements. The new row action, header line and tree hint are owned by `console-references`.)

## Impact

- Page hook: new sibling modules `src/hook/page-console.ts` (`createPageLog`: the console captured once at install, the `[Aurelia]` prefix and style, `%` escaping) and `src/hook/console-refs.ts` (takes `pageLog` as a dependency), wired in `install.ts` with three new hook methods. There are new types in `src/shared/types.ts`.
- UI: `sidebar-debug-host.ts` gets eval wrappers. `devtools-shell.ts` records selections. Other files touched: `inspector-view` (header line, header button, Computed row action, Alt+L fallback, and the `host.closest('[hidden]')` guard in `onShortcut` shared with `router-route-details`), `property-list` (`loggable` bindable, row action, Alt+L on the focused row), `format.ts` (row paths), `tree-view` (keyed hint map) and `components-tab`, `services-tab` and `store-tab` (they turn on `loggable` and supply the log target). CSS goes in `sidebar-app.css` with the existing tokens.
- No new dependencies and no new components to register.
- Tests: bun unit tests for the hook module and the UI pieces. Playwright tests through the real DevTools CDP path (`store-devtools.spec.ts` pattern) for the globals and console output, and through the panel bridge for the hints.
- Docs: `docs/user-guide.md`.
