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

**D5 Pane links select in Elements (D).** `SidebarApp.selectInPane(id)`: when `followChromeSelection` is on, call an element-only reveal of the component's host; when it answers `true`, stop (the pane follows `$0` through the existing selection listener); otherwise (no host element, gone, or follow off) keep today's `selectComponentByKey` and its "no longer on the page" announcement. The element-only reveal is `inspectVia('getHostElement', id)`, used by the pane only, so the panel's Reveal in Elements keeps its current behaviour (task 1.3 measured that `getComponentHost` answers a containerless component's first rendered element, so a `nodeType` check is not enough; see Results). Frame keys go through `splitFrameKey` as `revealInElements` does. A target whose host is already `$0` fires no selection change; the pane already shows that element's component and attributes, so nothing more is done. With Follow off the user chose to decouple the pane, so links stay in the pane. The Sources pane (`sources-app.ts`) is not changed.

## Risks

- A custom attribute target selects its host element; the pane then shows that element's custom element with the attribute among its attributes, not the attribute alone. Accepted: that is what an Elements click on that host shows.
- `onValueWritten` races a push for the same row: both patch the same row to the same value; `refreshSelectedValues` compares before applying.

## Results

Measured on the build of HEAD `2ffb8d6c` in real DevTools (headless), fixtures on 4192 (v2) and 4175 (v1):

- **D1 (a)** v2: `stepChanges` row 0 before the edit and still 0 two seconds after `step` became 5; `getPropertySnapshot` then holds `stepChanges` 1. v1: row 1, still 1 after two seconds; the snapshot holds 2. No push arrives for `stepChanges`, so A is not a push bug and D2 stands.
- **D1 (b)** v1 `profile-card` `getApi`: the hook builds `{ type: 'function', value: <the function> }`; the panel row reads `{}` with class `type-function`. The v2 `profile-card` has no function field (v2 `di-modes` has `getApi`), so the unit test covers v2. D3 stands.
- **D1 (c)** `getComponentHost` for `plain-note` answers an element on both fixtures (nodeType 1, the `span.plain-note` it renders), not `null` and not a comment. After `inspect()` on it `$0` is that span, and the pane shows `app` on v2 and no component on v1, never `plain-note`. **This contradicts D5**: a `nodeType` check would let containerless targets through and the pane would jump to the parent. So the pane uses a new hook lookup `getHostElement(id)` that answers the host only for a component that has its own host element (not containerless, Aurelia 1 `isV1Containerless`, Aurelia 2 `definition.containerless`), and `null` otherwise; `revealInElements` stays as it is for the panel. The Aurelia 1 app root has no element container, so `getHostElement` also answers the element whose `aurelia.root` is that controller (the parent of its first view node; `<body aurelia-app>` on the fixture), and the pane shows `app` for it.
- **Sizes**: `build/hook.js` 243,452 bytes before (build of `7ff29e79`'s code) and 243,688 after (+236); `build/prehook.js` 3,737 bytes before and after (not touched).
- **Also**: `serializePropertyValue` (pushes and the values read after a write) sends the same function text as the row read, so the re-read after an edit does not turn `function getApi` into `[Function]` and mark it changed. `setDatePath` triggers the values read too, like the other two writes.
