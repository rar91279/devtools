## Context
The reference is `docs/team/prototypes/reactivity-graph-look.html` (UX expert, commit a583cd62): user-card selected and at rest, a chain of eight getters, all box states, light and dark. Not mocked: narrow layout, forced colours, arrow keys, zoom. The file is deleted now that the look is built; `docs/` is not copied into `dist/`.

## Verify first
- Contrast of muted text on `--graph-surface` and of each role colour, light and dark: 4.5:1 for text, 3:1 for dots and lines.
- Opening time for 150 and 300 boxes must not be worse than in round 93 (27 to 29 ms and 38 to 53 ms). Developers measure layout in Bun; QA measures the panel.

## Decisions
| Part | Value |
|---|---|
| Box | radius `--graph-radius` 6 px; width 144, 184, 224 or 264, the smallest that fits; height 32, 48 or 64; fill `--graph-surface` (light #ffffff, dark #292a2d); border 1 px, 55 % of the role colour |
| Lines | dot, name (600) and kind word (11 px, muted); value at `--size-code` in the property row's syntax colour, for a source the binding, for a page part the target; a reason in `--warn`, one line |
| Roles | source `--wf-request`; bindable and property `--text-muted`; getter, callback, watcher `--wf-template`; page part, controller, child `--wf-navigation` |
| Arrows | 1.25 px, `--text-faint` at 80 % (70 % is 2.8:1 in light); head 6 px; column gap 56, row gap 16, part gap 32 |
| Selected | 2 px `--accent` border, no fill (muted text on the fill falls to 4.15:1 in dark); focus a solid 2 px ring 3 px outside |
| Opening | 100 %, or the fitted zoom when that is 91 % or more (at 85 % the 11 px texts would be 9.4 px, below the 10 px rule); top left with 24 px margin; a chain with its property in the left third |
| Details | 260 px, hidden until a click or Enter; a click on the empty canvas or Enter on the same box closes it, because the keyboard cannot reach the canvas; below 720 px at the bottom, at most 40 % high |
| Motion | opacity 120 ms, moves 160 ms; none with reduced motion |

Where the experts differ:

| Point | UX | DevEx | Decision |
|---|---|---|---|
| Colours | four roles | three groups, neutral border | UX: "where does it come from" needs the source apart from own properties, and the user liked thin coloured borders per kind |
| Smallest opening zoom | 100 % (85 % fitted, built as 91 %) | 75 % | UX: at 75 % the text is 9 px. The user allowed 100 % |
| `toView` | on the lit chain | never drawn | UX: nothing is lost and the idle graph is calm. It stays in details and accessible name |
| Column gap | 56 | 40 without a word | UX: 56 saves about as much, with one grid |
| Page part | tag, then target | target first | UX as in the mock: both have their own line, so nothing is cut |
| Reason | third line | dot on line 1 | UX: words, not a second dot |
| Help text | canvas tooltip | "?" | neither: the tooltip of the zoom percentage. A canvas tooltip would open whenever the pointer rests |

Both reject frames per component, a filter by kind and coloured arrows, although the Svelte picture has them: this graph shows one component, a frame would enclose foreign boxes, and hiding a kind breaks the chain.

- Hover lights the chain and dims nothing. A selected or focused box dims the rest to 0.4.
- While a box is selected or focused, hover lights a second chain and leaves the dimming as it is, so nothing flashes.
- The parts of one stack share their columns, so a column starts on one line in the whole stack.
- Kinds are told apart by the word, so forced colours need no shapes.
- The kind word of a template controller is "controller" in the box and "template controller" in the details.
- design-constraints.md gets the rule: "Graphs: one box shape, radius `--graph-radius`, a dot and a word per kind, at most four role colours, magenta only for selection, focus and the lit chain, open at 100 %, details after a click, text never below 10 px on opening."

Kept, with a test each: whole component and chain, live refresh with stable boxes, focus and zoom, arrow keys, Escape, chain highlight, names, values, reasons, 300 box limit, hidden secrets, forced colours, reduced motion.

## Risks
- Fixed widths cut long names earlier: the full name is in the tooltip, details and accessible name.
- "A value wider than its box makes a new layout" now happens only when the next width step is needed.
