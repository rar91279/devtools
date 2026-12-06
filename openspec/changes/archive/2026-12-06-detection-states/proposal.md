## Why

After the inspected tab navigates to a page without Aurelia, the panel and the Elements pane stay blank forever: the "checking" notice arms only once at attach and detection never moves to `not-found` after a navigation (`ux-walkthrough-round-10.md` W1, confirmed in code). The pane also keeps showing the last component after `<body>` is selected (W2), and shows an unexplained "1 event happened before DevTools opened" line (W15). These are the screens that cost a first-time user the most guessing.

Roadmap feature id: `detection-states` (roadmap "Next: round 10", item 1; architecture §16 R10-1).
Dependencies: none in round 10; first in the round.

## What Changes

- `DetectionStatus` restarts the 300 ms checking delay every time the state goes back to `checking`.
- The devtools page runs its existing detection check after every navigation and writes `not-found` when no app is there; a late start still becomes `detected`.
- Pick shows only while an app is detected (panel and pane).
- The Elements pane clears the inspector when the selected element is not inside a component, and names the containing component when the element is not a host.
- The pane's early events note and its "Show in Timeline" link are removed.
- Aurelia 1 and 2.

Out of scope: new detection copy, Timeline changes for early events, popup.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `detection-status-ui`: ADDED delay restart and not-found after navigation.
- `elements-sidebar`: ADDED empty and containing-component states; REMOVED the early events link.
- `devtools-panel`: ADDED Pick only while detected.

## Impact

- `src/sidebar/detection-status.ts`, `src/devtools/devtools.ts` (detection eval on `onNavigated`), `src/sidebar/sidebar-app.ts|html` (follow-selection result, early events note removed), `src/panel/panel-app.html` and `src/sidebar/sidebar-app.html` (Pick `if.bind`).
- Tests: `detection-status` unit (fake timers), `sidebar-app` unit, `devtools` unit for the navigation check; e2e `inspector-devtools.spec.ts` or a new `detection-navigation.spec.ts` (real DevTools via `e2e/helpers/devtools-cdp.ts`).
- No new dependency, permission or hook method.
