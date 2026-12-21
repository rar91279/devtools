## Why

Round 78 item 0, the carry-over from the round 77 QA (`docs/team/roadmap.md`, round 77 status): one open UX defect (D1) and the review findings 1-4 of the round 77 commits.

- D1: the Sources pane toolbar holds Refresh (icon and word), the "Paused in <name>" / "Last selected" note, "Read only" and "Aurelia 2". At about 280 px the note is cut to "Paused i…"; at the default Sources sidebar width (about 200 px) neither "Paused in" nor the name is readable without hovering. The e2e only reads `textContent`.
- Review 1 and 2: a property snapshot read (`getPropertySnapshot`, used by `refreshSelectedValues` when a surface is shown again and by the fallback poll) that a push of its component overtook resolves `null`, and `refreshSelectedValues` gives up. Rows that changed while the surface was hidden and get no new push keep old values; the `null` also clears the fallback poll's baseline. The unit "Snapshot read overtaken" pins the drop.
- Review 3: `componentIdOf` runs a whole tree walk on every pause whose `this` is an object that is no component, on Aurelia 2 too, where the walk can never find an id (Aurelia 2 answers through `$controller`).
- Review 4: `selectComponentByKey` copies the whole push-count map on every read and takes a public positional `retried` flag.

## What Changes

- Sources pane toolbar (UX noise check): the pane drops the "Aurelia 2" version label and the "Read only" word. The note ("Paused in <name>" / "Last selected") takes the room; its title ends with "Read only: edit values in the Aurelia panel or the Elements pane." The pane still shows no edit or force control, which is what says read only on screen. At 200 px "Refresh" and "Paused in app" are whole; a long name is cut at its end, never "Paused in".
- A snapshot read overtaken by a push of its component is read once more, like the selection read; the second answer is applied. `null` stays only for a component that is gone.
- `componentIdOf` walks the tree only on Aurelia 1.
- `selectComponentByKey` keeps the push count of its own key, and the retry is a private call.

## Capabilities

### Modified Capabilities
- `component-live-state`: the overtaken snapshot read is read once more instead of dropped.
- `sources-sidebar`: the read-only fact and the version move out of the toolbar text; the note is never cut before the name.

## Impact

`src/sources/sources-app.html|ts`, `src/sidebar/styles/base.css` (only if the note rule needs it), `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/devtools-shell.ts` (only if `refreshSelectedValues` needs it), `src/hook/install.ts` (`componentIdOf`); unit `tests/sidebar-debug-host.spec.ts`, `tests/sources-app.spec.ts`, the `componentIdOf` unit; e2e (written, QA runs) `e2e/tests/sources-pane-devtools.spec.ts`; docs `docs/user-guide.md` (Sources panel), Antora `components.adoc` (alt text of `sources-pane.png`, QA regenerates the image). `hook.js` about 0 to +20 bytes. No dependency, permission or manifest change.
