## Context

HEAD `68446a5e`. The data is `DataFlowSnapshot` (`src/shared/types.ts`); no contract change. `bun run lint` covers `src` and `e2e` only (`eslint src e2e`, `htmlhint src`), and Vite copies nothing from `docs`, so the page is neither linted nor shipped.

What the earlier graph teaches: it already was SVG with one tab stop and arrow keys, but it lived in the inspector column (hidden below 480 px), showed only what reads what, labelled nodes with codes such as `initials ${}`, and made new SVG nodes on every refresh. Its pure `layoutGraph` (`git show 3d8bfc26^:src/sidebar/reactivity-graph.ts`) measured 0.03 ms for 20 nodes and 0.1 ms for 120. The real limit is height: 26 px per row.

## Real data

Serve `e2e/fixtures/aurelia-app/dist` with a small static server on a free port, open it headless, evaluate `dist/build/hook.js`, wait 300 ms, and call `getDataFlow(id)` with the `customElementInfo.instanceId` of each `getComponentTree()` node. The planner did this on 2026-12-23: app 21 rows, counter 4, user-card 5. `getDataFlow` holds no current values; take them from the component info. This is a script outside the e2e suite, not a Playwright test run. Paste the JSON into the page and name the date and build. The larger example is made up; label it as such in the page.

## Decisions

**D1 Page.** One HTML file, inline CSS and script, no network, no dependency. Colours copied from `src/sidebar/tokens.css`. Light, dark and "follow system" as a control of the prototype only; the extension has no theme setting.

**D2 Entry.** A mock inspector with the Reactivity section and a "Show graph" button in Components-header style in the section's header row, plus the same button inside an open row, which opens the graph on that property's chain.

**D3 Two placements to compare**, switchable: over the whole panel area, and a wide split below the tab. The note says which is better and why.

**D4 Nodes.** Boxes with the property name, the kind in words, the current value cut to one line, and the reason when not observed or dirty-checked. Source, property, getter, callback, page part and child component differ by shape or colour, and always by text. No codes.

**D5 Edges.** Arrows with the binding mode in words. An `if` or `repeat` is drawn as a frame or label around its page parts; the graph does not claim that the `if` reads the value.

**D6 Interaction.** Zoom (buttons, `+`, `-`, Ctrl+wheel), pan (drag, arrow keys on the canvas), Fit (`0`). Hover or focus highlights everything a node reaches and everything it comes from, not only the neighbours, and dims the rest. Click or Enter selects and shows the details. One tab stop, arrow keys between nodes. Escape closes and returns focus to the button. A switch between "Whole component" and "Chain of <property>".

**D7 Accessible.** Each node has a name such as "doubled, getter, value 84, comes from value, goes to span title". The rows stay the text alternative. `prefers-reduced-motion` turns off transitions.

**D8 The note answers:** lines and UI bytes of the real thing (measured from the prototype's minified script, named as an estimate); hook bytes for binding ids on downstream hops, for the `if` edge and for values; how it opens from the Elements and Sources panes, where there is no room for a big view; when a graph beats the indented rows and when it does not, on app, counter, user-card and the large example; what is open; a recommendation.

## Verify first

1. Re-measure `layoutGraph` with the four data sets, and count crossings and the height at 100 %.
2. Check that `dist/` has no file from `docs/team` after `bun run build`.

## Risks

A nice prototype can sell a feature that helps on few components. The note must show app (21 rows, mostly separate pieces) as honestly as the merging example.

## Results (2026-12-23)

- Verify 1: the measurements are in `docs/team/reactivity-graph-exploration.md`. The old `layoutGraph` was not reused: its long arrows run through boxes (15 on the large example). The new layout gives each long arrow its own lane and packs separate pieces side by side.
- Verify 2: `dist/` has no file from `docs/team`; a unit test in `tests/release-files.spec.ts` checks it.
- D4 and D5: binding modes read `toView` and `twoWay`, the words the rows use. An `if` or `repeat` with steps inside is a line on their boxes; one without is its own box.
- D5, `fromView`: the arrow points at the property, also for `then` and `catch`, which the rows list under "Goes to".
- D6: arrow keys move the graph when the canvas itself has the focus, and with Shift from a box. The scope switch is one list: "Whole component" and "Chain of <property>".
- The graph opens at 75 % or more, because smaller text is hard to read; Fit shows all of it.
