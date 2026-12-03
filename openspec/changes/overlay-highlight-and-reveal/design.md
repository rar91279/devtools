# Design: overlay-highlight-and-reveal

## Context

See proposal.md (Why) and `docs/team/ux/overlay-highlight-and-reveal.md` for the full UX. Current state:
- `SidebarDebugHost.startElementPicker()` evaluates a ~100-line string that injects `#aurelia-picker-styles` into the page, toggles `.aurelia-picker-highlight` on page elements, stores `__AURELIA_DEVTOOLS_PICKED_COMPONENT__` and is polled every 100 ms (`checkForPickedComponent`). The UI gets an `AureliaInfo` keyed by DOM path, not an `aui-N` id.
- `SidebarDebugHost.revealInElements(componentInfo)` calls `hook.findElementByComponentInfo` (install.ts:458), which re-derives the element from DOM path / name.
- `install.ts` already has the WeakRef id registry (`getInstanceId`, `getControllerByInstanceId`), which `controller-component-tree` extends to containerless controllers and template controllers.
- Streaming: `src/hook/stream.ts` (`createStream(...)`, whose `emit(kind, payload)` `install.ts` injects into feature modules, `setStreaming`, `HookBatchMessage`, the `contentscript.ts` forwarder and `au-devtools:events` handling in `onRuntimeMessage`) is a **hard prerequisite** of this change and is not built here. It is built by `controller-component-tree` (architecture.md §8: its first consumer); `controller-component-tree` D0 also makes `devtools.ts` the single caller of `setStreaming` (panel OR sidebar visible) and the single dispatcher of `au-devtools:visibility` for the panel and the sidebar.
- Constraints: ARCH §1 (pull via hook methods, mangling-safe access, `chrome.*` only in `sidebar-debug-host.ts` / `devtools.ts`), ARCH §4.1 eval rules, ARCH §5 (`picked` push replaces the picker poll), DC tokens only on the UI side.

## Goals / Non-Goals

**Goals:**
- One page-side module, `src/hook/overlay.ts`, that owns overlay, rect measurement and picker, unit-testable in happy-dom with fake controllers.
- One UI helper (`highlight-source` custom attribute) that every row type uses.
- Id-only contracts for highlight, pick, reveal and open.

**Non-Goals:**
- Margin/padding boxes, multi-rect outlines (`getClientRects`), iframes, nested scroll containers while picking, "scroll to component" (see proposal Out of scope).
- Theming the page overlay from extension tokens (impossible across worlds; fixed palette instead).
- Building `stream.ts` / `setStreaming` (prerequisite, see Context).

## Decisions

### D1. The overlay host element is the box
`<au-devtools-overlay>` is positioned and sized to the target rect; the label lives in its closed shadow root. Alternative: a full-viewport host with an inner box. Rejected because Playwright cannot read inside a closed root; with the host as box, `locator('au-devtools-overlay').boundingBox()` asserts size directly, and `className` checks on the page element prove isolation. A closed root (not open) keeps page CSS and page scripts from styling or querying the internals. `all:initial` inline first defends against page rules like `* { box-sizing }` or `html > *`.

### D2. Rects (v2): host rect, else Range over `controller.nodes`
- CE with host (`controller.host`, not a comment): `host.getBoundingClientRect()`.
- Containerless CE / template controller / synthetic view: `range.setStartBefore(nodes.firstChild); range.setEndAfter(nodes.lastChild)`; if `nodes.firstChild` is null, use `controller.location` (`selectNode`). One union rect (`range.getBoundingClientRect()`), not `getClientRects()` (non-goal).
- Custom attribute: its `controller.host`.
All are public controller members (capabilities §1), so the production-mangled fixture works. Alternative: walking siblings between location comments by hand. Rejected: `nodes` already gives the bounds. Aurelia 1 is in D9.

### D3. Picker lives inside the shadow root
A full-viewport catcher (`pointer-events:auto`) in the same shadow root receives all pointer events, so the app never sees mousemove/click and no page listeners are added. Hit test uses `document.elementsFromPoint(x, y)`, skips the overlay host, then walks: `node.$au` refs (CE first, then CA/TC) -> `parentNode` / `ShadowRoot.host` -> up to an app root. On a v1 page the same walk checks `el.au.controller` instead (D9). Escape uses a `window` capture `keydown` listener added only while picking. Wheel is forwarded with `window.scrollBy` (shortcut: nested scroll containers do not scroll while picking; upgrade by hit-testing the nearest scrollable ancestor). Alternative: capture listeners on `document` like today. Rejected: they race app handlers and need `preventDefault` on app events.

