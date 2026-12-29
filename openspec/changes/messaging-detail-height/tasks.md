## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the unit scenarios and the keys.
- [x] 1.3 The two least sizes for the stacked layout.
- [x] 1.4 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.5 Docs in sync: `design-constraints.md`, one line; one line in `CHANGELOG.md`.
- [x] 1.6 Set the row in `docs/team/backlog.md` to its new state.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] each tab with a split at 299 x 400 px and at 1,280 x 800 px; screenshots only if a picture of the guide changes.
- [x] 2.2 [e2e] write the measured heights of `.services-options` at 299 x 400 px and 299 x 500 px, by default and at End, into Results.

## Results

Verify first:

1. True. A height of 246 px with a least start of 220 px gives 220 px for the list and 26 px for the detail with its separator, at every key.
2. True. Both come from `minNow` and `maxStart`, so they follow.
3. The requirement holds: before the first measure the start size is still `stackedStart`, else `minStart`. Without a `stackedStart` the first measure already changed the size, side by side to the ratio and stacked in a higher panel to 40 %; in a low panel it now does so too. Before the measure the split does not know whether it is stacked, so nothing was built for it.
4. No share. Below 192 px the start pane keeps 96 px and the detail gets the rest, as decided.
5. No tab gives a pane of a split a `min-height` above 0; `.split-start` and `.split-end` scroll.

Built:

- `least` in `split-pane.ts` limits both least sizes to 96 px when stacked.
- The 5 px of the separator belong to the end pane, as side by side: at End it shows 91 px. In 246 px the detail starts with 143 px.
- Services has two lists in its start pane, in a split of their own (60 and 80 px). With the 96 px rule alone that pane opened with 98 px in a split 246 px high, and the service list had no room for a row. So `stacked-least="240"` on the outer split of Services lets it open with 240 px again, or with what the detail leaves; Home and dragging still go down to 96 px.

Height of the service list, worked out from the code (search row 26 px, separator 5 px, column head 20 px, tree at 60 px or 35 %), not measured in a browser:

| Split of Services | Start pane, 96 px rule alone | Service list | Start pane now | Service list now |
|---|---|---|---|---|
| 246 px high | 98 px | 0 px | 150 px | about 39 px, one full row |
| 346 px high | 138 px | about 27 px | 240 px | about 114 px |

At Home in a low split the service list still shows no row; that is what the user chose with the key.

One old unit expectation changed: End in a stacked split of 800 px stores 0.88, before 0.7.

Bytes: no hook byte. `hook.js` 259,881 (119 left), `hook-plugins.js` 19,951 (49), `hook-agents.js` 29,953 (47), `prehook.js` 3,702 (394).

E2E, added and not run: "Low and narrow: at 299 x 400 px ..." in `messaging-panel.spec.ts`. The split is the same component on Aurelia 1, so it runs on one fixture. "Low and narrow: at 299 px a service row shows ..." in `services.spec.ts` measures the service list at 299 x 400 px and 299 x 500 px and writes the heights into the report as annotations.

The guide needed no change: it names no least size.

QA, height of `.services-options`, measured in Chrome, the same on Windows and Linux:

| Panel | By default | At End |
|---|---|---|
| 299 x 400 px | 114 px | 124 px |
| 299 x 500 px | 114 px | 221 px |
