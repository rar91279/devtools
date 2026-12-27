## Context
The panel loads the shared styles after the chunks of the tabs, so at equal weight the shared rule wins. The audit measured the running extension.

## Verify first
- Each named rule in the built `panel.css`: which selector wins, with the same weight and order as in the page.
- Rules that lose only in one theme, one width or one state are not dead.

## Decisions
- Delete only, no new rule and no `!important`.
- "Jump to state" stays plain.
- No checking tool. A unit test reads the few selectors of the bars and buttons.

## Risks
- A rule can matter for a state nobody opened; so compare computed styles before and after for every tab, in happy-dom where it can and in QA.

## Results
**Verify first.** A throwaway script put all templates of the panel into one document, matched every rule of the built `panel.css` and took the winner by weight and order. A rule in one state, theme or width counted as dead only when a rule without a condition beats it. The tabs' styles stand first in the built file, then the shared styles, then `panel-app.css`.

| Dead rule | Winner |
|---|---|
| `gap` of `.timeline-toolbar`, `.profiler-toolbar`, `.store-toolbar`, `.messaging-toolbar`, `.i18n-toolbar` | `.pane-toolbar` (`--space-1`) |
| `gap` of the four detail toolbars (Messaging, Resources, Services, Router) | `.pane-toolbar`, then `.pane-toolbar:is(…)` for the columns (`--space-3`) |
| `display` and `align-items` of the same bars, where set | `.pane-toolbar`, same value |
| the row half of `gap` in `.problems-pane .pane-toolbar` | `.pane-toolbar.toolbar-wrap`; it is `column-gap` now |
| `padding` of `.router-detail-toolbar`, `.router-subtabs`, `.messaging-subtabs` | `.pane-toolbar` (`0 --space-2`) |
| `background`, `color`, `border-radius` of `.store-jump`, and its background in forced colours | `.text-btn` |
| `display`, `align-items`, `gap`, `white-space` of `.select-in-components`; `display`, `align-items` of `.timeline-docs` | `.text-btn`, same value |

**Today's look stays.** The same script compared the winning value of every property on every element before and after: no difference among about 54,000 values, with and without the classes that come and go. In forced colours, themes and widths only the one rule of `.store-jump` above went.

**Along with it.** `--on-accent` had no other user, so the token, its test and its half sentence in the contrast requirement went too. `.messaging-actions` shared a rule with the toolbars and keeps its values in its own rule.

**Left.** Dead rules outside bars and buttons are in the backlog. The Profiler's mark a mistake, so deleting them is not the answer: the forced colours of the Profiler's legend and of the band in the Waterfall lose to the normal colours.

**No e2e spec and no CHANGELOG entry**, because nothing a user sees changes.

**Bytes**, all unchanged: hook.js 258,939, hook-plugins.js 19,917, hook-agents.js 29,941, prehook.js 3,714. panel.css 124,343 to 123,578, sidebar.css 51,794 to 51,752.
