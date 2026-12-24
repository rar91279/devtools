## Decisions
1. **One element.** `search-row` holds the field, count, steps, clear, regex toggle and a slot for the pane's own buttons. It gives the input to its owner, so each tab keeps its own debounce, matching and keys; nothing is added per keystroke.
2. **26 px.** The same height as the toolbar or breadcrumb of the pane beside it, so the lines of both panes meet.
3. **"N matches" until the first step, then "k of N".** Before a step no match is the current one. Lists without stepping always say "N matches".
4. **Focus** is a 2 px line on the hairline in the focus colour, an outline in forced colors. An invalid pattern draws the line in the danger colour.
5. **Narrow rows** (under 320 px, with text) hide the slotted buttons and the word "Regex". A pressed *Components only* or *Still activating* stays, the latter as its number "(2)" with name and tooltip unchanged, so nobody searches a reduced tree without seeing it. The hidden buttons (Expand/Collapse all, Clear counts, the Framework chips) return when the text is cleared or the pane is wider; Escape clears it.
6. **Clear text** empties the field and sends the same `input` event as typing. Escape does what it did.

## Every search field
| Place | Before | Now |
|---|---|---|
| Components, Find component | pill in the toolbar | search row, stepping; Components only, Expand/Collapse all, Clear counts as icon buttons and Still activating at its end; the toolbar is gone |
| Services, Filter services | pill in the toolbar | search row, Framework chip at its end; the toolbar is gone |
| Resources, Filter resources | pill in the toolbar | the same |
| Messaging, Filter messages | pill in the toolbar | search row above the list; Pause, Clear, Preserve log stay in the toolbar |
| Messaging, Filter subscribers | pill in the toolbar | search row; the toolbar is gone |
| Store, Filter actions | pill in the toolbar | search row under the toolbar |
| Store, Find in state | pill with a line below | search row with the count; the line stays only for the 200 limit and for no match |
| Router, Find route | pill with buttons beside it | search row, stepping |
| Timeline, Filter events | pill in the toolbar | search row above the list, below the chips |
| Profiler, Filter components | pill in the toolbar | search row above Waterfall and Ranked |
| i18n, Filter keys | pill in the toolbar | search row in the key list; Namespace and Untranslated only stand in the view toolbar |
| Inspector, Filter properties (panel, Elements pane, Sources pane) | pill | search row above the sections |
| Elements pane, Find component | pill in the toolbar | same field, count and focus look inside the one toolbar; keeps its result list |

## Fields that are not a pane's search
| Field | Reason |
|---|---|
| Command palette | pop-up over the panel; keeps its own box |
| Router, Navigate | types a path to go to, does not search |
| Evaluate, watch and property editors, Dispatch and Publish forms | input for a value or an expression |
| Settings: Name pattern, hide-secrets pattern, project root | saved settings, not a search in a list |

## Trade-offs
- Timeline, Store, Messages and Profiler need one line more than before in a wide panel, because their toolbars hold recording actions. In a narrow panel the filter already took a line of its own there.
- The two icon-only buttons in Components lose their words; names and tooltips keep them.
