## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: half and just below half; step without a method; joined updates; `>1`, `>=2 price`, `>x`; one, two and gone instances; stored width of the column.
- [x] 1.3 The step in the line (`profile.ts`).
- [x] 1.4 Column word, title and sort name.
- [x] 1.5 The button for one instance.
- [x] 1.6 The threshold in both views, with the shared `parseDurationFilter`.
- [x] 1.7 Row "Instances, Updates, Total …" in the word table: `Time`, and `Total` to the words not used.
- [x] 1.8 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.9 Docs in sync: `profiler.adoc`, `shortcuts.adoc` if a place changes; one line in `CHANGELOG.md`.
- [x] 1.10 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures with `?profile=slow`: the long frame names the hook; `>1` in the Waterfall; Alt+C on one instance.

## Results

Verified first:

1. `slowestStep` takes the steps and a time, so `mostTimeIn` asks it for the rows inside the frame. Both answers add up their steps with the same `addSteps`. The method's time leaves out the updates that ran inside it, as "Slowest step" in Ranked does.
2. "Approximate: several updates were joined." is the title of a cell, the new sentence the title of the header. They do not meet.
3. Alt+C presses the first shown button with `aria-keyshortcuts="Alt+C"`; the detail has only this one.

Built differently or added:

- In a loaded profile one instance has the disabled "Select in Components" with "Not available for a loaded profile", as a row by instance has.
- "What Ranked leaves out" fixed the old title of the header, "Group by component" the old word in an option's name and "Grouped row details" the button for every row. All three are in the delta too.
- The option's name says "time 8.0 ms" instead of "total 8.0 ms".
- The e2e spec types `>100` instead of `>1`, because rows around 1 ms depend on the computer.

Bytes: hook.js 259,882, hook-plugins.js 19,866, hook-agents.js 29,972, prehook.js 3,714, all as before.
