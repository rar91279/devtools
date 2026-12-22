## Context

HEAD `9cb18d86`, `build/hook.js` 259,145 of 260,000 (855 left).

- `timeline.ts:247` `ownerOf` indexes the bindings of `bindingControllers()` (`walkControllers` from the app roots) and marks a miss.
- Bindings of routed components under `au-viewport` are not in that walk.
- `binding-owners.ts:34` already resolves a binding the walk missed: it looks among the binding's values for one whose constructor is the root controller's (the owner field name is mangled).
- `devtools-shell.ts:54` polls detection every 2,000 ms. `app-started` events only refresh plugins (`:685`). That gives an average wait of about 1 s, plus the tree read, which matches 1,572 ms.

## Verify first

1. D1: in a unit test with a controller tree whose routed child is not reached by `walkControllers`, confirm that `ownerOf(binding)` returns undefined at HEAD. Read why the walk stops at `au-viewport`. If the walk is meant to skip it, keep the walk; else note it for a later round.
2. Detection: add timestamps (local only, not committed) or read the code path for: the `au-started` time; the `app-started` event in the panel; the `refreshDetectionState` that turns `detected`; the tree read; the first row. Confirm that the 2 s poll is the largest part. If another step dominates, record it in the commit body and fix that step.
3. Aurelia 1 index: confirm that `converter-calls.ts` rebuilds `v1Owners` on every `treeChanged` while recording.

## Decisions

**R1 Owner fallback.** On a miss, before `misses.add`, take `Object.values(binding).find(v => v?.constructor === rootCtor)`, where `rootCtor` is the first v2 root controller's constructor. Climb `.parent` to the custom element. Store the result in `owners`, so a hit costs nothing. Reuse one helper with `binding-owners.ts` if that saves bytes. At most +150 bytes.

**R2 Detection on start.** `DevtoolsShell.handleEvents` calls `refreshDetectionState()` when an `app-started` event arrives while the state is not `detected`. If the panel streams no events before detection, the panel listens for the devtools page's detection message instead (it has `updateDetectionState`). 0 hook bytes. The bar stays at 1,000 ms.

**R3 Aurelia 1 index on demand.** `treeChanged` only marks the index stale; `v1Owner` rebuilds it on the first miss while stale. Bytes about ±0.

## Bytes

At most +150. If the build passes 259,900, first delete dead hook code (`HOOK_SIZES=1`). If it still does not fit: ASK USER, default defer.

## Not done

- Changing `walkControllers` itself: other tabs rely on it, and D1 needs only the fallback.

## As built

- R1: the fallback runs before the index rebuild, so a routed binding never triggers a full walk; `elementOf` and `controllerIn` moved to `tree.ts` and are shared with `binding-owners.ts` and `reactivity.ts`. R1 and R3 together: hook.js +28 bytes (259,263 to 259,291).
- R2: `onHookEvents` also refreshes on `tree-changed` while not detected, because Aurelia 1 sends no `app-started`.
- Verify 1: the walk follows `controller.children`; a routed component is activated with the viewport as parent but is not in its children, so the walk stays as it is (inferred from the walk code and the failing e2e, not traced in Aurelia).
- Verify 2: read from code, not timed; the 2 s poll was the only path to `detected` after a late start.
