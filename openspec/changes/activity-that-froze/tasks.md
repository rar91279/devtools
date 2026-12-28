## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: timer against click; equal work; end of the activity; unfinished and finished row.
- [x] 1.3 Selection, end and words.
- [x] 1.4 Update or add the e2e spec, do not run it.
- [x] 1.5 Docs in sync: `profiler.adoc`.
- [x] 1.6 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: a long timer and a blocking click, then Stop.

## Results

- Verified 1: a row that is open at Stop ends exactly at `stoppedAt`, requests and navigations too. After a limit the page can go on before the profile is read, so a row may end later than `stoppedAt`; it still waited at Stop when its waiting began before. No hook byte. A row that finished in the same tenth of a millisecond as Stop cannot be told apart.
- Verified 2: the answer to an agent used the old end; it is corrected where the agent tools read the recording. Compare lists the time of each row, so its numbers do not change.
- The end is corrected in three places that read a profile (`stopProfiling` of the debug host, a loaded file, the agent tools), with one function, `untilLastRow`. An activity never ends earlier than the hook says, because an event without a row can be its last.
- Working time: rows until they waited, and long frames. Navigations and requests do not count, the work in them has rows of its own. Two activities that show the same time count as equal. An Aurelia 1 activation that never ended (bound, not attached) does not count either.
- Aurelia 1: the time between bind and attached counts as work of an activation, as in its own time. The recording does not say whether it waited there.
- The longest row is the one with the longest bar. A long frame comes first when no row worked as long, so a row that only waited longer does not hide it.
- The longest row can be far down: the Waterfall scrolls to it, and draws more than 1,000 rows when it needs to.
- Activities can now overlap, because one can end while another runs. "Show activity" and "Show in Profiler" therefore take the one that began last.
- Words corrected: the title of the time said "to the last update", which is wrong for a row that only waited; it says "to the end of the last row". An unfinished navigation said "ended".
- An activity that was cut at 30 s also ends with its last row, so it can show more than 30 s.
- Agents get the corrected time, not the words "still waiting at Stop": hook-agents.js has 2 bytes left. Room for the time came from merging code in `src/hook-agents/profile.ts`.
- Unit tests were written after the first version of the code. The e2e specs were changed and not run.
- When the end moves, `lastEvent` keeps the one the hook gave, also in a saved file. "Most time in", "Show activity" and "and more" ask when something last happened, so they use it.
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,998, prehook.js 3,714.
