## Why
An agent sees the chains of a property but not why the view does not follow it, and cannot find out who wrote a value. Feature: round 96 item 3, jobs 1, 2 and 4. Depends on: `agent-judgement-module`.

## What Changes
- The area `reactivity` says per property the reason and the fix, where the value comes from and what it leads to, in sentences.
- One `start` of `aurelia_timeline` turns on everything an agent needs to follow a value: rows, causes of updates without the outline, and on request one watched property. `stop` puts all of it back.
- `aurelia_timeline_rows` becomes the action `rows` of `aurelia_timeline`.

## Capabilities
### Modified Capabilities
- `agent-tools`.

## Impact
`src/shared/flow-chains.ts` and reason texts (moved), `src/hook-agents/reactivity.ts`, `src/hook/agent-tools.ts`, `install.ts`, `property-watch.ts`. About 8,500 bytes in `hook-agents.js`, up to 600 in `hook.js`. Aurelia 1 and 2.
