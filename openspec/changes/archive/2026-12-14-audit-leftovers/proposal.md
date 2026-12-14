## Why

Three findings of the first read-only audit (2026-12-13) stayed in the backlog until the user picked them for round 42 ("start round 42 with audit 17, 19, 20", 2026-12-14):
- Audit 17: the devtools page's `chrome.runtime.onConnect` listener (`src/devtools/devtools.ts`, about line 432) runs `installHooksIfAllowed()` for every port. The content script of every tab connects (`content-connection`, `src/contentscript/contentscript.ts`), and such a port reaches the DevTools page of every open DevTools window, so a page load in tab B re-runs the hook presence check (and the settings) in tab A's frames.
- Audit 19: two maps only grow while DevTools is open. The Components tab's `knownParents` (`src/panel/tabs/components-tab.ts`, filled from every snapshot in `applySnapshot`, never cleared, not even on navigation, where `aui-N` ids start again) and the message log's `stats` (`src/hook/message-log.ts`, one key per app, container, group and name ever published; `clear()` leaves it).
- Audit 20: a repeated warning (`recordWarning`, `src/hook/timeline.ts`) is found with `rows.indexOf` and moved with `rows.splice`, O(buffer) per repeat, and the buffer trim uses `rows.shift()`, also O(buffer). A page that warns in a loop pays this on every call.

Roadmap feature id: `audit-leftovers` (roadmap "Next: round 42", item 1). Dependencies: none.

## What Changes

- The devtools page re-installs the hook on a connect only when the port comes from the inspected tab.
- The Components tab keeps known parents only for the current tree and the selected component's ancestor chain, and forgets them on a page navigation.
- The message log's publish statistics are emptied by Clear and capped at 1000 names per page; the least recently published name goes first.
- The Timeline buffer becomes an insertion-ordered map by row id: a repeated warning moves to the newest end in constant time and the trim drops the oldest row in constant time. Visible behaviour is unchanged.

Aurelia 1 first in each check; all three paths are shared by both versions.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `hook-event-stream`: connections from other tabs do not re-install the hook.
- `component-tree-ui`: known parents stay bounded and are forgotten on navigation.
- `messaging-tab`: publish statistics are capped and cleared with the log.
- `timeline-recording`: a repeated warning and the buffer trim cost constant time.

## Impact

`src/devtools/devtools.ts`, `src/panel/tabs/components-tab.ts`, `src/hook/message-log.ts`, `src/hook/timeline.ts`; unit tests in `tests/devtools*.spec.ts`, `tests/components-tab*.spec.ts`, `tests/hook-message-log*.spec.ts`, `tests/hook-timeline*.spec.ts` (re-grep the file names). No UI text, manifest, permission or dependency change; the pre-hook unchanged (3753 bytes, at most 3840); `hook.js` stays under its bar.
