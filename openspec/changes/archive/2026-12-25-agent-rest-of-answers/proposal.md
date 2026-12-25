## Why
An agent cannot see what a template binds, what a name in it means, why a form does not validate, which texts are missing or where a class stands. Feature: round 96 item 7, jobs 2, 3 and 10. Depends on: `agent-judgement-module`. It is the first to shrink when bytes run out.

## What Changes
- New areas `template` (bindings and controllers) and `scope` (what a name resolves to), both for one component.
- New areas `forms` and `i18n`, only where the app uses those plugins.
- The area `definition` gives file and line of the class when DevTools can prove them.

## Capabilities
### Modified Capabilities
- `agent-tools`.

## Impact
`src/hook-agents/rest.ts`, `src/devtools/devtools.ts`, area names in `src/hook/agent-tools.ts`. About 1,800 bytes in `hook-agents.js`, under 200 in `hook.js`. Aurelia 1 and 2.
