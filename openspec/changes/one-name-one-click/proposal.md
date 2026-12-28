## Why

Feature R100/5 (group 2, review point 4, M). Depends on nothing.

One click is "click → counter.increment()" in Messaging and "click button.btn" in the Timeline. An interpolated attribute in Updates does not say which property changed.

## What Changes

- Details of the Timeline: `Caused by click → counter.increment()`. The link stays, the element goes into the tooltip. The row keeps `click → increment()`.
- Interpolated attributes on Aurelia 2: `doubled in span.title: "Doubled: 2" → "Doubled: 4"`, at most two names, then `…`.
- Closed Updates section while tracking is on: `Updates (6)`, the number of the tree row; nothing at zero.
- `Track updates is off. Turn it on, then repeat the action.`
- `Log changes to console` gets the tooltip `From the next change on, the row also names the line that set the value.`

**Aurelia 1:** the same; interpolated attributes name their property there already.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timeline-tab-ui`: Caused by in Event detail
- `component-inspector`: Updates count; Updates section; Updates notice on one line; Interpolated attribute names its property
- `component-update-highlighting`: Values in Recent updates
- `component-tree-ui`: Count badge names the last update
- `property-watch-and-break`: Log changes says what the row shows next

## Impact

- `src/panel/tabs/timeline-tab.ts|html`, `src/shared/cause-text.ts`, `src/sidebar/components/inspector-view.ts|html`, `property-list.html`
- Bytes: 0 in the hook files.
