## Why

The round 23 QA left four defects that matter to users or to test reliability (roadmap round 23 status line):
1. A component whose activation throws (`broken-widget`, `binding` throws), shown after the panel opened, sometimes never gets its Components row (3-5 of 25 fresh panels; also at RC1). An e2e works around it (`cb8ceb4`).
2. After a tight loop of about 4000 events the Timeline ended about 200 rows short of the hook.
3. A repeated warning moving up from above the view shifts the Timeline list one row too far (`shortcut:` in `timeline-tab.ts`).
4. An error pushed while the inspector's full error log is loading can be missing until the next load.

Defect 5 (Goes to follows a view only when the controller's own binding reads the value) is a documented limit with no wrong value and stays in the backlog.

Roadmap feature id: `round-23-leftovers` (roadmap "Next: round 24", item 0). Dependencies: none; first in round 24.

## What Changes

- Reproduce defects 1 and 2 first, each with a count on the starting commit; then fix the cause.
- Components: a component shown after the panel opened gets its row even when its activation throws (fix chosen from the reproduction; see design D1).
- Timeline: rows lost in the stream (queue overflow, reported as `dropped`) or a `seq` gap are pulled from the hook's buffer once, so the panel ends with every row the hook kept.
- Timeline: a repeated warning moved up from above the view no longer shifts the list; the `shortcut:` comment goes.
- Inspector: errors pushed while the error log loads are merged with the loaded ones by id, newest first, at most 200.
- The `open-in-editor-devtools` hook test checks Break widget after the panel opens again.

## v1 behaviour

Defects 2-4 are panel code shared by both versions; works as before plus the fixes. Defect 1 was seen on Aurelia 2; the reproduce task also runs the Aurelia 1 fixture's error component, if it has one, and records the result.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED "Failed activation keeps its row".
- `timeline-tab-ui`: ADDED "Rows lost in the stream are pulled" and "Moved repeats keep the place".
- `component-inspector`: ADDED "Errors pushed during a load are kept".

## Impact

`src/panel/tabs/timeline-tab.ts`, `src/sidebar/devtools-shell.ts` (Timeline listener gets `dropped`), `src/sidebar/components/inspector-view.ts`; for defect 1 one of `src/hook/tree.ts`, `src/hook/install.ts`, `src/hook/pending.ts` or `src/panel/tabs/components-tab.ts`, decided by the reproduction; `e2e/tests/open-in-editor-devtools.spec.ts`; unit tests. No permission, dependency or pre-hook byte.
