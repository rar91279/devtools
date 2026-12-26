## Context
`profiler.event()` runs before every handled event and kept only the first one of an activity, as its trigger. Chrome's longest script has `startTime`, which the hook dropped. New types: `Activity.events` (start, text) and `InteractionScript.start`, both optional.

## Verify first
Read in the Chromium source and in the code; only QA runs a browser.
- Same clock: `PerformanceScriptTiming` and `performance.now()` round with the same function and the same setting, so a handler inside a script never reads earlier than the script. No tolerance is needed at the start. At the end, 0.2 ms are left out, because the next listener can begin in the same rounded moment.
- Two handlers in one script: Chrome reports one script per listener, so a button in a clickable row gives two. Aurelia 1 delegates events to one listener, which can run several handlers; then none is named.
- Size: about 60 bytes per event, at most 100 per activity and 500 activities, so 3 MB at worst and a few KB in practice.

## Decisions
- An activity lists its handled events whenever it has one, also a single one and also when something else opened it. The plan listed them only from the second on; then the panel would need a second rule for the first, and a click inside an activity of updates would have no name.
- Exactly one handler inside the script names it. When several or none started inside, no handler is named, not even the trigger, which is known not to be the one. The other words of item 1 stay ("click on button …", Chrome's name, or no line).
- When the list is full and the script ended after its last event, an unlisted handler may have run, so none is named.
- A handler named this way must be one of the script's own event, and the script must have no file: the page's own listener can press a button from code.
- With this, the second of two quick clicks reads `Long frame · click → slowClick()`, also within one animation frame, and slow typing reads `input → search()`.
- Saved profiles: the new fields are checked on load; older files load and use the rules of item 1.
- The activity's own name keeps "and more".
- Known limit: when a very quick handler ran just before the slow script, within the same 0.1 ms, both seem to start inside it and none is named.
- `aurelia_profiler` does not report long frames: hook-agents.js has 20 bytes left. The requirement is out of this change and stands in the backlog.

## Results
hook.js 258,399 of 260,000 (was 258,252, +147). Unchanged: hook-plugins.js 18,732, hook-agents.js 29,980, prehook.js 3,714.
