## Why
A developer forces a branch, publishes a message or dispatches an action to test an idea; an agent cannot. The user decided on 2026-12-24: behind one switch in Settings, off by default. Feature: round 96 item 8. Depends on: `agent-rest-of-answers` (validation and i18n script).

## What Changes
- A tool `aurelia_act` with the actions `force`, `restore`, `publish`, `dispatch`, `validate` and `locale`.
- One setting "Let AI agents change the app", off by default, in the group Privacy.

## Capabilities
### Modified Capabilities
- `agent-tools`, `devtools-settings`.

## Impact
`src/hook/agent-tools.ts`, `settings-page.*`, `preferences.ts`, `devtools-shell.ts`, `devtools.ts`, `RecordOrigin` in `types.ts`, `origin-note.ts`. About 300 bytes in `hook-agents.js`, up to 700 in `hook.js`. Aurelia 1 and 2; `switch` and `promise` branches exist on Aurelia 2 only.
