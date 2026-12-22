## Why

Round 87 (`slow-runner-flakes`) found that in real DevTools the extension keyboard forwarder listens on `document` in the bubble phase and forwards a key it sees unhandled to the DevTools window. The Router tab and Messaging listened on `window` in the bubble phase, after the forwarder, so Ctrl+F sometimes opened the DevTools Find bar instead of the tab's own field (router:174, flaky under `SLOW=4`). Both now listen in the capture phase. Five listeners still use the old pattern (`docs/team/backlog.md` round 87, "Other window shortcut listeners in the bubble phase"): the Timeline, Profiler and Memory tabs, the inspector and the property list. Headless runs do not show this; the user's real-window runs would.

## What Changes

- The Timeline (`timeline-tab.ts:317`), Profiler (`profiler-tab.ts:203`), Memory (`memory-tab.ts:192`), inspector (`inspector-view.ts:632`) and property list (`property-list.ts:188`) listen for their shortcuts on `window` in the capture phase, and stop the propagation of a key they act on, as the Router tab does. Keys they do not act on pass on unchanged.
- No shortcut changes its key or its action; nothing visible changes.

## Capabilities

### Modified Capabilities
- `devtools-panel`: tab and inspector shortcuts act before the DevTools keyboard forwarder.

## Impact

Code: the five files above and their unit specs (`tests/timeline-tab*.spec.ts`, `tests/profiler-tab.spec.ts`, `tests/memory-tab.spec.ts`, `tests/inspector-view*.spec.ts`, `tests/property-list.spec.ts`). E2E: one real-DevTools focus test per panel tab in the existing specs (written by the developer, run by QA). No hook bytes. Panel, Elements pane and Sources pane (the inspector and property list are shared).
