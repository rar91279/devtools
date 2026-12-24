## Context
The devtools page lives exactly as long as DevTools is open, and both surfaces talk to it. `SidebarDebugHost.setPropertyWatch` (`sidebar-debug-host.ts:1779`) is the one place that sets a watch. `selectionPath` and `matchPath` give the name path; the selection restore waits 5 seconds (`RESTORE_MS`). architecture.md section 4: `setPropertyWatch` is unchanged; one new runtime message type for "watch set or cleared" in `src/shared/types.ts`.

## Verify first
- Red test for the record: set, clear, component removed, other origin, DevTools closed.
- Check which event tells a new document from a same-document navigation in the devtools page, and that the hook answers before the first retry.
- Check that a property with no observer yet is retried, since observers appear when bindings bind.

## Decisions
- The record is in memory of the devtools page: component path, property path, `log`, `break`. Nothing goes to `chrome.storage`, so it can never outlive DevTools.
- After a new document on the same origin: retry on tree changes for 5 seconds, then drop what was not found. Unlike the selection, a user's click does not end it.
- Other origin: the record is cleared before anything is set.
- Pause stays visible: the row shows "pauses on change" and the header "N watched", as today. No new message at the restore. When the page is paused, the Console line names the component and property as today.
- Limits, said in the docs: changes before the watch is set again are missed; a list item is found by its position among same-name siblings; watches in iframes are restored only when the frame's hook answers in time.

## Noise review
No new text or badge. The existing row words appear again after the reload.

## Risks
A pause during start-up of a page that changes a value at once: wanted by the user of "Pause when it changes", and the row says it. It ends with the switch on the row or with DevTools.

## Built
- `src/devtools/watch-keeper.ts` holds the record; the devtools page wires it. `SidebarDebugHost.setPropertyWatch` reports each accepted watch with the message `au-devtools:property-watch`. 0 hook bytes.
- New document: `onNavigated` with a changed `performance.timeOrigin`, the check the devtools page already had. A same-document navigation leaves the record alone. The top document's `location.origin` is compared before anything is set, and read again while it does not answer.
- Retry every 100 ms for 5 seconds instead of on tree changes: tree changes are only sent while a surface is shown, and an observer that appears later changes no tree. Nothing polls without a kept watch.
- The path is read when the watch is set and, only while there are watches, at most once a second after a tree change and once when a surface is shown again.
- An iframe with a watch gets the hook again. When no surface reads that frame, streaming and settings are turned off there.
- After a restore the devtools page sends `au-devtools:watch-restored` to the panel and pane windows, and the shell reads the selected component again if it is that one.
- The panel used to announce "Stopped N watches ... component was detached." at each reload. With watches that come back this would be wrong, so `inspector-view` got `finding` and stays quiet.
- Limit: the hook reports removed components only while the panel or a pane is shown. A component removed meanwhile, with a new one at its path after the reload, gets its watch back. If DevTools shows a surface again before the reload, the record is corrected. A fix would keep the page observer running for hidden surfaces, which costs more than it helps.
