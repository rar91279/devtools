## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: half and just below half; one instance; a step that is no method; average left out; no row in the Timeline.
- [x] 1.3 Both lines in `src/shared/profile.ts`, the link to Ranked, the buttons with their shortcuts.
- [x] 1.4 Hide Show in Timeline.
- [x] 1.5 Update or add the e2e spec, do not run it.
- [x] 1.6 Docs in sync: `profiler.adoc`, `open-in-editor.adoc`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: record a slow component, long frame, its name, Sources opens the method.

## Results

- Verified 1: hooks, router hooks and the constructor are rows with a method; compile, render and the rest of an activation are not. The page has no lookup for `constructor`, so the class opens. The Waterfall row of a constructor offered a button that always failed; it opens the class now.
- Verified 2: the Store asks `hasRowNear`: a row within a second, before or after. The Profiler asks the same. The old requirement said "at that time or the nearest one after it"; that was never so, and it now says what the code does.
- A loaded profile keeps its disabled button, as "Loaded profile" demands.
- The time in a frame is the rule of 99/1, cut to the frame. The recording joins the updates of a component where the first began, so in an activity that goes on after the frame they do not count: no line instead of a wrong one.
- Only the rows of the selected activity count. A frame can overlap several activities; then the line shows only where one component of this activity took half of it.
- "By instance": one instance with half of the frame is named without a count. When only all instances together took half, the line names the component, and its link turns "By component" on.
- A row by component opens an instance that is still on the page. It has no "Select in Components", because "Show instances" leads there.
- "Slowest step" is measured against own time, as decided. Next to large updates the line can therefore name a short step.
- Agents (`aurelia_profiler`) do not get "Most time in" and "Slowest step" as lines: hook-agents.js has 5 bytes left. With `component` they get the steps of one startup of that component.
- Both fixtures have `?profile=slow`: the hook of `profile-card` works for 200 ms. The e2e specs were changed and not run.
- Ranking 20,000 rows takes about 52 ms (was 45 ms).
- Bytes: hook.js 258,936, hook-plugins.js 19,856, hook-agents.js 29,995, prehook.js 3,714; all unchanged.
