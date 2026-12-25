## Why
The panel turns raw facts into reasons and advice; an agent gets only the facts, and `agent-tools.ts` has a second ranking of its own. Feature: round 96 item 1, the base for items 2 to 8. Depends on: `agent-real-client`.

## What Changes
- The judgement modules live in `src/shared/`; panel and agent import the same code.
- A new page script `build/hook-agents.js` holds the judgement for agents. The devtools page loads it with the first call that needs it; the panel need not be open.
- The second own-time ranking goes; `aurelia_profiler` ranks as the Profiler tab does.
- The build stops when `hook-agents.js` is above 30,000 bytes.

## Capabilities
### Modified Capabilities
- `agent-tools`, `release-packaging`.

## Impact
`src/hook-agents/` (new), `src/hook/agent-tools.ts`, `src/devtools/devtools.ts`, `vite.config.mjs`, `package.json` (scripts only), moved modules and their imports. Aurelia 1 and 2.
