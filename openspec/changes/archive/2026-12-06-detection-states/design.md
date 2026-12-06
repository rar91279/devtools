# Design

## Context

- `DetectionStatus.start()` arms the 300 ms `checkingDelayElapsed` timer only when it was never set; after the first detection it stays `true`/`false` forever, so a second `checking` phase renders nothing (`notice` returns `null`).
- `src/devtools/devtools.ts` runs a detection eval once when DevTools opens and writes `__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found'`; `onNavigated` only reinstalls hooks. A page without Aurelia after a navigation therefore stays `checking`.
- The pane follows `$0` through `inspect()`; when the element has no component the previous selection is kept.
- The pane shows "N events happened before DevTools opened" with a "Show in Timeline" link (`sidebar-app.ts`).

## Decisions

**D1 Delay restart.** `update()` notes a transition into `checking` from any other state and then clears `checkingDelayElapsed` and calls `start()`. `start()` drops its "only once" guard and only refuses when the state is not `checking`. One timer, as today.

**D2 Not found after navigation.** On `onNavigated`, after `installHooksIfAllowed()`, the devtools page polls `document.readyState` in the inspected window every 250 ms (at most 10 s); when `complete`, it waits 1 s and runs the same detection eval that runs at open. `not-found` is written as today. If the app starts later, the existing late-start path (`aurelia-detection` "Late-starting apps are detected without reload") flips the state to `detected`. A newer navigation cancels the pending check (navigation counter).

**D3 Pick only while detected.** The Pick button renders with `if.bind="isDetected"` in both shells. Alt+P does nothing and announces nothing while not detected.

**D4 Pane selection states.** The follow-selection handler distinguishes three results of `inspect()` for the selected element:
- a host element of a component: show it, no note;
- an element inside a component: show the containing component with the note line;
- no component on the element or its ancestors: clear the inspector and show the empty notice.
The element label is the DevTools breadcrumb form: tag, then `#id` or the first class (`div.card`, `body`).

**D5 Early events note.** Removed from the pane with its link and announcement; the Timeline keeps the early rows.

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Panel and pane after navigating to a page without Aurelia | nothing (blank) | "Looking for Aurelia…" after 300 ms, then "No Aurelia app on this page yet" / "It is picked up automatically when it starts." |
| Pane, `<body>` selected | last component stays | "&lt;body&gt; is not inside an Aurelia component." / "Select an element inside the app, or pick one on the page." |
| Pane, `div.card` inside `user-card` selected | `user-card`, no note | `user-card` with the line "Showing user-card, the component that contains div.card." |
| Pane above the inspector | "1 event happened before DevTools opened" + "Show in Timeline" | nothing |
| Toolbars while not detected | Pick enabled, acts on nothing | Pick hidden |

## Aurelia 1 and 2

D1, D2, D3 and D5 are framework-independent. D4 uses the existing `inspect()` result for both versions.

## Risks

- A slow app start after `complete` + 1 s shows "No Aurelia app on this page yet" briefly; the copy already says it is picked up when it starts.
- `inspect()` returning the containing component may differ between v1 and v2 for containerless components; unit tests cover a containerless parent.

## Out of scope

New detection copy, early-event marking in the Timeline, the popup.
