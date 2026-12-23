## Why
An agent sees objects only as preview text, must take the whole tree of a large app, and cannot read recent updates or reactivity. Research item P6, authorized. Feature: agent tools. Depends on: `update-causes-without-timeline` (updates carry causes).

## What Changes
- `aurelia_component_state`: optional `path`, for example `order.items.0`.
- `aurelia_component_tree`: optional `rootId` and `depth`.
- `aurelia_read`: areas `updates` and `reactivity`.
- No new tool. Writing nested values is not part of this.

Aurelia 1: same.

## Capabilities
### Modified Capabilities
- `agent-tools`: the three parameters and two areas.

## Impact
`src/hook/agent-tools.ts`, its tests and the Agent tools page. Budget 1,500 hook bytes (sketch: 1,246).
