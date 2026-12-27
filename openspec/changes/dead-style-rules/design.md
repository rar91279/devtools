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
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
