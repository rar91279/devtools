## Why

Round 77 item 1, from the user's decisions of 2026-12-21 (Q2 yes, finding 3.65 of `docs/team/tab-review-2026-12-21.md`).

(a) The e2e "shows the panel selection and the values at a pause on Aurelia 1" (`sources-pane-devtools`) failed now and then in rounds 72, 73 and 76: after resume the pane still read counter 0. Reading HEAD `40b042fa` shows how a value can roll back: a value read (`selectComponentByKey`, or `getPropertySnapshot` in `refreshSelectedValues` and the fallback poll) answers through `chrome.devtools.inspectedWindow.eval`, while property pushes come from the content script as runtime messages. The two channels have no order between them. A read made at the pause whose answer lands after the push from the resumed page overwrites the pushed 1 with the 0 it read, and when no read follows the resume nothing corrects it. `selectComponentByKey` drops answers of older selection reads (`selectSeq`), but nothing drops an answer that a newer push overtook. The fix is in the shared host, so the panel and the Elements pane gain it too.

(b) At a pause the pane shows the last selected component, which is often not the code the developer is stepping through. It should show the component that the paused frame's `this` belongs to, and say which one it shows.

Feature id: `sources-pane-paused-this`. Aurelia 1 and 2: both parts work on both versions (Aurelia 2 through `$controller`, Aurelia 1 through the hook's view-model-to-id map).

## What Changes

- The debug host counts property pushes per component. A value read of a component that a push of the same component overtook is read once more (selection read) or dropped (snapshot read), so a late answer never rolls back a pushed value. One retry, no loop.
- At each pane read the Sources pane asks, in the same eval, whether the paused frame's `this` is a component's view-model (or controller). If so the pane shows that component; otherwise the last selection. The last selection itself does not change.
- A muted toolbar note says which: "Paused in <name>" or "Last selected", before "Read only", announced when it changes. No new line, so the short Sources sidebar keeps its height.
- Hook: one `componentIdOf(target)` call (about 64 bytes measured with a prototype on HEAD, reverted: `build/hook.js` 249,711 to 249,775 of 260,000), plus at most one existing id walk on an Aurelia 1 miss.

## Capabilities

### Modified Capabilities
- `sources-sidebar`: the pane follows the paused frame's `this`, with the "Paused in" or "Last selected" note.
- `component-live-state`: a late read answer never rolls back a pushed value.

## Impact

`src/sidebar/sidebar-debug-host.ts`, `src/sources/sources-app.ts|html`, `src/hook/install.ts` (one API entry); unit `tests/sidebar-debug-host.spec.ts`, `tests/sources-app.spec.ts`; e2e (written, QA runs) `e2e/tests/sources-pane-devtools.spec.ts`; docs `docs/user-guide.md` (Sources panel), Antora `components.adoc` (Sources panel). Pre-hook and `hook-plugins.js` unchanged. No dependency, permission or manifest change.
