## Why
The reason of a redirect is cut beside a half empty Path column, a failure looks like any other row, and the right side describes a page nobody asked about. Feature: round 98 item 10, review point 4. Depends on: nothing.

## What Changes
- Details gets the free width, Path what it needs. The words stay.
- Failed rows are red; redirects stay grey.
- History opens with the newest navigation selected, or with the redirected one when the newest is only its target.
- Paths of navigations always start with a slash: `/`, `/about`, `/users/fail`.
- A Config entry without a value and a "Hooks (0)" section that only says "No hooks" are hidden.

## Capabilities
### Modified Capabilities
- `panel-router-tab`.

## Impact
`router-tab.*`, the shared path text of Router, Timeline and Overview; router.adoc, timeline.adoc.
