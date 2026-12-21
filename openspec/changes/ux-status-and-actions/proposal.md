## Why

Round 81, consistency rules 1.4 (status bar items), the status-bar part of 1.3 (counts match what is shown), 1.5 (open-actions glyphs on hover), 1.6 (Sources and Editor as a pair), 1.11 (one action label) and 1.12 (Save hidden without results) from `docs/team/tab-review-2026-12-21.md`, authorized by the user 2026-12-21, with user decision Q4 (fix the Components attribute count, finding 3.3) and the noise-pass results N4 and N5 (`docs/team/backlog.md` "Round 81").

## What Changes

Status bar (one fact per item, the existing dividers; an item that would read 0 is hidden, N4):
- Components: "N components" and "N attributes" as two items; attributes count only `custom-attribute` nodes, not template controllers (Q4, 3.3, 3.6).
- Messaging Subscribers: one item per shown group ("N channels", "N message types", ...), not channels only (1.3, 1.4).
- Resources: "N hidden" while Framework is off, as Services (3.23).
- Store: "N before reload" while Preserve log keeps earlier rows; the actions item counts this page's actions only (1.3).
- Router: the sub-tab label is "History"; the count stays only in the status bar (3.50).

Actions:
- 1.5: Inspector Internals `.open-actions` rows and Timeline stack-frame glyphs show on `:hover` and `:focus-within` only, as the Router hooks and property-list rows (2.13, 3.31 first half). CSS only.
- 1.6: Resources detail and the Memory leak row offer Sources and Editor as a pair, through the existing `nav-action` kinds and the component editor target (3.21, 3.47). Without a class, both are disabled with the reason in their title (the Services `noClassReason` pattern), and the Resources "Class (unknown)" row is hidden (3.25, N5).
- 1.11: Validation and Messaging read "Select in Components", the name in the title ("Select counter in Components").
- 1.12: the Timeline Save button is hidden while there are no rows (3.33), as in the Profiler.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `devtools-panel`: status bar items and action pairs.
- `component-tree-ui`, `messaging-tab`, `resources-tab`, `store-tab`, `panel-router-tab`, `memory-tab`, `leak-check`, `validation-tab`, `timeline-tab-ui`, `component-inspector`: the requirements named in task 2.1 change to match.

## Impact

Panel only: `components-tab.ts`, `messaging-tab.*`, `resources-tab.*`, `store-tab.ts`, `router-tab.ts`, `leak-check.*`, `validation-tab.html`, `timeline-tab.html`, shared styles (`base.css` `.open-actions`, the Timeline stack style); unit specs; e2e texts and selectors; guide and Antora lines. 0 hook bytes. Aurelia 1 and 2 alike.
