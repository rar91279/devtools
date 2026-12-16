## Why

Round 52 QA did not pass (`qa52.txt`). One defect is open and comes first in round 53 (roadmap "Next: round 53", the only change). Feature id: `services-tab` (round 52 `round-52-backlog`, UX 13, archived on 2026-12-16); no dependency.

- R52-1: the stacked Services container tree is sometimes measured while it is still empty. `split-pane` `fitStartChanged` queues `measureStart` when `containers.length` changes or the pane switches to stacked, but the tree view renders its rows later, so `fitPx` is 4 px and the start part falls back to `min-start` (60 px) for a tree of 84 px (4 rows). The last row is cut and the tree scrolls until the container count changes. Aurelia 1 and Aurelia 2 (`services.png` showed it too). Failing e2e: `aurelia1-devtools` "Services shows the v1 registrations…", 1 of 3 and 3 of 6 runs (`offFit` 24).

Decision: delete the fit, do not repair it (design D1). It gained about two rows in a narrow panel, cost a forced layout per measure, and a repair needs a second observer on the start content to know when the rows exist. One drag of the divider gives the same height and is stored per pane.

## What Changes

- `split-pane` loses the `fit-start` bindable and its measuring (`fitPx`, `isFitting`, `measureStart`, the `splitEl`/`startEl` refs, the re-measure on the switch to stacked). The stacked Services container tree takes the stored ratio, or the default stacked share (40 %), as every other split pane does.
- The `Container tree fits its rows` requirement is removed; the user guide and the Antora Services page drop the sentence about it.
- Aurelia 1: same as Aurelia 2 (shared component).

Left out: a CSS-only fit (`fit-content()` grid track): the start content fills its part, so the track has no natural height to fit without changing every split pane's layout.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `services-tab`: the container tree fit is removed.

## Impact

`src/sidebar/components/split-pane.ts|html`, `src/panel/tabs/services-tab.html`, `tests/split-pane.spec.ts` (the `fit-start` describe block goes), `e2e/tests/aurelia1-devtools.spec.ts` (the `treeFit` poll goes), `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/services.adoc`. No hook, `types.ts`, pre-hook or manifest change. Net code removed.
