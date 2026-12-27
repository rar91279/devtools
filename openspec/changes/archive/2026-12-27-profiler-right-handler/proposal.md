## Why
After two quick clicks the Profiler writes the first handler's name on the second handler's time: "Longest script: click → increment() (301 ms)", while `slowClick()` took it. Feature: round 97 item 1, point 1 of the review. Depends on: nothing. The true name comes with `profiler-true-handler`.

## What Changes
- A handler is named only when it is certain; otherwise the text says what is known.
- "Updated:" and "Show activity" of a slow interaction look only at what happened from its start on.

## Capabilities
### Modified Capabilities
- `profiler-tab-ui`, `agent-tools`.

## Impact
`src/shared/profile.ts` (`scriptText`), `profiler-tab.ts`, `src/hook-agents/profile.ts`. 0 bytes in hook.js. The same on Aurelia 1 and 2.
