## Why
Memory shows an empty section with a text before anything is recorded, and the Profiler toolbar holds buttons that are rarely used. Feature: rulings 4, 6, 13, 20 and 25, round 95 item 5. Depends on: `round-94-followups` (saved profile helper).

## What Changes
- Memory: "Where objects are created" shows only while recording or finishing, with a result or with a message.
- Memory: the empty text ends with "To find what leaks, use Check for leaks."
- Profiler: Save, Load and Compare always in More actions; plain buttons while only a file is open.
- Profiler: zoom in and out as icons with tooltips, as in the graph.
- Profiler: "All activities" only from two activities on.

Aurelia 1 and 2 alike.

## Capabilities
### Modified Capabilities
- `memory-tab`, `profiler-tab-ui`.

## Impact
`memory-tab.*`, `profiler-tab.*`, `profiler-waterfall.html`, their styles. 0 hook bytes.
