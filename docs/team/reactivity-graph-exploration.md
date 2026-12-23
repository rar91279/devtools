# Reactivity graph in a big view: exploration

> **Decided: built.** On 2026-12-23 the user wrote "build graph as prototype shows", against the recommendation below. Round 93 built it (OpenSpec change `reactivity-graph`, code in `src/panel/reactivity-graph/`) and deleted the prototype. The rest of this note is the state of round 92.

Round 92, OpenSpec change `reactivity-graph-prototype`, 2026-12-23. No product code.

Try it: `git show d4eeac95:docs/team/prototypes/reactivity-graph.html > graph.html`, then open the file in Chrome. It is one file and loads nothing from the network. Pick a component on the left, then "Show graph" in the Reactivity header or inside an open row. Placement, panel size and theme are at the top.

## Recommendation

**Do not build it yet. Try the new indented rows on your own components first.** If you then still want the picture, build the version over the whole panel, opened on one property's chain.

- On the test app the graph adds little. None of the 17 custom elements on its start page has a getter that reads another getter, or a getter that reads two values. `app` is 21 separate small pieces.
- It helps where getters merge. In the made-up `order-editor`, the row of `total` needs 23 lines and says "shown above" 4 times; the graph shows the same in 20 boxes, each once.
- A quick test for a real app: open the Reactivity row of the most calculated getter. Two or more "shown above" mean the graph would show that better. None means the row is enough.

## What the prototype shows

| Component | Data | Boxes | Arrows | Separate pieces | Size at 100 % |
|---|---|---|---|---|---|
| counter | real | 12 | 9 | 3 | 779 × 473 |
| user-card | real | 14 | 13 | 1 | 1128 × 266 |
| app | real | 47 | 26 | 21 | 1010 × 1012 |
| order-editor | made up | 40 | 41 | 3 | 1922 × 898 |

The real data was read on 2026-12-23 with `getDataFlow()` of `dist/build/hook.js` in `e2e/fixtures/aurelia-app`; the values come from the component info. The rows in the prototype run the real code of `src/sidebar/flow-chains.ts`.

Compared with the graph removed in 3d8bfc26:

- Boxes say their kind in words, the current value and the reason when a property is not observed. No codes such as `initials ${}`, and no legend to learn.
- Pointing at a box highlights everything it comes from and everything it reaches, not only its neighbours.
- It covers sources, callbacks, page parts and child properties, not only what reads what.

## Which placement

**Over the whole panel is better.** The limit is space, and text gets hard to read below about 75 %.

| Zoom needed to see all of it, over the whole panel | window 1376 × 811 | docked below, 1200 × 380 | docked right, 520 × 760 |
|---|---|---|---|
| counter | 100 % | 68 % | 62 % |
| user-card | 98 % | 82 % | 43 % |
| app | 74 % | 46 % | 47 % |
| order-editor | 57 % | 36 % | 25 % |

The split has one advantage: the rows stay visible, and selecting a box opens its row. But it leaves the graph about half the height, and docked below that leaves 172 px for it. The view over the panel has "Show row" instead.

Even over the whole panel, a large component does not fit. The graph therefore opens at 75 % or more and is moved by dragging; "Fit" shows all of it. One property's chain is much smaller: at most 20 boxes and 350 px high in `order-editor`, but up to 1970 px wide.

## Graph or rows

| Question | Better |
|---|---|
| Why does this property not update? | Rows: the reason is on the line, with links |
| What changes if I edit this, with 1 to 10 steps? | Rows: `value` of counter is 7 lines |
| Which inputs meet in this getter, and by which paths? | Graph |
| How is the whole component wired? | Graph for merging getters, neither for `app` |
| Elements pane, 280 px | Rows |

## What the real thing would cost

Estimates from the prototype's code, minified. A version written as Aurelia components will differ.

| Part | Lines | Bytes |
|---|---|---|
| Graph model from the snapshot | 92 | 2,900 |
| Layout | 188 | 4,600 |
| View, camera, keyboard, details | 339 | 13,000 |
| Template and CSS | 77 | 4,700 |
| **Together** | **about 700, plus tests** | **about 25,000 UI bytes** |

