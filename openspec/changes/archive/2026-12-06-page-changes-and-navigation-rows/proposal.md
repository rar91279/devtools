## Why

The user tested round 11 in Chrome 158: every Timeline recording re-added all earlier rows on each router navigation (the "page load /old-users → /users/1" row four times, the Navigation chip at 16 for 7 real rows), and navigation rows said only "navigation-start"/"navigation-end" with "-" as component. Root cause (`architecture.md` §18.1): Chrome 158 fires `chrome.devtools.network.onNavigated` on same-document navigations, and the extension treats each as a new page: the Timeline re-reads the hook buffer from 0 without clearing, Messaging and Store clear, the picker ends.

Roadmap feature id: `page-changes-and-navigation-rows` (roadmap "Next: round 12", item 1; architecture §18 R12-1).
Dependencies: none.

## What Changes

- The debug host and `devtools.ts` call a navigation a page change only when `performance.timeOrigin` of the inspected page changed; otherwise consumers get `onInspectedUrlChanged` and nothing resets.
- `getTimeline` returns `timeOrigin`; the Timeline resets its sequence only when it changes.
- Navigation rows read "Navigating to <path>", "Navigated to <path>", "Navigation to <path> failed: <error>", "Navigation to <path> cancelled", "Navigated to <path> (redirected from <from>)"; the "Navigated" row carries the routed component.
- The Event section of a navigation row lists Path, Trigger and Components.

Aurelia 1: the page-change check is framework-independent; v1 navigation rows get the same words (v1 router events carry the instruction's fragment and the routed view model, `architecture.md` R12-1). Shipped: the page-change check only; the v1 row words moved to backlog round-13 item 7.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED "Page change means a new document".
- `timeline-tab-ui`: ADDED "No duplicate rows after navigations", "Navigation row words", "Navigation row detail".
- `timeline-recording`: ADDED "Navigation rows name the target", "Timeline snapshot carries the document".

## Impact

`src/sidebar/sidebar-debug-host.ts`, `src/sidebar/devtools-shell.ts`, `src/devtools/devtools.ts`, `src/panel/tabs/timeline-tab.ts`, `src/hook/timeline.ts`, `src/hook/router.ts` / `router-v1.ts` (routed component), `src/shared/types.ts`; specs, user guide Timeline, Antora `timeline.adoc`.
