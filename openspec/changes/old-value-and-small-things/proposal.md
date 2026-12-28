## Why

Feature R99/17 (group 6, review point 8 and the decision on Updates of 2026-12-28, M). Build before R99/22 (same lines in Updates).

The arrow means "before and after" in the Store and the Console and "written to" in Updates, and the old value stands only in a tooltip. Besides, five small things cost a look each.

## What Changes

- An update reads `value in text: 1 → 2`. Without a known old value it shows the new one without an arrow.
- Validation shows in the inspector only when the component has something to validate.
- The container tree of Services is as high as its rows, at most 35 %, until the divider is dragged.
- `Log to console` (Alt+L) in a `…` menu of a created service.
- Updates after Turn on: `Repeat the action to see its updates.`
- Settings > Editor lists `Cursor` and `Windsurf`.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `component-update-highlighting`: Values in Recent updates; Last update in update counts
- `component-tree-ui`: Count badge names the last update
- `profiler-tab-ui`: Bindings in the update detail
- `resources-tab`: Calls while recording
- `component-inspector`: Validation only where something is validated; Updates section
- `services-tab`: Container tree as high as its rows; Log a service to the console
- `devtools-settings`: Editor settings
- `performance-track`: Updates track
- `plugin-ui`: Plugin inspector sections
- `split-pane`: Reset to default
- `console-references`: Log targets per surface
- `devtools-panel`: Keys in the graph and in More actions

## Impact

- `src/sidebar/format.ts` (`updateLine`), `profiler-tab.ts` (bindings), `component-tree` badge title, `src/hook/` performance track (one arrow), `inspector-view.ts|html`, `services-tab.ts|html`, `editor-link.ts`
- Bytes: the arrow in the text of the performance track costs at most a byte in hook.js: measure.
