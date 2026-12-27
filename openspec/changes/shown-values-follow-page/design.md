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
**Verify first**
- A second read kept the ids of fields and of the children of plain objects, but array items and the key and value of a Map entry got new ids at every read, and the old ones were never dropped. Fixed in the hook; children no read asked for during 60 reads are forgotten. The value of a getter that ran on request is kept, and children another root still shows, such as the Scope chain, go over to that root. A click adds children to every root that shows the row; a repeated read only to its own, so a replaced object leaves nothing behind.
- `getPropertySnapshot`, `getComponentByKey` and `getComputedProperties` run no getter shown as "(…)" (unit test over ten reads). A getter that ran on request keeps its value and does not run again; the rows inside its open object and the preview follow the page.
- An accessor whose value is shown without "(…)", such as one inside an open object, is read as before, now once a second while its row is open.

**Measured** in Node (V8) with the built hook, median of 15, ms in the page; Chrome itself is for QA.

| Component | before the hook change | after |
|---|---|---|
| small | 0.07 | 0.05 |
| 40 properties | 0.29 | 0.17 (11 KB) |
| list of 1,000, closed | 0.04 | 0.02 |
| list of 1,000, all 10 groups open | 20.0 | 2.5 (164 KB) |
| list of 100,000, two levels open | 2.4 | 0.35 |
| Map of 100,000, two levels open | 3.6 | 1.3 |
| object with 1,000 keys, open | 15.9 | 2.6 |
| object with 10,000 keys, open | 169 | 22.5 |
| object with 100,000 keys, closed | 10.8 | 12.1 |
| object with 100,000 keys, open | 1,824 | 297 |

Only huge plain objects pass 8 ms, so reading the rows in view only was not needed. A longer pause is enough: 100 times the read, at least two seconds, so at most about 1 % of the page's time.

**How it reads**: one eval per read composed of calls the hook had, so its API is unchanged. `collectionStamps` and `getPropertySnapshot` stay for a published panel. The page sends itself a message at each read; until it arrives the page has not run, as at a breakpoint, and the next read ends at once.

**Bytes**: hook.js 258,744 (was 258,245), hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714.

**Left out**: the sections that are read once when opened (Reactivity, Template, Dependency injection and the like) and the Scope chain are not part of the read.
