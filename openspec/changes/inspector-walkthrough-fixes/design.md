## Context

Contracts: architecture section 4 (pull through `inspectedWindow.eval`, push through the hook event stream). The panel, the Elements pane and the Sources pane are `DevtoolsShell` subclasses over the shared inspector. Relevant code read on HEAD `7ff29e79`:

- `DevtoolsShell.refreshSelectedValues()` reads `getPropertySnapshot(key)` and patches every bindable or property row whose value or type changed (`applyPushedValue`), calling `readSelectedAgain()` only when a row turned into an object or collection. It is called today when the surface becomes visible again.
- Writes go through `SidebarDebugHost.setPropertyById` / `setPropertyPath` (from `property-list.ts` and `inspector-view.ts:682`).
- `setValueOnDebugInfo` sets `debugInfo.value = value` for any non-object, non-special type, so a function travels as itself; `formatPreview` in the same file already returns `function <name>` / `function`.
- `SidebarApp.selectInPane` calls `selectComponentByKey`; `SidebarApp.selectParent` already selects in Elements through `revealConnectedAncestor` (an `inspect()` eval). `revealInElements(id)` runs `inspectVia('getComponentHost', id)`; `overlay.getComponentHost` returns `hostOf(controller)`, which for a containerless component may not be an Element.

## Decisions

**D1 Measure first (task 1).** On spare ports, with the current build: (a) v2 and v1 `profile-card`: edit `step` to 5; record whether a `property-changed` event arrives for `stepChanges` (expected: none) and that `getPropertySnapshot` afterwards holds the new `stepChanges`; (b) v1 `profile-card` `getApi`: the row's `type` and `value` as the hook returns them and as the eval result delivers them (expected: `function`, value lost to `{}`); the same for a v2 view-model function field if the fixture has one; (c) `getComponentHost` for the v2 and v1 containerless fixture components (`plain-note` on v1; the v2 containerless CE): its `nodeType`, and what `$0` and the pane show after `inspect()` on it. Record in Results. If (a) shows a push arrives, A is a push bug instead and D2 changes accordingly.

**D2 One values read after a successful write (A).** `SidebarDebugHost` calls a new optional consumer method `onValueWritten(componentKey)` after `setPropertyById` / `setPropertyPath` resolve without an error; `DevtoolsShell.onValueWritten` calls `refreshSelectedValues()` when the key is the selected component. One snapshot eval per edit, no polling, no full re-read unless a row changed shape (existing rule). The Sources pane never writes. Rejected: a full `selectComponentByKey` re-read (rebuilds every row and loses expansion); polling for a while after the edit.

**D3 Functions as text (B).** In `setValueOnDebugInfo`, `typeof value === 'function'` sets `value` to `formatPreview(value)` (keeps `type: 'function'`, `canEdit` stays false, no expansion). The UI already styles `type-function`. One branch, in the hook where the shape is built, so every surface and Copy get it.

**D4 Rename the Definition row (C).** `inspector-view.ts` row label `Dependencies` becomes `Registered resources`; value and title unchanged. Tests and e2e that read the label move with it.

**D5 Pane links select in Elements (D).** `SidebarApp.selectInPane(id)`: when `followChromeSelection` is on, call an element-only reveal of the component's host; when it answers `true`, stop (the pane follows `$0` through the existing selection listener); otherwise (no host element, gone, or follow off) keep today's `selectComponentByKey` and its "no longer on the page" announcement. The element-only reveal is `inspectVia` with `if (!n || n.nodeType !== 1) return false` before `inspect(n)`, used by the pane only, so the panel's Reveal in Elements keeps its current behaviour (task 1.3 decides whether the check is needed at all: if `getComponentHost` already returns `null` for containerless, `revealInElements` is reused as is). Frame keys go through `splitFrameKey` as `revealInElements` does. A target whose host is already `$0` fires no selection change; the pane already shows that element's component and attributes, so nothing more is done. With Follow off the user chose to decouple the pane, so links stay in the pane. The Sources pane (`sources-app.ts`) is not changed.

## Risks

- A custom attribute target selects its host element; the pane then shows that element's custom element with the attribute among its attributes, not the attribute alone. Accepted: that is what an Elements click on that host shows.
- `onValueWritten` races a push for the same row: both patch the same row to the same value; `refreshSelectedValues` compares before applying.

## Results

To be filled by the developer: D1 (a) to (c); `build/hook.js` size before and after; pre-hook size unchanged.
