# Design

## Context

- `upstream` (`src/hook/reactivity.ts:171-198`) adds `parentBinding(controller, key)` (158-168) and continues only while the AST is an `AccessScope` of a bindable of the owner (193). The owner is the first custom element up `.parent` from the binding host (167). On Aurelia 1 `parentBinding` takes `binding.source.bindingContext` (161), which inside a repeat is the item's own `{}`.
- Aurelia 2 Repeat (runtime-html `repeat.ts`): public `views` (76), `forOf`, `local` (77-78), `items` (82), `key` (83), `contextual` (84). It finds its `items` binding in `this._parent.bindings` with `target === this && targetProperty === 'items'` (152-159) and unwraps value converters and binding behaviors from the iterable (163-167). Item kinds: array elements, Set keys, Map `[key, value]` entries, a number n as 0..n-1 (~899-950). `$index` is kept only with `contextual` on (491, 528, 657). `_forOfBinding`, `_normalizedItems`, `_scopeMap` are mangled in production.
- With (`with.ts`): `value` (20), `view` (25); scope `Scope.fromParent($controller.scope, value)` (56); `valueChanged` rebinds to a new scope and leaves `view.scope` stale (27-41).
- Aurelia 1: template-controller anchors carry `au.controller` and `au[attrName]` (aurelia-templating.js:3132, 3138, 3193); Repeat `local`, `key`, `value` (templating-resources repeat.ts:55-67, defaults 111-121), `scope` stored on bind (138-139), `viewSlot.children` (315); `with` value is the bindingContext (with.ts:50-55).
- ObjectBindingPattern / destructuring ASTs: expression-parser ast.ts:370-378, 389-398, 418-445; read local names from the AST, never `_localNames`.

## Decisions

**D1 Root.** `rootOf(ast)`: the root `AccessScope` name (ancestor 0) and path text of an `AccessScope` / `AccessMember` / `AccessKeyed`-with-literal chain; anything else ends the chain, as today.

**D2 Resolve.** Before the bindable check at line 193, resolve the root with `whereIs(scopeOf(link.binding), root)` (round 21 `scope-chain`). The context is classified by walking from the binding host controller up `.parent` to the first synthetic view S whose parent template controller `tc` matches:
- `tc.definition.name === 'repeat'`: the context is `S.scope.bindingContext` (local hop) or `S.scope.overrideContext` (contextual hop).
- `tc.definition.name === 'with'` and the context is `tc.viewModel.value` (by identity, not by `S.scope`).
- The owner's view-model: today's behaviour.
- Anything else (au-slot projection, promise locals, `<let>`, `$parent`, `$this`): the chain ends.

**D3 Hop.** For repeat and `with`, add a hop with `componentId`/`componentName` of the owner of `tc` (first custom element up `.parent`), `property` from `rootOf` of the iterable (unwrapped as Repeat does) or the `with` value, `binding` the text as written (`repeat.for="<unparse(forOf)>"`, `with.bind="<unparse>"`), `mode` of that binding, and `note`. Then set `current = tc`, `property = 'items' | 'value'` and continue the loop with `parentBinding(tc, …)`; every hop counts toward `MAX_HOPS` 8 and "and n more". A literal iterable (`of 5`, `of [1, 2]`) gives a hop with `componentId: null`, `componentName: 'repeat'`, `property: ''`, expression `5`, and ends.

**D4 Notes.** `i = tc.viewModel.views.findIndex(v => v.scope === S.scope)`, `n = views.length`; never `$index`.
- Local: `item <i+1> of <n>`; destructuring or object pattern: `<name> of item <i+1> of <n>` for the name read.
- Map: `item <i+1> of <n>, key <JSON key>` with the key `[...items.keys()][i]`; reading the key local: `key of item <i+1> of <n>`.
- Keyed repeat (`key` set): `item <i+1> of <n>, key <JSON item[key]>`.
- Contextual name (`$index` and the others): `<name> of item <i+1> of <n>`, and the chain ends.
- `with`: `read through with: <path text>`.
Contextual hops carry the repeat binding's mode (toView); `mode` stays non-null (R21-2).

**D5 Aurelia 1.** From the child's host element, go up `parentNode` and scan earlier siblings for a comment anchor whose `au.repeat` or `au.with` holds the controller (`hostOf` returns null for a template controller, so the anchor is the start node for `v1ControllerOf`). Match the item with `repeat.viewSlot.children` (`view.bindingContext === ctx`); the owner is `repeat.scope.bindingContext`, looping while that is itself an outer item context. Repeat names from `local`, `key`, `value`; `with` by `bindingContext === withVM.value`. No anchor found: the chain ends with the hop as today, but the owner is never "?": it is left out.

**D6 UI.** `hopView` renders `note` after the mode badge as muted text; a hop with `componentId` is the existing button (selects the component and focuses the property row); null is plain text. No new control.

## Copy

- `app · user.name` `name.bind="user.name"` `toView`, then `app · users` `repeat.for="user of users"` `toView` `item 2 of 4`.
- Map: `item 2 of 4, key "admin"`; key local: `key of item 2 of 4`; Set: `item 2 of 4`; number: `item 3 of 5`; keyed: `item 2 of 4, key 7`; destructuring: `name of item 2 of 4`; contextual: `$index of item 3 of 50`; literal: plain `repeat · 5`.
- `with`: `app · selected` `with.bind="selected"` `toView` `read through with: selected.name`.
- User guide: the Comes from limit sentence is replaced by one paragraph with the users example; the Goes to limit ("not those inside its repeat and if views") stays until round 22.

## Fixture

v2 only, no new user-card (e2e counts cards and tree rows): `role-chip` (bindable `label`, `count`) used as `<role-chip repeat.for="[role, n] of team.roleCounts" label.bind="role" count.bind="n">` inside `repeat.for="team of teams"` (2 teams, Maps of 2-3 roles), plus `<div with.bind="selectedTeam"><role-chip label.bind="name"></role-chip></div>`. Placed below the existing sections; docs screenshots are retaken only if a shot shows it.

## Risks

- "item 2 of 4" is computed per `getDataFlow`; a reorder that does not change the child's property may leave it stale until the next refresh.
- Shadowing (`repeat.for="users of groups"` while app has `users`) is right only because every check uses `whereIs`.
- v1 anchors: containerless or `<template>`-wrapped repeats put the anchor elsewhere; the chain ends, never with a wrong owner.
- Budget: Comes from adds O(depth) work only; the 50 ms test stays.

## As built

- Fixture: the role-chip card is behind `?scopes` (like `?stress` and `?many`), so default tree counts, card counts and docs screenshots stay the same; no screenshot was retaken. The v2 fixture has two users, so the e2e checks "item 2 of 2".
- Aurelia 1: a template controller's comment anchor comes after the views it renders (ViewSlot inserts before its anchor), so the anchor search scans the following siblings of the host and its ancestors, not the earlier ones.
- An owner the hook cannot find is left out of the hop text (`user.name` instead of `? · user.name`).
- Contextual names (`$index` and the others) end at the nearest repeat even with `contextual: false`, where Aurelia's lookup finds nothing.
- The UI test is in `tests/inspector-reactivity.spec.ts`; the Aurelia 1 check is hook level in `e2e/tests/aurelia1-hook.spec.ts` (the rendering is shared with Aurelia 2 and covered there).
- The drift check (task 6.2) also needed `src/hook/template-snapshot.ts` to stop reading `_normalizedItems`; it now normalises the public `items`.
