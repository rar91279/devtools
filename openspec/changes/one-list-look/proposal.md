## Why
Tables have rows of 19 to 22 px, three kinds of header and numbers on either side; text stands one pixel off the line where code and normal font meet. Feature: round 98 item 15, audit group 5. Depends on: `dead-style-rules`.

## What Changes
- One shared rule for list tables: rows of 20 px, grey header, one line colour, hover and our focus ring.
- One rule for the text line where code and normal font meet.
- Numbers and their headers stand right.

## Capabilities
### Modified Capabilities
- `devtools-panel`.

## Impact
`src/sidebar/styles/*`, the styles of i18n, Validation, Memory, Profiler, Resources, Store, Timeline.
