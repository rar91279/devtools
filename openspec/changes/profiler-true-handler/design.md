## Context
`profiler.event()` runs before every handled event and keeps only the first one of an activity, as its trigger. Chrome's longest script has `startTime`, which the hook drops. New types: `Activity.events` (start, text) and `InteractionScript.start`, both optional.

## Verify first
- That both times are on the same clock, and how far a handler's start lies behind its script's on both versions.
- Two handlers in one script: Aurelia 1 delegates events, so one listener can run several.
- The size of a profile with thousands of events.

## Decisions
- Events are kept only when an activity has more than its first one, at most 100 per activity.
- A script is named after the handler that started inside it; when several did, none is sure and the words of item 1 stay.
- With this, the second of two quick clicks reads `Long frame · click → slowClick()`, also within one animation frame.
- Saved profiles: the new fields are checked on load; older files load and use the rules of item 1.
- `aurelia_profiler` answers the longest long frame of an activity, `longFrame: { ms, script }`, with the same function, so an agent sees what the panel shows first. hook-agents.js had 345 bytes free before item 1: when it does not fit, leave it out, remove its requirement here and write it into the backlog.
