# Proposal: overlay-highlight-and-reveal

Roadmap feature: **4. `overlay-highlight-and-reveal` (P1)** in `docs/team/roadmap.md`.
Depends on: `aurelia-panel-shell` (panel, tab bar, shared `<inspector-view>`, `tokens.css`, `ui-states`) and `controller-component-tree` (stable `aui-N` ids, `ComponentNode`, `tree-view` `focus(id)` event, containerless/template-controller discovery). Hard prerequisite: the push path in `src/hook/stream.ts` (`createStream(...)` with its injected `emit(kind, payload)`, `setStreaming`, `au-devtools:events` batches), which this change does not build; it is built by `controller-component-tree` (architecture.md §8: its first consumer). The `picked` event uses it; a pull loop runs only while picking when the hook has no streaming (design D4). The sidebar's `au-devtools:visibility` event also comes from `controller-component-tree` (its D0: `devtools.ts` owns panel and sidebar visibility).
UX source: `docs/team/ux/overlay-highlight-and-reveal.md`.

## Why

Vue DevTools users expect to hover a component and see it on the page, pick a component by clicking the page, and jump to its DOM or source. Today the Aurelia picker adds a CSS class and a `<style>` tag to the page, polls every 100 ms, ignores containerless components, and "Reveal in Elements" relies on the fragile `findElementByComponentInfo` lookup. There is no hover highlight and no way to open the component class in Sources. Aurelia exposes everything needed (`controller.host`, `controller.nodes`, `controller.location`, `definition.Type`), so this is high value at high feasibility.

## What Changes

- New page-side overlay: one `<au-devtools-overlay>` element with a closed shadow root that draws a fixed-position box and a name + size label for any component id. Containerless components, template controllers and synthetic views are measured with a `Range` over `controller.nodes` (fallback: the location comment). The page's own elements, classes, styles and `<head>` are never touched.
- New page-side picker that uses the same overlay: a transparent full-viewport catcher inside the shadow root, hit-testing with `elementsFromPoint` up to the nearest component. Click reports the picked `componentId`; Escape cancels.
- New hook methods (ARCH §4.1, feature 4): `highlight(req)`, `startPicker()`, `stopPicker()`, `getPickedComponentId()`, `getComponentHost(id)`, `getComponentType(id)`.
- DevTools UI: hover and keyboard focus on tree rows, breadcrumbs, search results, timeline rows and route rows with a `componentId` highlight the component through one shared helper (rAF last-wins throttle, clear on mouseleave/blur/hide), the shell's existing disabled `[hl]` toggle and settings checkbox enabled and wired to the shell's setting `au-devtools.hoverHighlight` (via `readPref`/`writePref`), the shell's existing disabled `[pick]` button enabled with an instruction strip and Cancel, and keyboard shortcuts Alt+P / Alt+E / Alt+S / Alt+H.
- Inspector header actions: "Reveal in Elements" evaluates `inspect(hook.getComponentHost(id))` and "Open in Sources" evaluates `inspect(hook.getComponentType(id))`, with inline errors on failure.
- **BREAKING (internal only)**: the old picker eval (`.aurelia-picker-highlight`, `#aurelia-picker-styles`, `__aureliaDevtoolsStopPicker`, `__AURELIA_DEVTOOLS_PICKED_COMPONENT__`, 100 ms picker poll) and the `findElementByComponentInfo`-based `revealInElements(componentInfo)` path are removed. No public API or user setting is affected.

Aurelia v1 behaviour (design D9, `component-overlay` requirement "Aurelia 1 custom elements"): hover highlight, the picker and Reveal in Elements work for v1 custom elements with a host element (`element.au.controller`; rect and host = that element, id via `v1Id(el)` = `getInstanceId(el.au.controller)`, registered in the v1 branch of `getCustomElementInfo`). v1 containerless views, custom attributes and template controllers are **not supported in this version** as separate targets (the picker selects the nearest custom element host). "Open in Sources" is **not supported in this version** for v1: the button is `aria-disabled` with the title "Open in Sources is not available for Aurelia 1".

Out of scope: a separate "scroll page to component" action, multi-rect outlines for wrapped containerless content, margin/padding boxes, iframes (top frame only), scrolling nested containers while picking.

## Capabilities

### New Capabilities
- `component-overlay`: page-side highlight overlay and component picker: isolation from page DOM/CSS, rect sources per component kind, label content and edge cases, picker hit testing, click and Escape semantics, and the hook methods that drive them.
- `component-highlight-ui`: DevTools-side hover/focus highlighting from every component row, the hover setting and `[hl]` toggle, the `[pick]` toggle and instruction strip, picker result handling, keyboard shortcuts and accessibility.
- `component-source-navigation`: "Reveal in Elements" and "Open in Sources" from the inspector header: id-based eval contracts, results, inline errors, and availability rules (stale, v1).

### Modified Capabilities
- None (no main specs exist yet; `component-inspector` from `aurelia-panel-shell` and `component-tree-ui` from `controller-component-tree` are still in flight and are extended here only through new requirements in the capabilities above).

## Impact

- Page side: + `src/hook/overlay.ts` (overlay, rects, picker); `src/hook/install.ts` gets call-site additions only (method wiring, and `v1Id(element)` in the v1 branch of `getCustomElementInfo`). Uses the `controller-component-tree` registry for id -> controller lookup.
- Contracts: `src/shared/types.ts`: `'picked'` added to the existing `HookEventKind` union from `main-world-early-hook` (not redefined), plus the feature-4 block (`HighlightRequest` if not yet present, `PickedPayload`, hook method signatures, `SourceNavResult = boolean | HookCallError`, reusing the shell's `HookCallError`/`isHookCallError`). ARCH §4 lists `'picked'` and `PickedPayload`.
- UI: `src/sidebar/sidebar-debug-host.ts` (new eval builders, `picked` routing, fallback pull loop, old picker code deleted), shared `highlight-source` custom attribute, `<inspector-view>` header buttons, the shell's existing `[pick]`/`[hl]` buttons and settings checkbox enabled, picker strip, shell listeners for `au-devtools:visibility` (event dispatched by `controller-component-tree`'s `devtools.ts`; no `devtools.ts` change here).
- Tests: new Jest specs for `overlay.ts` (v2 and fake v1), the highlight helper, eval strings and result mapping; existing picker tests and mocks in `tests/sidebar-debug-host.spec.ts`, `tests/sidebar-app.spec.ts` and `tests/helpers.ts` are replaced. New Playwright spec on the fixture. Fixture needs a containerless CE (added by `controller-component-tree`).
- No new dependencies. No new `chrome.*` call sites outside `sidebar-debug-host.ts`.
