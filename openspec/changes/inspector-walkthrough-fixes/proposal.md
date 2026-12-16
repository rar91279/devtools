## Why

Manual walkthrough of 2026-12-16 in branded Chrome (`docs/team/backlog.md` "Manual walkthrough 2026-12-16"); user decision, verbatim: "plan findings A-I in next round". Roadmap "Next: round 55", order 1. This change covers the inspector findings A, B, C and D, seen by the user on the v2 fixture (Vite dev, 5173) and the v1 fixture (4181).

- **A.** After a successful edit only the edited row updates. Setting the `@observable step` of `profile-card` to 5 runs `stepChanged()` (`$au0.stepChanges` goes up in the Console), but the `stepChanges` row keeps its old value until the component is selected again. Reading the code: `stepChanges` has no binding, so no `property-changed` push comes for it; the shell already has `refreshSelectedValues()` (one `getPropertySnapshot` read that patches changed rows in place), used today only when the surface is shown again.
- **B.** A function value reads `{}`, for example v1 `profile-card` `getApi` (the function `Lazy.of(ApiClient)` returns). Reading the code: `setValueOnDebugInfo` (`src/hook/debug-values.ts`) keeps the function itself as `value` (type `function`), and the eval result has no way to carry a function. The hook's `formatPreview` already writes `function <name>` / `function` for functions elsewhere.
- **C.** Internals › Definition shows "Dependencies: 0" while Dependency injection lists 2 injected services. The Definition row counts the template resources (`definition.dependencies`), not DI. The name collides.
- **D.** In the Elements pane, an in-pane component link (owner, declared-in, child, Data flow hop, slot frame) shows the component in the pane, but `$0` stays on the old element, so the pane and Elements disagree and the next Elements click overrides the pane.

## What Changes

- **A.** After a successful property write from the inspector (panel and Elements pane; Aurelia 1 and 2), the shell reads the selected component's values once (`refreshSelectedValues`), so side effects such as `stepChanges` show without selecting again. No extra read on a failed write or a write to another component.
- **B.** A function value is listed with type `function` and the text the formatter uses for functions (`function <name>`, or `function` without a name), never `{}`. Measured first.
- **C.** The Definition row "Dependencies" is renamed "Registered resources" (same count, same names in its title); the guide and Antora say so. Dependency injection keeps its name.
- **D.** In the Elements pane, with Follow Elements selection on, those links select the target component's host element in Elements through `inspect(host)` (as Reveal in Elements does in the panel), and the pane follows `$0`. A component without a host element (containerless) and every link while Follow Elements selection is off keep the in-pane behaviour. The Sources pane keeps showing the component in the pane.

## Capabilities

### Modified Capabilities
- `component-live-state`: one values read after a successful write.
- `component-inspector`: function values read as functions; the Definition row is renamed; pane links select in Elements.

## Impact

- `src/sidebar/devtools-shell.ts` and `src/sidebar/sidebar-debug-host.ts` (A: a consumer callback after a successful `setPropertyById` / `setPropertyPath`), `src/hook/debug-values.ts` (B), `src/sidebar/components/inspector-view.ts` (C row label), `src/sidebar/sidebar-app.ts` (D `selectInPane`; possibly an element-only variant of `inspectVia` in `sidebar-debug-host.ts`, decided by task 1.3).
- Unit tests (`tests/property-list.spec.ts` or the shell tests, the debug-values tests, `tests/inspector-view.spec.ts`, the sidebar app tests); e2e `inspector-devtools.spec.ts`, `pane-links-devtools.spec.ts`, `require-as-devtools.spec.ts`; guide and Antora text for C and D.
- No `types.ts` change, no new dependency, permission or manifest change; the pre-hook is not touched. `e2e/fixtures/aurelia-app/package.json` is not touched.
