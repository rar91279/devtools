## Why

User decision of 2026-12-19 (backlog "Round 73"): build the unpicked round 69 UX review rows. Two of them are about the Profiler legend:
- P2. The "Row types" legend mixes toggle chips (`aria-pressed`) with the non-clickable keys "Waiting" and "Reading the body". They sit in one row with no separation, and under 420 px the legend takes three rows.
- P3. The Profiler chips carry a filled colour swatch; the Timeline chips, the same `layer-chip`, mark their layer with a coloured underline. One control, two looks.

Feature id: `profiler-legend-chips` (round 73 item 1). Dependencies: `layer-chip` (devtools-panel "On/off filters as chips", archived). 0 hook bytes.

Aurelia 1: the Profiler shows the same legend on Aurelia 1 (profiler-tab-ui "Aurelia 1"), so both changes apply there unchanged.

## What Changes

- The static keys ("Waiting", "Reading the body") sit after a divider, with no chip border (they have none today; kept).
- Below 420 px tab width the static keys are not shown; the waiting segment of a bar gets the title "Waiting" (the read segment already has "Reading the body"), so the meaning stays on hover.
- The Profiler row-type chips lose the swatch and, while pressed, show the type colour as the chip's bottom border, as the Timeline layer chips do.

## Capabilities

### Modified Capabilities
- `profiler-tab-ui`: legend look and the narrow keys.

## Impact

- `src/panel/tabs/profiler-waterfall.html|css` (no TS change expected).
- Unit: `tests/profiler-tab.spec.ts` (chip has no swatch and a type class; keys after a divider; waiting segment title).
- e2e (written, QA runs): one check in the Profiler e2e that a pressed chip's bottom border colour equals its type colour and that at 400 px no key is shown.
- Docs: `docs/user-guide.md` (Profiler legend), Antora `profiler` (alt text of `profiler.png`, `profiler-narrow.png`, `profiler-request-read.png` if it names a swatch or the key place). Screenshots are QA's run.
