## Why

User request, 2026-12-07, after `hierarchy-indent` was built: "one more step right for elements as they belongs to the third hierarhy step". Internals (level 1) > Controller (level 2) > the Controller's rows (`container`, `vmKind`, `definition`, …) started exactly under the Controller header's disclosure, so the third level read like the second. The `hierarchy-indent` rule allowed that: it only asked rows to be at or right of the disclosure.

Roadmap feature id: `hierarchy-indent-step` (follow-up to `hierarchy-indent`, roadmap "Next: round 16", item 0).
Dependencies: `hierarchy-indent`.

## What Changes

- Every nesting level indents exactly one step (`--space-4`, 12 px): the first visible content of a section's child rows starts one step right of its header's disclosure (± 2 px), never flush with it.
- Fixed once on the shared `.section-body` in `src/sidebar/sidebar-app.css`. The Leak check "Kept for reuse" body and the Timeline Component body set their own padding and follow the same step; the Timeline Event links and the inspector's Errors button drop the side offset that the body now gives.
- `misplaced()` in `e2e/helpers/indent.ts` checks the exact step, so the existing indent e2e on both surfaces, both fixtures and every panel tab guards it.

Aurelia 1: same layout; the v1 fixture is part of the Internals e2e.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: MODIFIED "Nested rows start under their group header" (one step right of the disclosure, not "at or right of").
- `devtools-panel`: MODIFIED "Detail sections keep the inspector's indent" (same rule).

## Impact

`src/sidebar/sidebar-app.css`, `src/panel/tabs/leak-check.css`, `src/panel/tabs/timeline-tab.css`, `e2e/helpers/indent.ts`, `docs/team/design-constraints.md`, the docs screenshots that show section bodies. No visible text changes; user guide and Antora text unchanged, Antora images regenerated.
