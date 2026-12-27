## Why
Five places look broken on their own. Feature: round 98 item 21, audit group 11. Depends on: `one-list-look`, `one-detail-head`; some spots may be solved by them.

## What Changes
- Windows high contrast: values have no white frame.
- Settings: the checkboxes under "Hide …" have the distance of the others, and the hint of "Let AI agents change the app" is indented.
- i18n: the line under the active sub-tab lies on the divider, the Locale list has the common font size.
- Memory: no empty strip above "Where objects are created", its text is indented.
- Store: `items[0]: "item"` with a colon and a gap.

## Capabilities
### Modified Capabilities
- `ui-theme`, `store-tab`.

## Impact
`styles/*`, `settings-page.*`, `i18n-tab.*`, `memory-tab.*`, `store-tab.*`.
