## Context
"Row counts in words" and "Section count slots" already ask for most of it.

## Verify first
- Contrast of a pressed chip in both themes and in high contrast (WCAG AA).
- Which counts at zero say something: "none" on a closed section does.

## Decisions
- A number 0 is never shown beside a title. The word "none" of a section that has nothing to open stays, and so do 0 in a table cell and "0 of 12" in the search row.
- A chip with nothing to show stays dimmed and has no number.
- Pressed chips use the colours of a pressed button.

## Risks
- Five pressed layer chips in the Timeline are five pink chips. A pressed button takes the accent as a light background (`--bg-selected`) and keeps the normal text colour; chips do the same, so the row stays readable.

## Results
**Verify first**
- Contrast, worked out from the tokens and kept by `tests/tokens.spec.ts`: the text of a pressed chip is 12.2:1 (light) and 8.6:1 (dark) on the toolbar, and under the mouse 12.7:1 and 9.3:1. The faint text of an empty chip would be 3.8:1 and 3.4:1 on pink, so a pressed empty chip takes a text between muted and normal. The layer colours of the bottom border are at least 3.4:1.
- High contrast: a pressed chip keeps its outline in `Highlight`, as every pressed button; not driven, QA looks at it.
- Zeros that say something: "none" of a closed section, "0 of 2 filled" of Slots, "0 subscribers" of a name in Messaging (it has a word), "0 of 2" of a kind in Memory whose stacks were not kept, and numbers in table columns. These stay. Every other 0 beside a title is gone: i18n Used on page, Services State, Validation Errors, Fields and Rules, the inspector's Reactivity, Lifecycle hooks and Template, and the kinds in Memory.

**Built**
- A pressed `text-btn` turned grey under the mouse, because its hover rule was stronger. It now stays pink, as pressed icon buttons already did.
- The kinds in Memory use the `(n)` of the chips; the rule for a chip without rows is one rule for both.
- The status bar of Overview also says "3 apps in other frames".
- `Stores` stands for one store too: it is the label of a number, like `Components` and `Routes`.

**Bytes**: hook.js 258,939, hook-plugins.js 19,917, hook-agents.js 29,941, prehook.js 3,714 (all unchanged).

**Agents**: nothing changes for them; they get numbers, not these texts.

**Left out**: nothing. The chip "Still activating (2)" already reads that way.
