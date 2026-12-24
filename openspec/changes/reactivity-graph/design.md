## Context
Material: prototype lines 783 to 1084 (`buildModel`, `neighbours`, `reach`, `chainOf`, `layoutPiece`, `route`, `layoutModel`), 1086 to 1604 (measuring, drawing, highlight, details, camera, keyboard) and the CSS in lines 238 to 385. Data: `DataFlowSnapshot` in `src/shared/types.ts:330-415`, read by `SidebarDebugHost` as for the rows. architecture.md section 4: no contract changes and no new `types.ts` type; the graph types stay in the graph module. Sizes at HEAD: `panel.js` 484,518, `panel.css` 105,622, shared chunk 520,231.

Layout time of the prototype code, measured with Bun on generated models (second run): 150 boxes 2 to 5 ms, 300 boxes 4 to 8 ms, 600 boxes 11 to 20 ms. Drawing was not measured. At 300 boxes and three reads per getter the layout counts 4,380 crossings on a surface of 2,820 x 8,779, so such a graph is slow to read before it is slow to compute.

## Verify first
- Move the layout with tests before any view: no two boxes overlap, no arrow crosses a box that is not its end, every edge has a route, same input gives the same output.
- Time layout plus drawing for 150 and 300 boxes in the panel. Lower the limit when opening takes more than 200 ms.
- Check the free tokens in light, dark and forced colours, and that `branch`, `fit`, zoom icons exist in `base.css`.
- Try a dynamic `import()` of the view once. Keep it only when the build needs no manualChunks and `file` names stay stable; otherwise the code is part of `panel.js`.

## Decisions
- The prototype is the reference. Where the UX review of round 92 differs, the prototype wins (user decision); the differences are listed for the user in the roadmap.
- Three build items: (a) pure module, (b) view, (c) opening paths, refresh, limits, docs, removal of the prototype.
- Native `<dialog>` with `showModal()`: focus trap, Escape and inert background come from the browser. It covers the panel (`100%` of the document), not a card.
- `inspector-view` is shared, so it only gets a bindable callback `show-graph` like `show-timeline-row`. It is null in the panes, and without it no button renders. The view is registered only in `src/panel/main.ts` with its own css.
- The graph takes the snapshot the inspector loaded and follows its reloads. It makes no page call of its own. While it is open the section counts as expanded, so refresh keeps working.
- Refresh: compare a structure key (box ids, labels, edges). Same key: only value texts change, no layout and no new nodes. Changed key: new layout, nodes reused by box id, the focused box and the camera stay; a removed focused box hands focus to the nearest box.
- Open on: start zoom `max(0.75, fit)`, zoom range 0.2 to 3, as the prototype.
- Limit: the whole component is drawn up to 300 boxes. Above it the view draws nothing, says "This component has <n> boxes. Pick a property to see its chain." and focuses that choice; a row's button still opens its chain. A chain over 300 boxes is cut at the farthest boxes with "and <n> more".
- Source boxes and page parts take their names from `flow-chains.ts` (`foldRepeats`, `hopText`, `partTitle`, change `reactivity-rows-plainer`): one box "app · users[0].email" for a value read through a repeat, `<div class="user-avatar"> text` for an element.
- `hop.more` and `chain.more` become one box "and <n> more" that is not a link.
- Template controllers with steps inside: an arrow only where the snapshot has the read, never from an `if` to what it contains.
- Hidden values show `[hidden]` as in the rows; box, details and accessible name take the same text.
- Another component selected, reload, component gone: the graph follows the selection; during a reload it dims with the busy bar; when the component is gone it keeps the last graph, says "Component was detached" and stops refreshing.
- Colours per kind as the prototype: source `--wf-request`, bindable and property `--text-muted`, getter `--wf-template`, callback and watcher `--wf-router`, page part `--wf-navigation`, child component `--wf-component`. The shape and the kind word carry the same information, so colour is never the only sign.

## Built: model and layout
- `src/panel/reactivity-graph/graph-model.ts` (`buildGraph(rows, valueOf)`, `neighbours`, `chainOf`) and `graph-layout.ts` (`layoutGraph(model, measure, view)`). No DOM: the view passes its own measuring, and what that returns (such as wrapped lines) stays on the box. The rows come from `FlowChains.rows`, which the inspector already has.
- Differs from the prototype: arrows that close a cycle run around the boxes (the prototype drew them through); a two-way page part also counts as a source, as the rows do since `reactivity-row-reasons`; "and <n> more" boxes; names from `flow-chains.ts`; one-time reasons; a source with two different bindings shows none on its box.
- Box ids leave out the item index, so a moved repeat item keeps its box.
- Test data: `tests/fixtures/data-flow.json`, read on 2026-12-24 with `dist/build/hook.js` from the built fixtures in happy-dom, plus the prototype's made-up order-editor.
- Time in Bun: 300 boxes and 345 arrows in a median of 5 to 6 ms. In the real panel (round 93 QA, headless Chrome) opening takes a median of 27 to 29 ms (longest 48) for 150 boxes and 38 to 53 ms (longest 83) for 300; the limit is 200 ms. With the page changing every 50 ms the panel is never blocked longer than 31 ms (150 boxes) and 59 ms (300 boxes).

