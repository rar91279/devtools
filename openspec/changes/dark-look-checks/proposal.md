## Why

The round 29 notes row "dark-theme look of cached rows and pinned Store pills" waited on a person looking at dark DevTools. Its question, whether muted rows and pinned pills are readable, is a contrast question the token test can answer. The token test does not check the pinned Store pill (`--syntax-string` on `--bg-active`), `--syntax-name`, `--text-muted` on the selected and hover backgrounds, or the 0.6-opacity cached controller row; by hand, the dark pinned value is about 4.3:1, under the 4.5:1 rule.

Roadmap feature id: `dark-look-checks` (roadmap "Next: round 33", item 5). Dependencies: none on hook code; it shares `e2e/docs/screenshots.spec.ts` with item 4. Closes the round 29 notes row with its test and two dark images.

## What Changes

- `tests/tokens.spec.ts` checks these pairs in both themes, each at least 4.5:1: `--syntax-string` on `--bg-active` over `--bg`; `--syntax-name` and `--text-muted` on `--bg`; `--text-muted` on `--bg-selected` and `--bg-hover`; the cached controller row's text at `opacity: 0.6` over `--bg`.
- A failing pair is fixed in the dark block of `tokens.css` (same hue, lighter or darker). A failing 0.6-opacity row instead swaps the opacity for `--text-muted` and the italic the tree row already uses. Light values change only if a light pair fails.
- Two dark docs screenshots: Components with cached rows on v2 `?branches`, and Store with a pinned path.

No new token unless no existing one fits, no behaviour change, no own theme setting.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-theme`: ADDED "Syntax, pinned and muted text contrast".

## Impact

`tests/tokens.spec.ts`, `src/sidebar/tokens.css` (dark block), possibly `src/sidebar/styles/inspector-internals.css` (`.controller-row.inactive`), `e2e/docs/screenshots.spec.ts`, two images under `docs/antora/modules/ROOT/images/`, `docs/team/backlog.md` (the row's closing line). `tests/spacing.spec.ts` and `tests/styles.spec.ts` run when CSS changes. No permission, dependency or pre-hook byte; CSS custom property values only.
