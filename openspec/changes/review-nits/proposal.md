## Why

Six nits of `code-review-rounds-13-14.md` are still in the code at HEAD (1, 2, 3, 6, 7, 9); one of them (2) costs O(rows) on every `mousemove` over a large `repeat`. And after every reload with a selection, the Components tab shows "Component was detached" for up to 5 s while the round 14 reload restore is still looking for the component, which is a wrong message. RC1 should not ship known review findings or a wrong notice. The performance and memory audit of 2026-12-07 (`docs/team/audit-perf-memory.md`) adds four small, low-risk hot-path and polling fixes and one refactor leftover (F3, F5, F9, F15, the forwarding get/set pairs); its leak fixes (F1, F2, F6, F17) are in `round-21-leftovers`.

Roadmap feature id: `review-nits` (roadmap "Next: round 22", item 3; architecture §28 R22-3; `closeout-round-22.md` #3-#9).

## What Changes

- Nit 1: `selectComponent` returns `void`; `selectParent` and `PanelApp.selectComponent` drop the vestigial result.
- Nit 2: `innermostTemplateController` loops lazily and stops at the first hit; the overlay skips it when the element under the pointer is unchanged.
- Nit 3: `reasonsOf` collects `withRoot()` and the signaler lists once per report.
- Nit 6: the IDE reason is a named `const`.
- Nit 7: `jetbrainsPorts` is `readonly`.
- Nit 9: the Timeline keeps `atTop` only.
- Audit F3: the message log describes each subscriber callback once (memoised per callback), not per publish.
- Audit F5: the Timeline owner lookup on Aurelia 2 remembers bindings it did not find until the next tree change, so one unknown listener does not walk every controller per event.
- Audit F9: `selectComponentByKey` drops its whole-page fallbacks (`getComponentTree`, `getAllInfo`); the unused `SidebarDebugHost.getComponentTree` and hook `getSimplifiedComponentTree` go.
- Audit F15: the Elements pane stops detection polling and pauses the property and picker polls while hidden, as the panel does.
- Audit refactor: `DevtoolsShell` forwarding get/set pairs (`detectionState`, `extensionInvalidated`, `hasPreHook`, `aureliaVersion`, `isDetected`) go; templates and tests read `status` directly.
- Restore notice: while the reload restore runs, no "Component was detached"; the inspector note reads "Finding <name> on the reloaded page…".

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "No detached notice while a reload restore runs".
- `elements-sidebar`: ADDED "Hidden pane does not poll".

## Impact

`src/panel/tabs/components-tab.ts|html`, `src/panel/panel-app.ts`, `src/hook/overlay.ts`, `src/hook/leaks.ts`, `src/sidebar/components/settings-page.ts`, `src/panel/tabs/timeline-tab.ts`, `src/hook/message-log.ts`, `src/hook/timeline.ts`, `src/hook/install.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/sidebar-app.*`, `src/panel/panel-app.*`; their unit tests; user guide (Components, reload) and Antora `components.adoc` for the note. No permission, no dependency, no pre-hook bytes.
