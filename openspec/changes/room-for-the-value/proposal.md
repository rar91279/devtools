## Why

Feature R100/7 (group 3, review point 7, S). Depends on nothing.

Three message rows read `{label: "Mai…` beside 780 px of white space. In a narrow Sources pane a value is one quotation mark.

## What Changes

- The lists of Messaging start as wide as in Timeline and Problems (0.6). A dragged width stays.
- Sources pane below 260 px: the words for the binding mode, `not bound` and `get` are hidden; the tooltip of the property's name holds them, in every pane.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `messaging-tab`: Messaging lists start wide
- `sources-sidebar`: Narrow Sources pane keeps the value
- `component-inspector`: Every bindable tells its binding; Computed kind in one place

## Impact

- `src/panel/tabs/messaging-tab.html`, `src/sidebar/styles/`, `src/sidebar/components/property-list.ts|html`
- Bytes: 0 in the hook files.
