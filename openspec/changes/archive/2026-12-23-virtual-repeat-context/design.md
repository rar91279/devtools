## Context

HEAD `68446a5e`. Name checks on `'repeat'`: `scope-chain.ts:112`; `reactivity.ts:246, 283-299, 317, 332, 368, 437`; Aurelia 1 lookups `v1.ts:214, 244`. No new types.

## Verified by the planner (npm packages read, not run)

`@aurelia/ui-virtualization` 2.0.0-rc.2, `src/virtual-repeat.ts`, `src/iterate-binding.ts`:

| Field | `repeat` | `virtual-repeat` |
|---|---|---|
| resource name | `repeat` | `virtual-repeat`, template controller |
| `vm.views` | all items | own field `views`, only the rendered rows |
| `vm.forOf` | yes | no; only `vm.local` and `vm.items`. The `ForOfStatement` is the `ast` of the `IterateBinding` in the parent's `bindings` whose `target` is the view-model |
| binding `targetProperty`, `mode` | yes | neither |
| `$index`, `$length` | override context | override context, own data fields |
| `$first` to `$odd` | prototype getters | own enumerable getters |
| recycled row | new or moved view | the same view and scope get another item and `$index` |

So the item number must come from `$index` and `$length`; the position in `views` is wrong after scrolling.

`aurelia-ui-virtualization` 1.0.0-rc3 (Aurelia 1): attribute `virtual-repeat`, the usual `viewSlot.children`, `local` and `items`. A frame with an own `$index` already reads as a repeat there, but `v1TemplateController` looks only at `au.repeat`, so the label falls back to "repeat item n" and Reactivity stops.

`$previous` (`@aurelia/runtime-html` 2.0.0-rc.2 `repeat.ts`): a prototype getter over `__items__`, always present; `undefined` when not turned on, `null` or the previous item otherwise. rc.2's virtual-repeat does not have it.

## Verify first

1. Unit stubs with the shapes of the table: a v2 controller with three rendered views at `$index` 40 to 42 of 1000, an `IterateBinding` without `targetProperty`, a real `Scope`; a v1 stub with `au['virtual-repeat']`.
2. Read what `$previous` returns for the first item when it is on, from the source, before writing the test.

## Decisions

**D1** One `isRepeat(name)` helper for both names, shared by the three files.

**D2** v2 frame label `virtual-repeat.for="item of items" · item 41 of 1000`: expression from `vm.forOf`, else from the parent's binding to the view-model whose `ast` has an `iterable`; numbers from `$index` and `$length` for virtual-repeat. A plain repeat keeps the view position.

**D3** `parentBinding(controller, 'items')` accepts that binding without `targetProperty`; the mode falls back to `toView` as it does today.

**D4** `$previous` joins `REPEAT_GETTERS` and `CONTEXTUAL`. Its row is left out unless `overrideContext.__items__` is set, so no "undefined" row appears on every repeat. **Changed while building**, see Results.

**D5** Downstream grouping counts rendered rows ("in each of 12 items"). For virtual-repeat that is the number on the page, not in the list; keep the text and name it in the guide's limits.

**D6** The Template section's list of template controllers is not part of this change.

## Results

- `$previous` is **not** opt-in in 2.0.0-rc.2: `contextual` defaults to true and `setContextualProperties` sets `__items__` on every repeat; only `contextual: false` turns it off. For the first item the getter returns `undefined`, not `null` as the type comment says. So the row is left out when the value is `undefined`, which covers the first item, `contextual: false` and older versions, and reads no `__items__`. Every other item of a repeat gets one more row in Repeat context and Scope chain.
- The production build of ui-virtualization keeps `views`, `local`, `items`, `ast` and `target`; the binding's scope is `s`, which `scopeOf` reads.
- Aurelia 1 sets no `$length`, so the count is the length of the attribute's `items`. The Elements selection of a plain node (`v1ViewHolding`) finds virtual-repeat rows too.
- Bytes: hook.js 255,321 to 255,634 (+313).

## Risks

Unit stubs only; no fixture runs the real plugin, because that needs a new dependency (the user's decision).
