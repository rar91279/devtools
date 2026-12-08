# Design

## Context

HEAD `f4d8913` (names binding, lines not).

- `scope-chain.ts` `describeV1(frame, start)` (:118-124): a frame with an own `$index` is `repeat item <n>` (the `shortcut:` at :119); otherwise a component frame when a controller owns the binding context, else "Context object". `createScopeChain` deps: `rowsOf`, `unparse`, `getInstanceId`, `v1ControllerOf`.
- `install.ts` `nodeScopeChain(nodeId)` (:299-318): on Aurelia 1 it returns `scopeChain.getScopeChain(v1Refs(element).controller, null)` (the `shortcut:` at :305).
- `reactivity.ts` `v1TemplateController(context, from, deps)` (:167-180) walks the comment anchors after `from` and its ancestors and returns `{ tc, views, index }` for the repeat (views = `viewModel.viewSlot.children`, matched by `bindingContext` or `overrideContext`) or the `with`; `v1Declaration(vm)` (:289-292) rebuilds `user` or `[key, value]`. The repeat's items expression is the owner's binding targeting the repeat view-model's `items` (as the data flow reads it).

## Decisions

**D1 Shared lookup.** Move `v1TemplateController` and `v1Declaration` to `v1.ts` unchanged and import them in `reactivity.ts` (behaviour-neutral; the Reactivity data-flow tests are the check).

**D2 Labels.** `createScopeChain` gets `v1ItemOf(frame, start)` from `install.ts` (backed by D1 and the start controller's host). `describeV1`: for a frame with own `$index`, `v1ItemOf` gives the repeat; the label is `repeat.for="<v1Declaration> of <unparse(items expression)>" · item <index + 1> of <views.length>`; with no anchor found the label stays `repeat item <n>`. A frame that is a `with` view's override context gets `with.bind="<unparse(value expression)>"` and kind `with`. `itemFrameOf` treats the v1 `with` frame as an item frame too.

**D3 Node start.** `nodeScopeChain` on Aurelia 1: from the selected node, find the innermost repeat or `with` view whose nodes contain the node (D1 walk from the node, checking each found view's `firstChild`..`lastChild` range); when found, `scopeChain.chainFrom(view.overrideContext, ownerController, null)`; else the owning component as today. Both `shortcut:` comments go.

## Measurement

Not a recording path (pull on selection). No measurement.

## Risks

- A repeat over a `Map` or a number (`repeat.for="i of 5"`): `v1Declaration` already handles `[key, value]`; a number range unparses as the literal. Unit cases for both.
