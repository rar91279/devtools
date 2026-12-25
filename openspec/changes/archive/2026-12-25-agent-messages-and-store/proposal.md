## Why
Messages cannot be reached by an agent, and the store answers with up to 50 whole states instead of what changed. Feature: round 96 item 4, jobs 4 and 7. Depends on: `agent-why-not-updated` (one start for all recordings).

## What Changes
- New area `messages`: who sent what, who received it, where it came from.
- The area `store` gives the state once and a short list of actions; one action by its index gives the changed paths with old and new value, its cause and origin.

## Capabilities
### Modified Capabilities
- `agent-tools`.

## Impact
`src/hook-agents/messages.ts`, `store.ts`, area names in `src/hook/agent-tools.ts`. About 2,100 bytes in `hook-agents.js`, under 200 in `hook.js`. Aurelia 1 and 2.
