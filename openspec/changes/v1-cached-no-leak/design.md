## Context

`View.returnToCache` pushes the view into `viewFactory.cache`. `reachable()` in `leaks.ts` starts at the roots and never reads that list.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

How it was proven: a scratch test started `aurelia-framework`, `aurelia-templating`, `-binding` and `-resources` of `e2e/fixtures/aurelia1-app/node_modules` in happy-dom: `aurelia-polyfills`, then `aurelia-pal-browser` `initialize()`, a small `Loader` whose `loadModule` imports the package, `globalResources` with classes that carry `inlineView`, and `setRoot`. `createLeakCheck` ran on it with a `weakRef` that keeps the object.

| Case | HEAD | Prototype |
|---|---|---|
| layout with `view-cache="*"` and its page, returned to the cache | 4 components leaked | all kept |
| `<div repeat.for="…" view-cache="*">`, rows removed | every row leaked | all kept |
| `<inner-panel><slot><help-text></help-text></slot></inner-panel>` in a hidden cached `if` | `help-text` leaked | kept |
| the same with a named slot | kept | kept |

## Verify first

1. Repeat the table with the fixture's packages in a test that stays, as `tests/hook-v1-guard.spec.ts` does; it is skipped without the packages.
2. Which slot: Aurelia makes the default content only of a plain `<slot>` that stands directly in another component (`ShadowSlot.destinationSlots`), and never shows it. The tree must still leave it out.
3. `compose` with `swap-order` and the router's layouts return the view the same way; look at `ViewSlot.removeAll(true)`.
4. A `view-cache` with a number: a view beyond the number is not in the list and must be reported when something holds it.
5. A component whose cached view is held, with a listener on `window` left behind: reported, with the listener as the reason.
6. The cache of a factory that nothing in the app reaches any more: a cached view is found from the component's own view, so prove that a view-model in a global array, whose view is not in a cache, is still reported.
7. That no app code runs and no getter is read.

## Decisions

- A component in a view cache is "kept only while nothing it added is left", the rule for an Aurelia 2 `if` with `cache: false`. A cached layout that forgot a listener is a real fault.
- The walk starts from the tracked records whose view is in its own factory's cache, and from the factory of a bound `repeat`. No list of all factories.
- `v1WithSlots` gets the content of a slot that hands it on only for this walk; the tree stays.

## Risks

- Hiding a real leak is worse than a false one: every case of the delta has a planted leak beside it.
