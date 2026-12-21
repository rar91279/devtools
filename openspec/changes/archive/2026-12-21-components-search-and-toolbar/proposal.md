## Why

Round 83, user decisions 2026-12-21: top finding 2.12 and the remaining Components small findings 3.2, 3.4 and 3.5 of `docs/team/tab-review-2026-12-21.md` (3.3 with Q4 and 3.6 were built in round 81, `ux-status-and-actions`), with Q7 ("warnings only while recording"). Noise pass NC1-NC4 (`docs/team/backlog.md` "Round 83").

## What Changes

- 2.12 / Q7 A `has:warnings` qualifier matches rows with the "N warnings" badge. The three hint strings (search title, "Unknown filter …", "No components match …") are built from one list taken from the qualifier table, so they cannot disagree again. Warnings stay recorded only while the Timeline records them (Q7, no hook change); a `has:warnings` search with no match says so in its no-match line, and nowhere else.
- 3.2 / NC2 The Expand all / Collapse all button is not rendered while `sort:updates` is on (the list is flat then).
- 3.4 / NC3 The breadcrumb leaves out the selected component (the inspector header right below names it) and is not rendered when the selection has no ancestor.
- 3.5 / NC4 The registered-name part reads "as user-card", not "(user-card)", in the tree row and the inspector header. The star key format (`person-card (user-card)`, stored per site) does not change.

## Capabilities

### Modified Capabilities
- `component-tree-ui`: qualifiers, hints, Expand toggle, registered-name words.
- `component-inspector`: breadcrumb without the selected component; header registered-name words.

## Impact

`src/panel/tabs/components-tab.ts|html`, `src/sidebar/components/inspector-view.html`, unit specs (`components-tab`, `tree-view`, `inspector-view`, `highlight-source`, `nav-action-usage`), e2e selectors for `aria-current` crumbs and "(user-card)" text, user guide and Antora Components page. 0 hook bytes. Aurelia 1 and 2 alike (the warnings badge exists on both).