The earlier graph was about 530 lines with its CSS. Nothing is needed in the hook to build what the prototype shows. Three things would improve the data (sketches minified, not built; `hook.js` has 4,366 bytes left):

| Hook addition | Why | Bytes |
|---|---|---|
| An id per binding on "Goes to" hops | Two elements with the same tag, target and expression are one box today when two properties lead to them | about 110 |
| A mark when an `if` or `repeat` reads the value itself | See below | about 50 |
| Current values of sources and page parts | Only the component's own values are known today | about 320 |

**The `if` arrow.** Today an `if` with other steps inside it does not say whether it reads the value itself. The prototype shows it as a line on those boxes ("inside if discount > 0") and draws no arrow to it. An `if` with nothing inside is only in the data when it does read the value, so it gets a box and an arrow (`hopsIn` in `src/hook/reactivity.ts` drops the others).

**Layout time.** 0.1 to 0.7 ms for these graphs, without drawing. The old `layoutGraph` takes 0.03 to 0.05 ms, but on the same data its arrows cross far more often. Its arrows also run through boxes, because it puts every page part in the last column:

| | old crossings | old arrows through a box | new crossings |
|---|---|---|---|
| counter | 2 | 1 | 0 |
| user-card | 21 | 3 | 0 |
| app | 1 | 2 | 0 |
| order-editor | 93 | 15 | 11 |

The old counts use straight lines between boxes, the new ones the routed lines, so read them as a rough comparison. The new layout gives long arrows their own lane, so none runs through a box. That is why it was rewritten and not reused.

## Opening it from the other surfaces

- **Panel:** in place, as in the prototype. A native `<dialog>` with `showModal()` would give the focus trap, Escape and focus return for free.
- **Elements pane:** there is no room for it. "Show graph" would open the Aurelia panel on this component with the graph open, through the message that "Open in Aurelia panel" already sends (`OpenPanelMessage`, plus the property). Closing it leaves the user in the panel, not back in Elements.
- **Sources pane:** leave the button out. Opening the panel would take the user away from the paused code; the rows are there.

## Aurelia 1

The snapshot has the same shape, so the same view would work. Getters have arrows from what `@computedFrom` names; a getter without it is a box marked as dirty-checked with nothing before it. There are no `@watch` boxes.

## Still open

1. Should the header button show for components whose graph is only separate pieces, such as `app`? Suggestion: offer it only inside an open row there.
2. Live values: the prototype shows one moment. The real view would have to keep its boxes, focus and position on every refresh; the old one made new SVG nodes each time.
3. The chain stops at a child component's property, as the rows do. Following it into the child needs that child's snapshot.
4. What a callback writes is not known, so nothing follows a callback.
5. A component with far more than 50 boxes: only one chain at a time, or a limit? Not tried.
6. "Goes to" lists that the hook cuts ("and n more") are not drawn in the prototype.

## Review

- Developer check (2026-12-23, headless Chromium through a one-off script, not the e2e suite): light and dark; all three panel sizes with the view over the panel; the split in the full window and docked below. No overlapping boxes, every box reachable with the arrow keys, focus returns to the button that opened the graph, no console error, and no request besides the file itself.
- QA (2026-12-23, headless Chromium): both themes, both placements and all panel sizes; zoom, pan, Fit, keyboard and focus return work. One defect, fixed afterwards: after a click on plain text of the view (the title or the details), the focus is lost and Escape no longer closes it until a control or box has the focus again.
- UX and DevEx review (2026-12-23, headless): agrees with the recommendation, do not build it yet. For merging getters it beats the rows, the test components rarely need that. If it is built: only the chain of one property, no header button and no whole component; open at 100 % centred on the property (75 % makes the text 8 to 9 px); a native `<dialog>`; kinds by word and shape, not by five colours; details column only after a click.
- The user's decision (2026-12-23): build it as the prototype shows. Where this review differs from the prototype, the prototype won.