## Built: view
- `reactivity-graph.ts|html|css` is the element: dialog, header and details column. `graph-canvas.ts` holds the SVG with camera, pointer, wheel and keys, `graph-drawing.ts` measures and draws boxes and arrows. The SVG is plain DOM, not Aurelia bindings, because of 300 boxes.
- Contract for the opening: `<reactivity-graph if.bind="..." component.bind rows.bind property.bind close.bind show-row.bind select-component.bind>`. `rows` is `FlowChains.rows`, an empty `property` means the whole component. `close` is called once; "Show row" and "Select <component>" call `close` first, then their own callback.
- It draws what it is given when it opens. Following changes of `rows` and `component`, the limit of 300 boxes and the notices are task group 4.
- Focus return is the browser's, from `dialog.close()`; happy-dom does not do it, so only the e2e spec can check it.
- For task group 4: `PanelApp.onKeydown` listens on the window in the capture phase, so Ctrl+K and Alt+[ would still act below the dialog; they need a check for the open graph.
- Differs from the prototype: a hovered box gets a thicker outline instead of a grey fill (the kind word fell to 4.2:1 on the grey); "It is not known whether it reads the value too" replaces "The snapshot does not say ..."; left-out hops are plain text in the details; the binding is part of the accessible name; mode labels are 11 px instead of 10.5.
- Hidden values: the property rows on screen do not hide values (only copies do). The graph does, as its spec asks. The hook sends objects and Maps as preview text, so a matching key in that text hides the whole value, as the agent tools do.
- Values are cut at 300 characters once, before box, tooltip, accessible name and details; the row has the full value.
- Forced colours: system colours per kind on the outline, the kind word in `CanvasText`. The icons of the header keep a system colour too.
- Dynamic import tried once: without manualChunks it gives a chunk of 28,872 bytes and its own css of 4,157. Not kept: it takes 3 % off `panel.js` plus the shared chunk, and opening would need `au-compose`, a waiting state and an error state. The element is registered in `src/panel/main.ts`.
- Bytes: `panel.js` 513,601 (+29,019), `panel.css` 110,009 (+4,156), shared chunk 523,141 (+72), hook 0.

## Noise review
Header button and row button are approved by the user. The row button stands only in an open row. No count, badge or legend outside the view. Suggestions that differ from the prototype are not built.

## Risks
- Components-tab layout and `<dialog>`: the picker overlay and the palette must stay below or be unavailable while the dialog is open.
- Panel closed while the graph is open: the dialog dies with the document, no hook state exists.
- Bytes: `panel.js` may grow by about 25,000. No bar exists for it; the number is reported.

## Built: opening, refresh, limits
- `components-tab` owns the open graph (`graph`: the start property, empty for the whole component, null while closed), so it goes when the tab is unmounted, for example on a page without Aurelia. `if` with `cache: false` gives every opening a fresh view.
- The contract of the view changed: `source` (component and rows in one object, null while nothing new is loaded) replaces `component` and `rows`, so a new component is never drawn with the old rows. New are `notice`, `loading` and `live`.
- `inspector-view` got `graph-open` next to `show-graph`: a collapsed section then loads and refreshes. The page calls are the ones an open section makes.
- Values are watched, so a pushed value shows before the next snapshot, as in the rows.
- Differs from the decision above: a value wider than its box makes a new layout. Cutting it to the old width would have shown "Gr…" for a name typed into an empty field. Boxes only grow this way and shrink with the next change of structure.
- The header button shows only while the section is open, as in the prototype, and not for a component without rows. The palette entry is left out while the component is detached or hidden by a template controller, because nothing can load then.
- Panel and inspector shortcuts (`shortcutsOff`, `graphOpen`) do nothing while the view is open. Escape still stops a running picker first.
- After a reload or a selection of another instance with the same component name, the shown chain stays. Another component starts whole.
- Drawing time: `e2e/tests/reactivity-graph-devtools.spec.ts` opens 150 and 300 boxes five times in real DevTools and logs the median; QA records it here.
- Bytes: `panel.js` 519,573 (+5,972), `panel.css` 110,334 (+325), shared chunk 524,727 (+1,586), hook 0.
