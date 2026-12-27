## Context
Checked at HEAD: `problems-tab.html` writes `(${countText})`, `(n times)` stands in `profile.ts`, `toLocaleString('en-US')` in three tabs of their own. The audit names the winner for most; for the container, the component name, the slot and the size of an MB it does not, so they are decided here.

## Verify first
- The exact places by a search for `toFixed`, `toLocaleString`, ` ms`, `%`, `MB`, `Root`, `projected`; the list goes into the Results.
- Which texts an agent gets from the same modules, and their bytes in hook-agents.js.

## Decisions
- Repeats: `Fixture warning (2 times)`, without the prefix `[DEV:aurelia]`, as in the Timeline.
- Durations: as in the Profiler, `300 ms`, `2.8 ms`, `<0.1 ms`.
- Numbers from 1,000 on: `2,025`. Percent: `12 %`.
- MB is 1,000,000 bytes, as in Memory and in Chrome.
- Container: `Root container`. Component: the name without brackets, `about-page`, as in the tree. Slots: `filled`.
- Direction of an update: `value → text`, done in item 3 for Updates and checked here for the rest.
- What agents do not get for lack of bytes is written into the Results.

## Risks
- Search finds rows by their shown text; `2025` must still find `2,025`.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
