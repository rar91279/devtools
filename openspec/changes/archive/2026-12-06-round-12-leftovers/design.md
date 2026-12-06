# Design

## Context

`timeline-tab.html:111` renders `<button class="link-btn timeline-show-listeners">` directly in the section body; `.link-btn` is only styled inside `.stack-trace`, so it falls back to the browser button look at the pane edge. Raw offsets: `timeline-tab.css` `.timeline-new` `right: 12px; bottom: 8px`, `profiler-waterfall.css` `.wf-bar` `top: 4px; bottom: 4px`, `sidebar-app.css` `.filter-regex` `right: 3px`. `tests/spacing.spec.ts` reads margin, padding, gap and inset only.

## Decisions

**D1 Show subscribers.** Move the button into the first `<p class="timeline-error-links">` as its first child, class `text-btn timeline-show-listeners`, keep `aria-label="Show subscribers of <channel> in Messaging"`; the paragraph shows when any of its buttons shows (`isBusRow || targetName || navigationTarget || profilerTitle`, as a getter `hasMomentLinks`).

**D2 Offsets.** `.timeline-new` `right: var(--space-4); bottom: var(--space-3)`; `.wf-bar` `top: var(--space-2); bottom: var(--space-2)`; `.filter-regex` `right: var(--space-1)`. `.search-clear` keeps `1px` (allowed). `.disclosure::before` keeps its drawn geometry (`left: 4px; top: 2.5px`).

**D3 Check.** The spacing regexp also matches `top|right|bottom|left`. The check tracks the current selector per rule and skips declarations inside `.disclosure::before`, the only named exception (`DRAWN_GLYPHS = ['.disclosure::before']`).

**D4 Narrow Selected row.** Inside `@container (max-width: 479px)` the Selected row lines get `white-space: normal; overflow-wrap: anywhere; text-overflow: clip`; the title with the full text stays.

## Copy

No new words. "Show subscribers" unchanged.

## Risks

`.wf-bar` geometry changes by 0 px (4 px = `--space-2`); `.filter-regex` moves 1 px left. The Timeline screenshot changes.
