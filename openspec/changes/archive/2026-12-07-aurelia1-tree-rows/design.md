# Design

## Context

`walkV1` (`src/hook/tree.ts`) walks a v1 controller's own view and the views in its element container's `viewSlot` (`v1Views`, `tree.ts:153`); a controller whose behavior `liftsContent` is walked but not yielded, so its views' components attach to the enclosing row. `buildV1Tree` sets `inShadowRoot: false` on every node. On Aurelia 2 a template controller is a row of kind `template-controller` (`kindOf`), the Hide setting "Hide template controllers (if, repeat, with…)" and "Components only" hide it (`components-tab.ts` `hideFlagOf`), and `inShadowRoot` is true when the host or location's root node is a `ShadowRoot`; the tree badge "shadow DOM" has the title "Rendered inside a shadow root" (`components-tab.ts:40`). `controllerRect` (`src/hook/overlay.ts:87`) handles v1 hosts and containerless views but returns `null` for a v1 template controller (its container element is a comment anchor and it has no own view).

Aurelia 1 facts (checked 2026-12-07 in `e2e/fixtures/aurelia1-app/node_modules`): template controllers are `if`, `else`, `with`, `repeat`, `replaceable` (`aurelia-templating-resources.js`, `templateController` at `:345`, `:380`, `:418`, `:1239`, `:1403`); `compose` is a custom element (`:120-121`) and `router-view` too, both already rows hidden by "Hide framework elements"; `HtmlBehaviorResource.liftsContent` (`aurelia-templating.js:2919`); `View.firstChild`/`lastChild` (`:1068-1069`); `ViewSlot.children` (`:1287`); `behavior.usesShadowDOM` (`:2967`) is already shown by the inspector's Template section (`definition.ts:29`).

## Decisions

**D1 Rows.** `walkV1` yields every controller, also when `liftsContent`; the children of a lifting controller's views get it as parent. `buildV1Tree` gives a lifting controller `kind: 'template-controller'` and the name `componentName(controller)` (its `attributeName`). Other kinds are unchanged. Ids stay `getId(controller)`.

**D2 Shadow root.** `buildV1Tree` sets `inShadowRoot` from `controller.container?.element?.getRootNode?.() instanceof ShadowRoot` (host element or containerless anchor).

**D3 Outline.** `controllerRect` for a v1 controller whose behavior `liftsContent`: a `Range` from the first view's `firstChild` to the last view's `lastChild` of `v1Views(controller)`; no view gives `null` (no outline), as for an empty v2 template controller.

**D4 Hide settings.** Unchanged code: the v2 Hide settings and defaults apply (rows shown; hidden by "Hide template controllers (if, repeat, with…)" or "Components only"; a hidden row's children move up).

**D5 Fixture.** `components/shadow-card.js|html` with `@useShadowDOM()` and `<shadow-child>` in its view; `components/shadow-child.js|html` with one text line. Both in the Tree Shapes card after `static-badge`, with a hint sentence: "<code>shadow-card</code> renders into a shadow root, so <code>shadow-child</code> carries the <code>shadow DOM</code> badge." The intro hint drops "without shadow DOM".

## Copy

No new extension text. Fixture only: the D5 hint sentence and the intro change.

## Risks

Views of every v1 template controller are now rows, so a long `repeat` adds one row level; this is what Aurelia 2 shows. Tests that count v1 rows or read the v1 tree shape (the two named e2e assertions, unit fakes, Memory and leak-check counts if they read rows) are updated in the same change.
