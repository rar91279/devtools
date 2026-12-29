## Why

Feature R101/2 (group 1, S). Depends on R101/1 (bytes in `hook-plugins.js`).

`aurelia_timeline` `rows` answers every payload in full, so one large message makes an equally large answer. `aurelia_read` `messages` cuts at 20,000 characters.

## What Changes

- The payloads of one answer share 20,000 characters. The newest rows come first, so the oldest payloads are left out.
- A cut payload is a text, the row and the answer say `truncated: true`.
- The area `warnings` uses the same rows and gets the same limit.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-tools`: Timeline rows action

## Impact

- `src/hook-plugins/agent.ts`, `src/hook/agent-tools.ts`
- Bytes, measured in a scratch build: `hook-plugins.js` +204, `hook.js` +14
