# Design

## Context

HEAD `6eca505` (names binding, lines not).

- The Aurelia 2 tree places a component under the controller that rendered it (`tree.ts` `walk`). Content projected into `<au-slot>` is activated by the `au-slot` with the outer scope (`AuSlot.binding` builds `_outerScope` from the slot host's `scope.parent`; runtime-html rc.2), so a projected `<user-card>` sits under `au-slot` under the slot host while its bindings read the outer component.
- Every v2 view-model carries `$controller`.
- `au-compose` and `au-viewport` content: "Hide framework" hides those rows (`components-tab.ts` `FRAMEWORK_ELEMENTS`), so the tree parent is already the declaring component.
- Aurelia 1 compiles projected content in the outer view, so `walkV1` already places it under the declaring component.
- Neither fixture projects a custom element.

## Decisions

**D1 Verify first.** Task 1.1 checks on the starting commit, in the v2 fixture with `?slots`, that the projected element's controller `parent` scope chain reaches the outer view-model through `scope.parent`, also for a nested projection (an `au-slot` inside projected content) and for `au-compose` with a `template` string (no view-model of its own: no line). The result goes into this file before the hook code is written.

**D2 Walk.** In `extractControllerInfo` for a v2 custom element: start at `controller.parent?.scope` (the scope it was rendered in), walk `scope.parent` (including the start) to the first scope whose `bindingContext.$controller` is a custom-element controller whose name is not a framework element. That controller is the declaring component. Compare with the nearest custom-element ancestor in `controller.parent` with framework elements skipped; if they differ, add `declaredIn: { componentId, name }` (`componentId` through `getInstanceId`). Computed on selection only, never in the tree walk. Bounded by the scope depth.

**D3 One list of framework names.** `FRAMEWORK_ELEMENTS` moves to `src/shared` and both the Components tab and the hook import it (the hook build inlines it); no second list.

**D4 Header line.** `inspector-view.html` `component-identity` gets a `context-note`-style line "Declared in <link>" when `declaredIn` is set; the link uses the container hierarchy's owner path (`selectOwner` in the panel, open-in-panel in the Elements pane).

**D5 Fixture.** The v2 fixture's `?slots` flag renders a new `frame-box` element (`<div class="frame-box"><au-slot></au-slot></div>`) around a projected `<user-card name.bind="slotUser.name">` inside `repeat.for="slotUser of users.slice(0, 1)"`, so both the line and the walk through a repeat scope are covered. The v1 fixture is unchanged.

## Measurement

Not a recording path: one scope walk per selection.

## Risks

- A nested projection may need the walk to skip the inner `au-slot` view's scope; D1 checks it on the fixture first.

## Results

**D1 (task 1.1), checked on c8087da with the real Aurelia 2 runtime (rc.2) in a bun test.** For each element the scope walk from `controller.parent.scope` along `scope.parent`, and the controller parents:

| Element | Scope walk (`bindingContext.$controller`) | Controller parents |
|---|---|---|
| `user-card` in a repeat projected into `frame-box` | repeat context > app > app | synthetic > repeat > synthetic > au-slot > frame-box > app |
| `frame-box` projected into another `frame-box` | app > app | synthetic > au-slot > frame-box > app |
| `user-card` projected into that inner `frame-box` (nested projection) | app > app > app | synthetic > au-slot > frame-box > synthetic > au-slot > frame-box > app |
| `user-card` in `au-compose` with a `template` string | template context > app | synthetic > au-compose > app |
| plain `user-card` child of app | app | app |

The walk reaches `app` in every case, so no inner `au-slot` scope needs skipping (the risk below did not happen). Composed content resolves to the same component as its tree parent once `au-compose` is skipped, so it shows no line without a special case.

**Built.** `declaringComponent` in `src/hook/component-info.ts` runs inside `extractControllerInfo` for Aurelia 2 custom elements only (one scope walk and one parent walk, no tree-walk cost; the legacy flat `getComponentTree` and `getAllInfo` already read full info per element). `FRAMEWORK_ELEMENTS` lives in `src/shared/framework-elements.ts`. The header link uses the container owner style (`link-btn container-owner`) rather than the boxed text button. Headless DevTools has no `ExtensionPanel.show`, so the Elements pane e2e shows the panel itself and checks that the pending open selected `app`.

Tests: `tests/hook-declared-in.spec.ts` (5, on the real Aurelia 2 runtime through `createFixture`; the two projection tests failed before D2), 3 rendered tests in `tests/inspector-view.spec.ts` (two failed before D4), `e2e/tests/declared-in-devtools.spec.ts` 3 of 3. Docs screenshot `declared-in.png`.
