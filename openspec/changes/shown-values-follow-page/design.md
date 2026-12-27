## Context
Read in code: the hook gives a value the same debug id at every read (`stableIds`), so a second read of a component can be laid over the shown rows. The Map and Set compare already runs once a second while shown and stops when hidden. A fallback poll of 500 ms reads the snapshot of a component without observers. `getComputedProperties` runs only getters Aurelia runs itself; the others come back as pending. So no hook bytes are needed; not built yet.

## Verify first
- Measure before building further: the time of one read in the page and in the panel for 40 properties, for an object with 100,000 entries, for an open list of 1,000 rows, and for a component of the fixture. Table into the Results.
- That a second read of the same component keeps the entries of open rows (`readRoot` drops what the read did not touch).
- That `getPropertySnapshot`, `getComponentByKey` and `getComputedProperties` run no getter shown as `(…)`.

## Decisions
- One timer for all of it. It takes over the Map and Set compare and the 500 ms fallback, so a component is never read twice.
- The next read starts one second after the last answer, never while one is open.
- Over 8 ms in the page: read only the rows in view and the one-line previews; if that is still slow, twice the pause. The numbers decide.
- A field being edited, a pending edit, an open menu and a text selection keep their row. Pushes stay as they are; a late read never rolls back a push.
- A row that did not change keeps its object, so nothing is rendered again; a changed one gets the usual changed mark.
- Hidden inspector, other tab, Settings, a paused page or a component that is gone: no read.

## Risks
- A flood of changed marks for a value that changes all the time, such as a clock. It is true, so it is shown; the mark is the one of today.
- The Sources pane reads at a pause; the timer must not run there while the page is stopped.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