### D4. Picked result: push, with a pull loop only when streaming is unavailable
On click the hook stores the id, stops the picker and calls `emit('picked', { componentId })`, where `emit` is the push `emit` of the `createStream(...)` instance that `install.ts` builds and injects into feature modules (controller-component-tree D0). `overlay.ts` takes `emit` as a dependency and does not import `stream.ts`; `componentId` is `getInstanceId(controller)` (controller-component-tree D1). This is not the pre-hook `emit(kind, payload)`, which only fills the pre-hook buffer. The event reaches the UI in an `au-devtools:events` `HookBatchMessage` when streaming is on. `SidebarDebugHost.onRuntimeMessage` (already tab/frame filtered) routes events with `kind === 'picked'` to `consumer.onComponentPicked(payload.componentId)`. Escape on the page stops the picker without a pick and calls `emit('picker-cancelled', {})`, so the `emit` that `overlay.ts` takes accepts both kinds. While the UI picker is active, `SidebarDebugHost` routes that event to the optional `consumer.onPickerCancelled()`, and the UI un-presses its pick button.

Fallback: the surface that runs the picker never sees the `setStreaming` result (only `devtools.ts` calls it, through its own `SidebarDebugHost`, per `controller-component-tree` D0). So it checks the hook itself: the `startPicker` eval returns `{ started: boolean, streaming: boolean }`, with `streaming = typeof h.setStreaming === 'function'`. While that surface is shown, `devtools.ts` has streaming on (it ORs panel and sidebar visibility), so a hook with `setStreaming` pushes `picked`. Only when `streaming` is `false`, and only while the UI picker is active, `SidebarDebugHost` runs a pull loop: `getPickedComponentId()` every 250 ms. A non-null id calls `consumer.onComponentPicked(id)` and ends the loop. `stopPicker()`, surface hide and navigation also end it. This is the one documented exception to ARCH §5 ("the picker poll is replaced by a `picked` event"): it never runs while streaming works and never runs outside picking. Alternative: a single pull on the next `onShown` / picker stop. Rejected: the page-side picker stops itself on click, so neither trigger fires while the panel stays shown, and the UI would stay pressed with nothing selected.

### D5. Eval strings (exact)
Built in `SidebarDebugHost` with `JSON.stringify(id)`:
```js
(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.getComponentHost && h.getComponentHost(ID); if (!n) return false; inspect(n); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()
(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const t = h && h.getComponentType && h.getComponentType(ID); if (!t) return false; inspect(t); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()
```
`highlight`, `startPicker`, `stopPicker`, `getPickedComponentId` go through the existing `evalHook`-style helper with the same `try` / `HookCallError` wrapping (`startPicker`'s eval returns `{ started, streaming }`, D4). `inspect` is the DevTools Console Command Line API, available to `inspectedWindow.eval`.

Panel -> Elements "follow selection" (ARCH §5.1) calls the same `revealInElements(id)`: when `au-devtools.followChromeSelection` is on and the panel selection changes from a panel action, `panel-app` calls it without `highlight(null)` and without an error notice. A selection that came from Elements (`onSelectionChanged`) is not revealed again, so the two directions do not loop.

### D6. One shared `highlight-source` custom attribute
`highlight-source.bind="componentId"` in `src/sidebar/components/`. It owns mouseenter/mouseleave/focus/blur listeners, the pointer-over-focus precedence, the setting check, and calls a single injected `HighlightService` that coalesces requests per `requestAnimationFrame` (last wins) and calls `debugHost.highlight`. Tree rows use `tree-view`'s `focus(id)` event into the same service. Alternative: listeners in each view. Rejected (5 copies, DC §6.1).

Note for dependent changes: `app-timeline-tab` (timeline rows) and `router-tab` (route rows) say they call "the shell's highlight" directly. They MUST instead put `highlight-source.bind` on their rows (requirement "One shared highlight helper"), so the listeners, throttle and setting check stay in one place. Those changes need that wording fixed before they are applied.

### D7. Settings, shortcuts and surface hide
Hover highlight uses the shell's existing key `au-devtools.hoverHighlight` (`aurelia-panel-shell` devtools-settings spec and design D9, UX shell §10) through `readPref`/`writePref` and the exported constant `PREF_HOVER_HIGHLIGHT` from `src/sidebar/preferences.ts` (the shell owns the key; the UX doc's earlier `au-devtools.highlightOnHover` is superseded). No new key and no new try/catch copy. The shell already renders the settings-popover checkbox, syncs it across surfaces with the `storage` event, mirrors it into the disabled `[hl]` toggle's `aria-pressed`, and renders a disabled `[pick]` button in the "Panel actions" toolbar. This change enables and wires those existing `[pick]`/`[hl]` buttons and the existing checkbox. It adds no new buttons and no new settings UI. `HighlightService` reads the value with `readPref` on each request, so the shell's `storage` sync applies without extra code.

