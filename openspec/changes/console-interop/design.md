# Design

## Context

- `createConsoleRefs` defines `$au0`…`$au4` as getters on `window` unless the page owns the name (`OWN_GETTER` marker) and logs values with `pageLog(label, value)`.
- The hook stream posts `HookBatchMessage` to `window`; the content script relays every batch as `{ type: 'au-devtools:events', batch }` with `chrome.runtime.sendMessage`, which extension pages, including the devtools page, receive. Streaming (batching events) is on only while the panel or the pane is visible.
- The devtools page handles `au-devtools:open-panel` by `panel.show()` (when available); the panel handles the same message by selecting `componentId` (`onOpenPanel`).
- The picker resolves an element to the nearest component with the overlay's nearest-component walk (`$au`, v1 `au.controller`, shadow hosts).
- Evaluate calls `evaluateInComponentContext(componentKey, expression)`.

## Decisions

**D1 `inspectAurelia`.** Defined by `createConsoleRefs` next to `$auN`, as a non-enumerable, configurable data property, skipped when the page already has an own `inspectAurelia` that is not ours (same marker rule). Resolution: an `Element` (or `Node`) -> nearest component (picker walk); an object with `$controller` or found as `controller.viewModel` in the registry -> that controller; an object with `viewModel` and `definition` -> itself. Returns: "Selecting <name> in the Aurelia panel." on success, "inspectAurelia: this element is not inside an Aurelia component." for an element outside any component, "inspectAurelia: pass an element, a component view-model or a controller." otherwise.

**D2 Request path.** On success the hook posts one `HookBatchMessage { events: [{ kind: 'inspect-request', payload: { componentId } }] }` immediately, outside the stream's gate and batching (the Console is the visible surface, so streaming is usually off). The content script relays it unchanged. The devtools page listens to `au-devtools:events` (checking `sender.tab.id === inspectedWindow.tabId`), picks `inspect-request` events and calls `panel.show()`, then sends `OpenPanelMessage { componentId, frameUrl: sender.frameId === 0 ? null : sender.url }`. It hands the message to the panel window as `window.__auDevtoolsOpenRequest` plus an `au-devtools:open-request` event (the panel reads the property when it attaches, so a panel that is still starting gets it too); if the panel window does not exist yet, it keeps the last request and hands it over on the first `onShown`. As built, headless DevTools ignores `panel.show()`, so the e2e tests show the panel themselves. Other event kinds are ignored there, as today.

**D3 Frame.** `panel-app.onOpenPanel` switches the Frame select to `frameUrl` when it differs and the frame is inspectable (existing `chooseFrame`), then selects the component; a frame that is not inspectable announces "This component is in a frame the panel cannot inspect.".

**D4 Log result to console.** New hook method `logExpression(componentKey, expression)` runs the same evaluation as `evaluateInComponentContext` and calls `pageLog(expression, value)` (the page logger already prefixes `[Aurelia DevTools]`, so the Console shows `[Aurelia DevTools] this.value`); errors log nothing and return `{ error }`, shown as the Evaluate error. A `text-btn` "Log result to console" after Run (`aria-label` "Log the result of the expression to the Console", disabled like Run). Success announces "Logged to the Console".

**D5 Hint.** Under the Evaluate field: "For a full object viewer, use the Console: $au<n> is this component." using the inspector's `consoleSlot`; without a slot (page owns the names): "For a full object viewer, use Log result to console.".

## Contracts (architecture §4)

- Hook event kind `inspect-request`, payload `{ componentId: string }`.
- `OpenPanelMessage.frameUrl?: string | null`.
- Hook method `logExpression(componentKey: string, expression: string): { ok: true } | HookCallError`.

## Aurelia 1 vs 2

Both: the nearest-component walk, the registry ids and the evaluate path are version-neutral.

## Performance

Nothing runs until the user calls `inspectAurelia` or Log; one message per call.

## Risks

- A page that defines `inspectAurelia` itself keeps it; the user guide says so.
- `panel.show()` missing on an old Chrome: the panel still selects the component the next time it is shown.
- A Console in an iframe context: handled by `frameUrl` (D3).

## Out of scope

`$au` alias, autocompletion, the Elements pane, frames the panel cannot inspect.
