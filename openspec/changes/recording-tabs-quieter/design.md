## Context
Rulings in `docs/team/roadmap.md`; not reopened here. At HEAD the Profiler already has the More actions menu, below 840 px with a profile and 400 px without; "Fit" is already disabled at full view, so only the two zoom buttons change.

## Verify first
- "Check for leaks" is offered on both versions (spec `leak-check`, template); the main spec "Memory toolbar" still says Aurelia 2 only and is corrected here.
- The Profiler shown for a file only (`fileOnly`) has no menu: there Load, Compare and Close profile stay buttons (user decision, ruling 6).

## Decisions
- **4** The section is there while `recordingCreations` or `finishingCreations`, with `creations`, or with a `creationsMessage`; so "Recording stopped: page reloaded" keeps its place. The explaining text goes; the button's title says it: "Record where components, views, bindings and subscriptions are created. Slows the page until Stop. (Ctrl+E)". Clear removes the section. The hint at Chrome's Memory panel for the whole heap moves to the docs page, where it already stands or is added.
- **6** One set of entries, in the menu, at every width; the toolbar buttons and the two container rules that swapped them go. Order Save, Load, Compare…; Save and Compare only with a profile; Load and Compare `aria-disabled` while recording. The palette keeps its entries.
- **13** `aria-label` "Zoom in" and "Zoom out", the titles as today with keys and wheel. "Fit" keeps its word.
- **20** With one activity it is selected and "All activities" is not there. Whatever selected "All activities" before (Compare, a loaded file) falls back to that activity.
- **25** The button stays the last one of the toolbar.

## Answers that must stay
What does Record creations do and cost: its title. Where is Save: the menu, the palette. What leaks: the sentence and the button.

## Noise review
Gone: one empty section with three sentences, three buttons, two words, one list entry. New: one sentence in an empty state.
