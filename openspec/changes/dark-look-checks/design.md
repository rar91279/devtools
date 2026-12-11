# Design

## Context

HEAD `f854b500`. `tests/tokens.spec.ts:33-65` blends `rgba` tokens over `--bg` (`over`, `contrast`) and checks the text tokens on `--bg`, `--bg-toolbar`, `--bg-inset`, plus `--text` and `--accent-text` on `--bg-selected`. Not checked: `--syntax-string` on `--bg-active` (the pinned Store pill, `store-tab.css:127-139`), `--syntax-name` (:155-162), `--text-muted` on the selected and hover backgrounds (`component-tree.css:89-92`), and the cached controller row at `opacity: 0.6` (`inspector-internals.css:355`). Dark values: `--bg-active: rgba(255, 255, 255, 0.14)` (`tokens.css:83`), `--syntax-string: #f28b82` (:100); by hand the pinned pill is about 4.3:1.

## Decisions

**D1 Pairs.** Add to `tokens.spec.ts`, both themes, each at least 4.5:1: `--syntax-string` on `--bg-active` over `--bg`; `--syntax-name` on `--bg`; `--text-muted` on `--bg-selected` and on `--bg-hover`; `--text` at 0.6 opacity over `--bg` (the cached controller row: the text colour blended 60% over the background it sits on).

**D2 Fixes.** A failing pair changes its text token in the dark block only, same hue, lightness moved until the pair passes with a small margin (at least 4.6:1), and every existing pair using that token is re-checked by the same test. A failing 0.6-opacity row drops `opacity` for `color: var(--text-muted)` and the italic the cached tree row already uses. Light values change only if a light pair fails. Recorded default (user 2026-12-11): dark colour fixes in the dark theme only, same hue.

**D3 Screenshots.** Two dark images through `e2e/docs/screenshots.spec.ts`: Components with cached rows on the v2 `?branches` page (Settings › Show hidden (cached) components on), and Store with a pinned path. Images whose token changed are retaken; the rest are reverted as noise. The row's closing line in `backlog.md` names both paths.

## Risks / Trade-offs

- [A dark token change shows wherever the token is used] The docs screenshots of the affected pages are the check.
- [Hand numbers may be off] The unit test is the authority; the hand number only predicts the first failure.

## Results

Failing test first (644a7870), four failures: dark `--syntax-string` on `--bg-active`, dark `--text-muted` on `--bg-selected`, and the cached controller row in both themes.

| Pair | Light | Dark before | Dark after |
| --- | --- | --- | --- |
| `--syntax-string` on `--bg-active` | 4.78 | 4.33 | 4.64 |
| `--syntax-name` on `--bg` | 8.24 | 5.91 | 5.91 |
| `--text-muted` on `--bg-selected` | 5.05 | 4.36 | 4.63 |
| `--text-muted` on `--bg-hover` | 5.29 | 4.80 | 5.10 |
| `--text-muted` on `--bg` / `--bg-toolbar` / `--bg-inset` | unchanged | 6.10 / 5.43 / 5.43 | 6.47 / 5.77 / 5.77 |
| Cached controller row at 0.6 (`--text`, `--syntax-tag`, `--syntax-string`, `--text-faint`) | 4.30, 3.48, 3.06, 2.36 | 5.68, 3.28, 3.30, 2.79 | no opacity; muted italic |

- Dark tokens: `--syntax-string` `#f28b82` to `#f3948b` (hue 4.8 to 5.2, rounding), `--text-muted` `#9aa0a6` to `#9fa5ab` (hue 210). No light value changed.
- The test reads the cached row as rendered: it takes the row's opacity from the shared styles and checks every text colour in the row. At 0.6 the row failed in both themes, so `.controller-row.inactive` now sets `--text-muted` and italic on the head's text, as the cached tree row does, and drops the opacity.
- Images: `docs/antora/modules/ROOT/images/cached-rows-dark.png` and `store-pinned-dark.png` (new); `components-dark.png` retaken for the dark muted text; the light images were reverted as noise.
- `tests/tokens.spec.ts`, `tests/spacing.spec.ts`, `tests/styles.spec.ts`: 71 pass.
