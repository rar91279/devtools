## Why
An agent can time an action but sees neither what was waited for nor the start of the page, and cannot compare two runs. After a reload it may not be able to stop its own recording. Feature: round 96 item 5, jobs 5 and 8. Depends on: `agent-judgement-module`.

## What Changes
- The stop answer says what each slow activity waited for, with its requests.
- A recording from the start of the page, which reloads the page once.
- The startup steps of one component, as Measure startup shows them.
- Comparison with the agent's previous recording, also across a reload.
- An agent keeps its claim on a recording that goes on over a reload.

## Capabilities
### Modified Capabilities
- `agent-tools`.

## Impact
`src/hook-agents/profile.ts`, `src/shared/startup.ts` and `profile-compare.ts` (moved), `src/devtools/devtools.ts`, `RecordOnStart` in `types.ts`, `install.ts`. 4,531 bytes in `hook-agents.js`, 1,120 in `hook.js` (planned: 4,900 and at most 500), 0 in the pre-hook. Aurelia 1 and 2.
