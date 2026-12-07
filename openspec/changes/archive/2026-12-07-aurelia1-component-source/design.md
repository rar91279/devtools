# Design

## Context

`getComponentType(id)` (`src/hook/overlay.ts:382`) returns `null` for a v1 controller (`v1Hosts.has(c)`); `definitionInfo` (`src/hook/definition.ts`) returns `hasType: false` for any controller with a `behavior`; `showOpenActions` (`inspector-view.ts`) is `aureliaVersion !== 1 && definition.hasType !== false`. Aurelia 1 fact (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules`): `HtmlBehaviorResource.prototype.initialize` sets `this.target = target`, the view-model class (`aurelia-templating.js:2966`), for custom elements and custom attributes. Contracts: architecture §4; no `types.ts` change.

## Decisions

**D1 One lookup.** `v1ComponentType(controller)` in `src/hook/v1.ts`: `controller.behavior.target` when it is a function; else `controller.viewModel.constructor` when it is a function other than `Object`; else `null`. It is the only v1 class lookup (the Router uses it in `aurelia1-router-hooks`).

**D2 Hook.** `getComponentType` returns `v1ComponentType(c)` for a v1 controller; `definitionInfo` sets `hasType: v1ComponentType(controller) !== null` on the v1 branch.

**D3 Inspector.** `showOpenActions` is `definition?.hasType !== false`; the version check goes. Header buttons, menu items, titles and shortcuts are the v2 ones, on the Aurelia panel and the Elements sidebar.

## Copy

No new text. Used on Aurelia 1 for the first time: "Sources" (title "Open the component class in Sources (Alt+O)"), "Editor" (title "Open the component class in your editor (Alt+Shift+O)"), menu items "Open in Sources", "Open in editor".

## Risks

A minified v1 build gives a short class name; Sources still opens the function. A view-model without its own class (`Object`) keeps the actions hidden.
