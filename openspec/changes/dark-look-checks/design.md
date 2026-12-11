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

To be filled by the build: each pair's ratio before and after, the token values changed, the two image paths.
