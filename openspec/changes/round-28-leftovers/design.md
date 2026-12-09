# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). Round 28 status line in `docs/team/roadmap.md`. The Star button (`inspector-view.html:10-16`) is an `.icon-btn.star-btn` inside `.component-title` (`inspector-header.css:17-22`, `display: flex; align-items: baseline`); `.star-btn` has `align-self: center` and the UI font size (:33-36); `.icon-btn` (`base.css:234`) gives it padding and a minimum box. The Computed section's setter rows embed a `property-list` (`inspector-internals.css` `.computed-row.setter` :32-50) whose first row hides its disclosure spacer (`13be435`); the object-valued `contact` row (round 27 D5) shows a disclosure, leaf getter rows show none.

## Decisions

**D1 Header height (a).** Geometry e2e in real DevTools, panel and Elements pane, both fixtures: select `user-card`; `.component-title`'s height is at most its height with the button hidden + 0.5 px (the name and kind fonts already make the line 1 px taller than the name box). Fails on HEAD (20 px against 17.19 px). Built: `margin-block: -2px` on `.star-btn`, so the 20 px button takes 16 px of line and keeps its full hit area and ring. The fix is CSS in `inspector-header.css` only: the button takes no more block size than the title line (for example `padding-block: 0`, `line-height: 1` and a block size equal to the line), keeping its inline padding, its focus ring (`:focus-visible` outline, not clipped by the header) and a hit area at least as wide as the other header icon buttons. No markup change.

**D2 One column for Computed names (b).** Geometry e2e on both fixtures: in the Computed section of `user-card`, the left edge of `contact`'s name box equals the left edge of a leaf getter row's name box within 1 px; the round 27 "Children one step in" check stays green. The rule is the property list's: a leaf row keeps an empty disclosure-width gutter, an expandable row draws its disclosure there, so names line up. The fix is in `inspector-internals.css` only (give leaf Computed rows the gutter, or pull the setter row's disclosure into it, whichever keeps the 12px child step). Built: plain Computed rows get the 16 px gutter (12 px disclosure + 4 px gap) in their left padding and the setter row's top spacer is no longer hidden.

**D3 Elements-pane Star (c).** Real DevTools, both fixtures: `inspectInElements` on the first `user-card`, press the pane's Star button (`aria-pressed` turns true), open the panel and search `is:starred`: only `user-card` rows and their ancestors are shown. Stars are per origin in the extension's local storage, shared by panel and pane; every real-DevTools test runs in a fresh temporary profile, so no unstar step is needed.

**D4 Aurelia 1 Parent.of (d).** The v1 fixture's `service-scope` adds `Parent.of(EventAggregator)` as a fourth `inject` entry (an unused constructor argument; its comment says why). The e2e selects `service-scope` on the v1 fixture, opens Dependency injection and reads the `Parent.of(EventAggregator)` row: its line says the value comes from the parent container (Root), not from `service-scope`'s own registration. Three times. The first task greps the e2e suite for `service-scope` dependency counts or row lists that the extra row moves (`inspector-devtools.spec.ts` "Aurelia 1 aggregator", `aurelia1-devtools.spec.ts`).

**D5 Classified, not built.** Aurelia 1 `<require as>` names: unit-pinned edge of a rare registration, no user-visible gap: backlog notes row. A real switch of DevTools to the Aurelia tab: headless Chrome ignores `panel.show()`, so it cannot be asserted headless: backlog notes row. The 8-minute soak: a QA procedure; the round 29 QA runs `SOAK_MINUTES=10` in the background. `save-page-and-ide-refusal`: stays Waiting 1.

## Risks

A CSS change in the shared header and Computed styles moves docs screenshots: only the ones showing the inspector header or Computed are retaken. The extra v1 dependency row moves any e2e that lists `service-scope`'s rows: D4's grep finds them first.
