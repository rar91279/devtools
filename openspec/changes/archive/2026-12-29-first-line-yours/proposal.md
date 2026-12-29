## Why

Feature R100/6 (group 2, review point 5, M). Depends on nothing.

In a bundled Aurelia 1 app a warning points at `aurelia-logging-console.js:35`, and so do Sources and Editor. "Dispatched from" starts with framework lines, and on Aurelia 2 "2 framework frames" stands above the only useful line.

## What Changes

- The row and the buttons of a warning use the first frame whose original file is not framework code. Without one the place is empty and the buttons are hidden.
- A framework frame above the first app frame is folded, also when it is alone. A frame without a place that follows a framework frame joins the fold.
- No app frame, but a known cause: only the line `click → dispatch addItem in store-panel`.
- Aurelia 1 payload: no `type` when it is undefined, no `pipedActions` when it holds one action.

**Aurelia 1:** most of it is for Aurelia 1.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timeline-tab-ui`: A warning points at your code; Framework frames folded
- `store-tab`: Dispatched by framework code; The click behind an action without a recording; Action payload under Changes

## Impact

- `src/shared/stack.ts`, `src/sidebar/components/stack-trace.ts|html`, `src/sidebar/source-sites.ts`, `src/panel/tabs/problems-tab.ts`, `timeline-tab.ts`, `store-tab.ts`, `origin-note.ts`
- Bytes: 0 in the hook files. `aurelia_issues` keeps the place in the bundle: the page has no source maps.
