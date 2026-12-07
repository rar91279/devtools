## Why

User bug, 2026-12-07: "still brocken elements hierarchy ... Container elements place more to the left as Controller group header", then "ask Project owner to fix with priority". In the inspector, Internals > Controller, the group header is indented one level, but its rows (`container`, `vmKind`, `definition`, `viewFactory`, `host`, ...) start further left than the header. A nested hierarchy whose children sit left of their parent reads as broken.

The user says "still": earlier fixes indented single children one at a time (`3b06268` the Open in Services button, `.flow-groups` with a hand-summed `calc`), while the level itself only indents its header (`.internals-body > .section > .section-header`). Every new child type breaks again. This change fixes the level once and guards it with tests.

Roadmap feature id: `hierarchy-indent` (roadmap "Next: round 16", item 0, built first).
Dependencies: none.

## What Changes

- One rule per nesting level: a nested section indents its header and its body by the same `--space-4` (design-constraints "nested content indented `--space-4` per level").
- Per-child compensations that would then double the indent are removed or reduced to their own offset.
- Audit of every nested hierarchy on both surfaces, narrow and wide, Aurelia 2 and Aurelia 1; each mismatch is fixed by the same rule and listed in `design.md`.
- Layout tests (real DevTools e2e) that measure child rows against their group header, so the bug cannot come back.

Aurelia 1: same layout; the v1 fixture is part of the audit and the e2e.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Nested rows start under their group header", "One indent rule per nesting level", "One indent step per property depth".
- `devtools-panel`: ADDED "Detail sections keep the inspector's indent".

## Impact

`src/sidebar/sidebar-app.css` (section and Internals rules, the compensations), possibly `src/sidebar/components/inspector-view.html` (class names only), the panel tab CSS files that style detail sections (`src/panel/tabs/*.css`), `e2e/tests/inspector-devtools.spec.ts`, the panel tab e2e files with nested sections, `e2e/docs/screenshots.spec.ts` output (inspector screenshots regenerated). No visible text changes; user guide text unchanged, Antora images regenerated.
