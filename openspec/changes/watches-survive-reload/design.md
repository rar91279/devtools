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
