## Context

HEAD `0ecfd033`. `grep -rn "<a " src --include=*.html`: the only plain text links are the two notice links and the Settings footer links; the Timeline docs link is a `.text-btn` (button look, keeps it). `--accent-text` exists in `src/sidebar/tokens.css` (`:root` `#9a2569`, `:root.dark` `#f09ac9`) and is covered by the WCAG AA token test against `--bg`, `--bg-toolbar` and `--bg-inset`. The "Why?" link sits in `.notice-error .notice-title` (text `--danger`); the not-found notice is in `.notice` (some notices use `--bg-selected`, `base.css:124-125`).

## Verify first

1. Unit, failing first: a style test (pattern of the existing stylesheet tests in `tests/`) asserts that the notice links resolve to `var(--accent-text)` (parse the CSS: a rule whose selector matches `.notice a` and the Settings footer links sets `color: var(--accent-text)`).
2. Check the background behind both links in both themes (`--bg`, `--bg-toolbar`, or `--bg-selected` composited over `--bg`); if a link can sit on `--bg-selected`, compute the contrast of `--accent-text` on it and write it here. Below 4.5:1 means: stop and ask the UX expert (no new token without that).

## Decisions

**D1 One rule.** In `src/sidebar/styles/base.css`: `.notice a[href], .settings-about a { color: var(--accent-text); }`, and the `.settings-about a` rule in `settings-page.css` goes (one place for link colour). No hover change.

**D2 No new token.** `--accent-text` is the link colour in both themes.

**D3 Aurelia 1 parity.** CSS only; the same on both.

## Copy

None.

## Risks

- `:visited` styling: an explicit `color` covers visited links too, so a visited "Troubleshooting" stays magenta (intended, as in the footer).
