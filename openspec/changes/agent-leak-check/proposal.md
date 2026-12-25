## Why
Only the last result of Check for leaks reaches an agent; it cannot run the check. Feature: round 96 item 6, job 9. Depends on: `agent-judgement-module`, and the answer of `agent-real-client` about elements the client keeps.

## What Changes
- A tool `aurelia_memory` runs the leak check step by step: start, round trip, next, round trip, finish, with the reasons in words.

## Capabilities
### Modified Capabilities
- `agent-tools`.

## Impact
`src/hook-agents/memory.ts`, texts out of `leak-check.ts` and `memory-tab.ts` into `src/shared/`, `src/devtools/devtools.ts`. About 2,200 bytes in `hook-agents.js`, about 300 in `hook.js`. Aurelia 1 and 2.
