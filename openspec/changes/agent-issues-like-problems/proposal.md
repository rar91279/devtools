## Why
`aurelia_issues` lists less than the Problems tab and gives no advice, so an agent has to guess. Feature: round 96 item 2. Depends on: `agent-judgement-module`.

## What Changes
- Unregistered elements and mixed versions join the list.
- A stuck activation says how long it waits and for which child.
- Every kind has its advice and the next call; the answer starts with the Aurelia version and what records now.

## Capabilities
### Modified Capabilities
- `agent-tools`, `problems-tab`.

## Impact
`src/shared/problems.ts` (moved), `src/hook-agents/issues.ts`, `src/hook/pending.ts` caller in `install.ts`, version proof out of `sidebar-debug-host.ts` into `src/shared/`. About 3,400 bytes in `hook-agents.js`, under 200 in `hook.js`. Aurelia 1 has no stuck activations and says so.
