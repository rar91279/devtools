## Why

`$au0`, a logged view-model or `this` in the Sources Scope pane show a component's observed properties as `(...)`: Aurelia turned them into accessors, and the user has to click each one to see its value (tool critique round 17, P9). Chrome lets a page render its own objects in the Console through `window.devtoolsFormatters` once the user turns on Settings > Preferences > Console > "Enable custom formatters". Backlog #118 asks for that. While there, `findByViewModel` (used by `inspectAurelia` with a view-model) walks every registered component, which is O(n) and also touches removed components.

Roadmap feature id: `console-formatters` (roadmap "Next: round 32", item 2, closes #118). Dependencies: after `leak-check-weakref-guard` (item 1), whose guarded lookup the view-model map goes through.

## What Changes

- While the hook is in the page it adds one entry to `window.devtoolsFormatters`, after the page's own entries, and only once.
- A view-model the hook has listed shows in the Console as `UserCard <user-card>` (class name and tag) on Aurelia 1 and Aurelia 2. Expanded, it lists the bindables first, then the other own properties with their current values (objects stay expandable), leaves out Aurelia internals, shows `(getter)` for an accessor Aurelia did not install without calling it, stops at 100 rows with "… N more", and ends with a `$controller` row.
- Every other object, and every object on a page without the hook, renders as before. The formatter never reads a property of an object that is not a listed view-model, and never throws into the Console.
- `findByViewModel` reads a view-model → id map filled when the hook lists a component, instead of walking every id.
- The user guide's Console references section and the Antora Console page say how to turn on Chrome's "Enable custom formatters" and what changes. No extension setting.

Aurelia 1: the same header and body from the Aurelia 1 controller (`behavior` bindables, `__observers__`); the Console references e2e runs on the v1 fixture three times.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `console-references`: ADDED "Console formatter for view-models", "Console formatter is safe for other objects".

## Impact

New `src/hook/console-formatter.ts`; `src/hook/install.ts` (`getInstanceId` fills the view-model map, `findByViewModel`, wiring next to `createConsoleRefs`); new `tests/hook-console-formatter.spec.ts`, `tests/hook-console-refs.spec.ts`; `e2e/tests/console-references-devtools.spec.ts` (or a new `console-formatter-devtools.spec.ts`) on both fixtures; `docs/user-guide.md` (Console references), `docs/antora/modules/ROOT/pages/console.adoc`. No permission, dependency, Settings control or pre-hook byte. No recording-path code; install time, page heap and the map's cost are measured.
