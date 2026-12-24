## Context
Sources: QA's captures (`.playwright-mcp/r94-before-search-*`), the tables of the UX and the DevEx expert. architecture.md section 4: no contract changes.

The hole the user reported (picture 10A5824A) is Components with Track updates on: funnel, an invisible Expand all, Clear counts. 850c1016 had hidden Expand all until hover; cd223d70 shows it always, so the hole is gone. No test covers the case with Track updates on.

## Verify first
- Which handlers the tabs still need after the move: Router steps through matches and leaves History on Ctrl+F; both stay as callbacks.
- Whether Expand all and Collapse all can act while a filter is active. In Components they do. If a tree forces rows open for its matches, make Collapse all close those too.
- Whether `i18nSnapshot` can filter by a regular expression where the filter runs in the page (`hook-plugins.js`). If it needs more than 150 bytes there, leave regex out and write the reason into the spec.

## Decisions
The experts agree on the shared keyboard, one `mark` rule, "Filter state", "Clear text" everywhere, no hidden switches at narrow width, layer chips above the row in the Profiler, and a magnifier in the palette. Where they differ:

| Point | UX | DevEx | Decision |
|---|---|---|---|
| Icon position | 8 px everywhere | on the line of the first thing below | DevEx: 4 px on trees without a header, 8 px where a header or a padded list follows, the disclosure in the inspector. The user asked for "in line with the first column" |
| Expand all while there is text | hide it | keep it | DevEx: nothing jumps, and the user rejected holes and vanishing controls. Only below 320 px it leaves while there is text, at the end of the row |
| Framework in Messaging | stays in the sub-tab bar | into the search row | DevEx: one place in all three tabs. The setting stays shared by both views |
| Services containers with 0 matches | dim | hide | DevEx: a filter hides what does not match. Parents of matches and the selected container stay |
| `@init` while filtering | mute | hide | DevEx: "2 matches" must mean two rows |
| i18n at 280 px | wrap below the sub-tabs | move "Untranslated only" into the search row | DevEx: it is a filter. Locale wraps when it does not fit |

- Narrow (below 320 px, with text): the word "matches" and "Regex" go, the number keeps its full text in the title. A switch is never hidden. The order in which things leave: Expand all, the words, then the count.
- Elements pane: `component-search` renders `search-row` inside. It keeps the drop-down, because the pane has no tree. Escape clears the text, which closes the drop-down.
- Regex stays out of Components (it has `has:` and `file:`), Router, the inspector and state; the reason stands in the spec.
- The extra line in Timeline, Store, Messages and Profiler stays: one place everywhere is worth 26 px.
- "In use" stays the column title.

## Noise review
No new always-visible control. "Components only" gets its words back only where there is room.

## Risks
- Escape is now always handled in the field, so it no longer opens the DevTools drawer from there. That is wanted.
- e2e specs select by the old words; list them in the tasks and update them.
