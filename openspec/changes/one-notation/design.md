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
Verify first:
- Own copies stood in `profile.ts`, `leak-text.ts`, `problems.ts`, `store-format.ts`, `status.ts` and in the Timeline, Memory, creation flame, Router, i18n, Store, Services, Messaging, Components and Profiler. They now use `src/shared/notation.ts`.
- Agents get the problem texts and the leak growth lines from shared modules. `aurelia_issues` therefore shows warnings without `[DEV:aurelia]` too, and the container answers read "Root container".

Decided while building:
- Long frames, slow interactions and the navigations in the Router's History come in whole milliseconds and are written so ("8 ms", not "8.0 ms").
- Real elements keep their brackets: the host tag in Overview, "<user-crad> is not registered", "<div> is not inside an Aurelia component" and the template tags of a reactivity chain.
- The Timeline's filter text also holds the plain count, so `2025` and `2,025` both find "(2,025 times)".
- The Differences table has no decimal from 10 ms on, and the creation flame graph shows whole percent.
- The limits for a large state, a state diff and a profile file count an MB as 1,000,000 bytes, so they are about 5 % lower than before.

What agents do not get:
- "Activating for N ms" is not grouped.
- Numbers in JSON answers stay raw numbers.

Left out, no bytes were planned in the hook:
- The outline label on the page ("×3 · 12.3 ms") and the texts on the Performance track keep one decimal.
- Section counts of the inspector and of Validation and the entry counts in value previews (`Array(2025)`, as in the Console) are not grouped. The same goes for lines with a small limit: "… 3 more frames" of a stack, "2 more frames not listed" in the tree, "and 2 more" and "Stopped 3 watches".
- Times in seconds ("Still activating (2.4 s)") keep their own form.

| File | Before | After | Left |
|---|---|---|---|
| hook.js | 258,229 | 258,245 | 1,755 |
| hook-plugins.js | 19,806 | 19,806 | 194 |
| hook-agents.js | 29,902 | 29,941 | 59 |
| prehook.js | 3,714 | 3,714 | 382 |
