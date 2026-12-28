## Context

`paletteRows()` (`components-tab.ts:1185`) gives the components. The tree leaves the link attributes out already ("Router attributes stay out of the tree"). The decision of the user widens the one of 2026-12-19 by exactly these entries.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. How the tree tells a template controller from a component and an attribute.
2. Contrast of the grey on selected and hovered rows in both themes.
3. Whether the list of services can be read without opening Services, and what it costs: read when the palette opens or at the first letter.
4. What the button of each tab does when recording cannot start (no app, a loaded file).

## Decisions

- The colour changes for the name only; a selected row keeps its accent. No row goes, no badge, no text says that an `if` is false.
- The entry runs the same method as the button and shows the tab. While it records the entry reads `Stop recording the profile` and `Stop recording the Timeline`, as the picker entry follows its state.
- A service entry shows its name and its container and leads to its row in Services. Framework services are found by typing too, after the ones of the app.
- An entry with a flag "only when typed" serves services and link attributes. No other tab action.
- A selection that exists is never replaced by the search. The only match is taken by the step that Enter does, so the count reads "1 of 1" and the same words are announced.
- The only match in another frame waits for Enter: going there builds the other tabs again and would drop what they recorded.
- The palette reads the services once, when it opens; they join the end of the open list, so the active row stays.
- No recording entry while its button is not there: no app, or a loaded Timeline.

## Risks

- Thousands of services: the limit of 50 rows holds.
- Hide values does not matter: only names are shown.