Shortcuts are a single `keydown` handler on the panel/sidebar root using `event.code` (`KeyP`, `KeyE`, `KeyO`, `KeyH` with `altKey`). Alt+E / Alt+O act on the **selected** component only; when nothing is selected they do nothing (resolves UX open question 1 with the simpler rule; selection already follows Enter on a focused row). Reveal does **not** scroll the page (resolves UX open question 2; Chrome's Elements panel scrolls on its own when the user hovers the node).

Surface hide: `controller-component-tree` (D0, its task 4.2) already makes `devtools.ts` the single owner of panel and sidebar visibility; it dispatches `au-devtools:visibility` on the panel window and on the sidebar window. This change adds no `devtools.ts` code. It only adds a listener in each shell: on `detail.visible === false` the panel and the sidebar call `highlight(null)` and `stopPicker()`.

### D8. Remove the old paths in this change
Delete `startElementPicker`'s inline script, `stopElementPicker`, `checkForPickedComponent`, `pickerPollingInterval`, and `revealInElements(componentInfo)`. Keep `consumer.onElementPicked`: Chrome selection sync still uses it (`sidebar-debug-host.ts` ~294 and the `$0` path ~814). Only the picker-poll caller inside `checkForPickedComponent` (~466) goes away. `findElementByComponentInfo` in `install.ts` stays only if another caller remains (install.ts:1078 uses it internally); it is no longer referenced by the UI. The mocks of `startElementPicker`/`stopElementPicker`/`revealInElements` in `tests/helpers.ts` and `tests/sidebar-app.spec.ts` switch to `startPicker`/`stopPicker`/`revealInElements(id)`.

### D9. Aurelia 1 components
v1 keeps hover highlight, the picker and Reveal in Elements, because today's v1 reveal (through `findElementByComponentInfo`) would otherwise regress. Scope: v1 custom elements with a host element only.
- Id: `v1Id(el)` in `overlay.ts` = `getInstanceId(el.au.controller)` from the existing registry, plus `v1Hosts.set(controller, el)` in a `WeakMap`. v1 tree ids come from `adaptV1Tree` in `src/hook/tree.ts` (`controller-component-tree`), which reads `customElementInfo.instanceId` from the `getComponentTree` output; that id is set by `extractControllerInfo` (install.ts ~2811), which has no element. The element is known one step earlier, in the v1 branch of `hooks.getCustomElementInfo` (install.ts ~207, `if (auV1.controller) customElement = auV1.controller;`). That line also calls `v1Id(element)`, so every v1 element the tree reports is in `v1Hosts` before any pick, tree-row hover can highlight it, and `v1Id` returns the same `getInstanceId` value the tree uses. unit checks that a v1 id from `getComponentTreeV2()` resolves through `getComponentHost(id)` to the element.
- Host and rect: `v1Hosts.get(controller)`; rect = `host.getBoundingClientRect()`. No `Range`, no `nodes`.
- Hit test: walk `parentNode` / `ShadowRoot.host` to the first element with `el.au && el.au.controller` and report `v1Id(el)`.
- Not supported in this version for v1 (ARCH §7): containerless views, custom attributes and template controllers as separate targets (the walk goes to the nearest custom element host), and Open in Sources (`getComponentType` returns `null`).
There is no v1 fixture app, so a unit test with a fake `el.au.controller` is the only check (ARCH §7 risk).

### Contract additions (`src/shared/types.ts`; ARCH §4)
`HookEventKind` is the union that `main-world-early-hook` adds verbatim from ARCH §4 (its D7). This change does not redefine it: it adds the members `'picked'` and `'picker-cancelled'` to that one declaration (ARCH §4 lists them; Architect accepted). Everything else goes in the change's own block:
```ts
// existing HookEventKind declaration (main-world-early-hook) gains:  | 'picked'             // payload: PickedPayload
//                                                                    | 'picker-cancelled'   // payload: {} (Escape on the page stopped the picker)
// SidebarDebugHost's DebugHostConsumer gains:  onPickerCancelled?(): void;
// overlay.ts dependency:  emit: (kind: 'picked' | 'picker-cancelled', payload: PickedPayload | Record<string, never>) => void;

// --- overlay-highlight-and-reveal
// HighlightRequest: already in ARCH §4; add only if not yet present
export interface PickedPayload { componentId: string }
export type SourceNavResult = boolean | HookCallError;   // aurelia-panel-shell type; detect errors only with isHookCallError
// AureliaHooks optional members:
//   highlight?(req: HighlightRequest): boolean;
//   startPicker?(): boolean; stopPicker?(): void;
//   getPickedComponentId?(): string | null;
//   getComponentHost?(id: string): Node | null;      // page-only, used inside inspect() evals, never transported
//   getComponentType?(id: string): Function | null;  // page-only, same
```

### File list
- + `src/hook/overlay.ts` (gets the injected push `emit`); `src/hook/install.ts` (wire 6 methods, pass the stream's `emit` into the overlay; `v1Id(element)` call in the v1 branch of `getCustomElementInfo`; call-site only).
- `src/shared/types.ts` (block above).
- `src/sidebar/sidebar-debug-host.ts` (new methods, `picked` handling, fallback pull loop, old picker/reveal deleted).
- + `src/sidebar/components/highlight-source.ts`, + `src/sidebar/highlight-service.ts`.
- `src/sidebar/components/inspector-view.{ts,html}` (`[{}]`, aria-disabled, inline error), the shell's existing "Panel actions" `[pick]`/`[hl]` buttons and sidebar toolbar (enable and wire, add the strip), `src/panel/panel-app.ts` + `sidebar-app.ts` (shortcuts, `au-devtools:visibility` hide, picked handling, follow selection).
- Tests: + `tests/hook-overlay.spec.ts`, + `tests/highlight-source.spec.ts`, `tests/sidebar-debug-host.spec.ts`, `tests/sidebar-app.spec.ts`, `tests/helpers.ts` (mock names), + `e2e/tests/overlay.spec.ts`.

## Risks / Trade-offs

- [Alt+letter shortcuts may clash with DevTools or OS bindings (not verified)] → Verify in the manual checklist on Windows/macOS/Linux; if a clash is found, change only the key map and titles.
- [Fixed overlay palette may lack contrast on some pages] → Label text is on its own `#202124` background (≥ 4.5:1 for `#f09ac9` and `#e8eaed`); the border is checked against white and near-black pages in the manual checklist; forced-colors fallback.
- [Union rect over a wrapped containerless component covers unrelated content] → Accepted (non-goal); label says `containerless`.
- [`inspect()` jumping to Elements/Sources cannot be e2e-tested] → Unit tests assert the eval strings and result mapping; manual checklist covers real DevTools.
- [Closed shadow root makes label content untestable in Playwright] → Label text is asserted in unit tests by keeping a module-internal reference to the root; Playwright asserts host box and `data-component`.
- [Fallback pull loop is a poll] → Runs only while picking and only when the hook has no `setStreaming`; ends on pick, stop, hide and navigation (D4).
- [v1 has no fixture] → unit tests with fake `el.au.controller` only (D9).
- [Page reload during picking leaves UI pressed] → Existing navigation handling resets picker state and shows the error notice.
- [App CSS like `au-devtools-overlay { display:none }` or `html > * { … }`] → Inline `all:initial` plus inline geometry wins over author rules without `!important`; accepted residual risk for `!important` page rules.

## Migration Plan

Internal only. The old picker and reveal paths are removed in the same change; no stored data changes (the hover key is the shell's existing `au-devtools.hoverHighlight`). Rollback is reverting the change.

## Implementation notes (apply)

- Alt+E / Alt+O are handled by `<inspector-view>` (window `keydown` while attached), not by the shell's root handler, so availability (in flight, stale, Aurelia 1) stays in one place. The shell's capture-phase handler owns Alt+P, Alt+H and the picker Escape.
- Reveal/Open availability: "stale" is the inspector's existing `readonly` binding (the panel binds it to `isStale`); Aurelia 1 comes from a new `aurelia-version` bindable. A v2 hook without `getComponentType` is not detected up front; Open then returns `false` and shows the inline error.
- `selectComponentByKey` no longer calls `inspect()`; panel -> Elements follow selection is `ComponentsTab.selectTreeNode` calling `revealInElements(id)` when `followChromeSelection` is on.
- Template controllers are measured over their views' `nodes` (`viewsOf` is exported from `tree.ts`), since a TC controller has no `nodes` of its own.
- Not done: the panel tree row under the picker pointer getting the hover background (needs a page -> UI hover push), and moving `[hl]` into an overflow in narrow panel layouts. Both are in `docs/team/backlog.md`.
