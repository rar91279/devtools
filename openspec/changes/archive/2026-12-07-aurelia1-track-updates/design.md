# Design

## Context

On Aurelia 2, `createUpdateHighlighter` (`src/hook/updates.ts`) finds binding prototypes by walking `Object.getPrototypeOf` from bindings in walked controllers until a prototype owns `updateTarget`, patches each once, counts an update when the owner controller is activated, and draws flashes, counts and recent updates. `enable` and `recent` return `unsupported` on Aurelia 1. Aurelia 1 facts (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules`): `controller.view.bindings` (`aurelia-templating.js:1071`), `view.controllers` (`:1070`), template controller views through `viewModel.view` (`If`, `With`) and `viewModel.viewSlot.children` (`Repeat`), `Binding.prototype.updateTarget` (`aurelia-binding.js:4951`) called from `Binding.prototype.call` (`:4959`), interpolation bindings in aurelia-templating-binding with their own `updateTarget`. Contracts: architecture §4 (`UpdateHighlightStatus`, `RecentUpdate`); no `types.ts` change.

## Decisions

**D1 Prototypes by shape.** The v1 path walks `controller.view.bindings` of every v1 controller (and the bindings of template-controller views below it) and patches each prototype that owns `updateTarget` once, with the same `wrapOnce` and `try` as v2. `call` is not patched: it reaches `updateTarget`, so one write counts once. No class names are matched.

**D2 Owner.** `v1BindingOwners` (in `src/hook/v1.ts` or a sibling `v1-bindings.ts`, R16-5 sibling rule) maps each binding to the nearest custom-element controller whose view, or a template-controller view below it, holds the binding; it is rebuilt on tree change. A binding not in the map triggers one re-index on the next tree change; an update with no owner is not counted.

**D3 Counting rule.** One update per `updateTarget` call while the owner's `isAttached` is true; writes during `bind` and before `attached` do not count. Off: one flag check, then the original.

**D4 Same UI.** Flash, badges, Clear counts, Alt+U, Settings row, Updates section and `getRecentUpdates` behave as on Aurelia 2. Recent updates describe a v1 binding with `target` from `targetProperty` (`textContent` on a text node gives "text") and `expression` from `sourceExpression` unparsed (`toString()`), cut at 120 characters.

**D5 Removed text.** "Track updates needs Aurelia 2" is removed from `devtools-shell.ts`; the user guide's Aurelia 1 bullet and the "Aurelia 1 limitations" row change.

## Copy

No new text. Removed: "Track updates needs Aurelia 2".

## Risks

Aurelia 1 apps with many bindings pay one flag check per `updateTarget` while off (as v2). A v1 binding created by a plugin outside any view gets no owner and is not counted; the guide says counts cover bindings in component templates.
