# Design

## Context

`ComponentsTab` holds `snapshot.apps` (`ComponentNode` with `componentId`, `name`, `children`) and `knownParents`. `shell.onPageNavigated` fires only for a new document (a new `timeOrigin`, `sidebar-debug-host.ts:866`), then the tab re-reads the tree with `NAVIGATION_RETRIES`.

## Decisions

**D1 Path.** `selectionPath(apps, id)`: `[{ app: appIndex }, ...{ name, nth }]` from the app root to the node, where `nth` is the 0-based position among siblings with the same `name`. Kept in the tab (memory only, one path, per selected frame) on every selection change.

**D2 Restore window.** On `onPageNavigated` the tab sets `restoring = { path, until: now + 5000 }`. Each applied snapshot inside the window looks for the exact path; the first exact match is selected and ends the window. When the window ends without an exact match, the deepest matching ancestor is selected once (not the app root alone unless the path had only the root). A user selection, a cross-tab `selectComponent` or a frame change ends the window without selecting.

**D3 Messages.** Exact: `announcer.announce("Selected <name> again after the page reloaded.")`, nothing visible. Ancestor: the inspector shows `<p class="inspector-note" role="status">` above its header with "<name> is not on the reloaded page. Selected its parent <parent name>." ("its closest ancestor" when it is not the direct parent); the note goes away on the next selection. No match: nothing selected, nothing said.

**D4 Scope.** Hot module reloads, same-document navigations and the Elements pane are out (ASK USER answered with the default).

## Copy

- Live region: "Selected user-card again after the page reloaded."
- Note (parent): "counter is not on the reloaded page. Selected its parent app."
- Note (further ancestor): "user-detail is not on the reloaded page. Selected its closest ancestor app."

## Risks

A list whose order changes between loads selects another item with the same name; the path is a best guess, and the inspector header always names what is selected.
