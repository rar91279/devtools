## Why

The round 29 QA passed after its one blocking defect (the spacing test) was fixed in `d6d44ac8`, but left one product race and two test gaps. On Aurelia 1, Reload and record sometimes shows an empty Timeline although the page recorded the first `page load /` row (about 1 run in 15-25); the user then loses the one row they reloaded for. Two round 29 behaviours a user meets are covered by unit tests only.

Roadmap feature id: `round-29-leftovers` (roadmap "Next: round 30", item 0). Dependencies: none; built first.

## What Changes

- (a) Fix: after Reload and record, the Timeline always shows the rows the new page recorded from its start, the first `page load` row included. Aurelia 1 first; the panel path is shared, so Aurelia 2 gets the same fix.
- (b) Test gap: an e2e for inactive `switch` cases and `promise` branches as cached rows (Aurelia 2), or a recorded limit if rc.2 does not keep those views.
- (c) Test gap: an e2e for the Elements pane's lifecycle hook class sub-rows and its Open template entries (Aurelia 2).
- Classified, not built: the Aurelia 2 dev-server template name and the dark-theme look of cached rows and pinned pills (backlog notes rows); the soak panel heap is within range (watch stays).

Aurelia 1: (a) is the Aurelia 1 defect; (b) and (c) are Aurelia 2 only (lifecycle hook classes and Open template are Aurelia 2 features; v1 has no cached `switch`/`promise` views).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-tab-ui`: ADDED "First rows after Reload and record".
- `component-tree-ui`: ADDED "Cached switch and promise branches".
- `elements-sidebar`: ADDED "Lifecycle hook classes and template in the Elements pane".

## Impact

`src/panel/tabs/timeline-tab.ts` (`reloadAndRecord`, `onPageNavigated`, `catchUp`), maybe `src/sidebar/sidebar-debug-host.ts`; unit tests; e2e `reload-and-record-devtools.spec.ts`, `inactive-components-devtools.spec.ts`, an Elements pane spec. No permission, dependency or pre-hook byte. Not a recording path unless the fix moves the hook's buffer read.
