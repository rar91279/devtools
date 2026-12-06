## Why

The user asks for "proper, consistent spacing that reflects hierarchy across the panel and the Elements pane". Margins and paddings are ad-hoc px values spread over `sidebar-app.css` and the tab CSS files (about 190 declarations), so nested content does not read as grouped and siblings are unevenly spaced.

Roadmap feature id: `spacing-scale` (roadmap "Next: round 12", item 6; architecture §18 R12-6).
Dependencies: items 1-5 (it restyles their UI and regenerates all screenshots last).

## What Changes

- Spacing tokens `--space-1` to `--space-5` in `src/sidebar/tokens.css`.
- Spacing rules by level in `design-constraints.md` §4 (added in the round 12 plan).
- Every margin, padding and gap in the extension CSS uses a token or 0.
- A unit test fails on raw px spacing outside `tokens.css`.
- All screenshots regenerated.

Aurelia 1: same CSS.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-theme`: ADDED "Spacing scale", "Spacing reflects hierarchy".

## Impact

`src/sidebar/tokens.css`, `src/sidebar/sidebar-app.css`, `src/panel/tabs/*.css`, `src/sidebar/components/*.css`, `src/panel/*.css`, popups CSS if any; new unit test `tests/spacing.spec.ts`; `docs/antora` screenshots via `e2e/docs/screenshots.spec.ts`; user guide images.
