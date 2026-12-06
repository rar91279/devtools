# Design

## Context

- `getReactivity(componentId)` returns `ReactivitySnapshot { nodes: ReactivityNode[] }`; each node is an own key, a getter (`isGetter`) or a foreign path (`foreign: { path, classHint }`), with `reads` and `usedBy` entries (`kind`: a binding type, `watch`, `get`, `this`, `foreign`; `bindingId` for bindings; `key` for getters and own keys). See `docs/team/aurelia-capabilities.md` §13.2.
- The section already loads and refreshes this data (on `property-changed` push or poll) and implements open: `openReactivity(id)` jumps to a Template binding or focuses a key's row.
- The inspector is shared by the panel and the Elements pane; layout breakpoints are container queries (CLAUDE.md).

## Goals / Non-Goals

**Goals:** one glance shows chains (property -> getter -> binding), with the same open behaviour as the list, keyboard and screen-reader usable, readable in both themes.

**Non-Goals:** zoom/pan, other components, force layout, animation, export, narrow widths.

## Decisions

**D1 Graph model** (`buildGraph(snapshot)` in `src/sidebar/reactivity-graph.ts`). Vertices: every snapshot node (id `n:<key>`), and every distinct reader entry that is not itself a node (bindings `b:<bindingId>`, watchers `w:<label>`). Edges: for each node, each `usedBy` entry gives `node -> reader`; each `reads` entry of a getter gives `read key -> getter`. Duplicates (the same pair from both sides) are merged.

**D2 Layered layout** (`layoutGraph(graph, measure)`):
- Column: non-getter nodes and foreign paths in column 0; a getter in column 1 + the longest chain of getters it reads (DFS with a visited set, so a cycle cannot loop; a back edge is drawn but ignored for depth); readers in the last column.
- Order within a column: column 0 alphabetical; each later column sorted by the mean row of its sources (barycenter), then one backward pass re-sorting column 0 by the mean row of its targets. Two passes only; no crossing minimisation beyond that.
- Sizes: node height = `--row`; width = label length × the code font's average character width (measured once with a canvas `measureText` on `--font-code`/`--size-code`), clamped to 60..180 px, longer labels ellipsized with the full label in `<title>`. Column gap 48 px, row gap 6 px.
- Edges: cubic Bézier from the source's right middle to the target's left middle.
- Pure function: no DOM except the injected `measure`; unit-tested with a fixed measure.

**D3 Rendering.** Aurelia `repeat` over the layout's nodes and edges inside one `<svg>` with `viewBox` = layout size, in a container with `overflow: auto` (the graph scrolls; it never shrinks text). Node shapes: own key = rectangle; getter = rectangle with the `get` badge text; foreign = dashed rectangle; binding = rounded rectangle with the Template kind word; watch = rounded rectangle with `watch`. Colours: `--bg-inset` fill, `--divider` stroke and edges, `--accent` for the highlighted node and edges, `--text-faint` for dimmed text (opacity dimming only for edges, never below the token contrast for text). Forced colors: strokes use `CanvasText`, highlight uses `Highlight`.

**D4 Interaction.** Hover or focus sets `activeId`; nodes and edges compare against a precomputed neighbour map keyed by id (`related[node.id]`) so the template observes plain keyed lookups (CLAUDE.md observation rule). Click, Enter or Space selects (`selectedId`, `aria-current`, since `role="button"` has no `aria-selected`), double click and Alt+Enter call the existing `openReactivity` with the same id the list row would use.

**D5 Keyboard and ARIA.** The SVG has `role="group"` and `aria-label="Reactive dependencies graph"`; each node is a nested `<svg role="button" tabindex>` positioned with `x`/`y` (Aurelia cannot bind `transform` on a `<g>`: the SVG DOM property is read-only) with roving tabindex and an accessible name built from the list's spoken words ("initials, getter, 1 read, 1 used by"; "binding ${initials}, text"). Up/Down: previous/next node in the column; Right: first target (by row); Left: first source; Home/End: first/last node. Openable nodes carry `aria-keyshortcuts="Alt+Enter"`.

**D6 Switch and width.** Buttons "List" and "Graph" (`aria-pressed`) in the section body above the content. A container query hides the switch and forces the list below 480 px inspector width (checked in e2e on the 220 px sidebar; happy-dom has no container queries). Opening a property or getter vertex shows the list for that open without storing the choice. The choice is stored with the existing pref helpers under `au-devtools.reactivity.view` (`list` | `graph`, try/catch around storage).

**D7 Cap.** More than 120 vertices: no layout runs; the text "Too many dependencies to draw (<n>). Use the list." and a "Show list" text button (switches the view and stores it).

**D8 Refresh.** The graph re-lays out only when the snapshot changes (same trigger as the list). Selection and focus survive a refresh by vertex id; a vanished focused vertex moves focus to the first vertex.

## Data flow

Page hook `getReactivity` (unchanged) -> debug host (unchanged) -> `inspector-view` -> `buildGraph` -> `layoutGraph` -> SVG.

## Aurelia 1 vs 2

Aurelia 2 only, inherited from the section; on Aurelia 1 the section shows its existing unavailable text and no switch.

## Performance budget

| Item | Budget | Check |
|---|---|---|
| Layout of 120 vertices | ≤ 10 ms (CI bound 50 ms) | unit timing |
| Re-layout | only on a new snapshot, never on hover | unit counter |
| SVG elements | ≤ 3 per vertex + 1 per edge | unit on the layout output |

## Risks / Trade-offs

- [Dense components produce crossing edges] -> barycenter ordering plus the cap; the list stays one click away.
- [Getter reads reflect the last evaluation] -> same text as the list ("Dependencies as of the last evaluation" title on the section header).
- [Canvas text measuring differs from SVG rendering] -> clamp widths and ellipsize; the full label is in `<title>` and the accessible name.

## Open Questions

None.
