## Why

The agent tools (`src/hook/agent-tools.ts`) let an AI agent read the component tree, one component's state and the Timeline, but not try a value. The user approved on 2026-12-18 (round 63 decision B) that the agent tools may set a component property value, through the same edit path the inspector uses, on the same sites and with the same opt-in as the read tools, with no new permission and no reach to other sites; Hide values keys stay unreadable and unwritable.

Feature id: round 63 decision B. Dependencies: none.

## What Changes

- A fourth tool, `aurelia_set_property`, with `id`, `name` and `value` (any JSON value). It writes through the hook's `setPropertyById`, the call the inspector's inline edit uses, so observers, bindings and the Timeline see an ordinary write.
- It writes only a bindable or property that `aurelia_component_state` lists for that id. It refuses a name matching the Hide values pattern and a property whose current value holds a hidden key at any depth.
- The tool group's description and the guide no longer say "read-only"; the guide and the Antora page describe the new tool and its limits.
- Same sites and opt-in as today: the tool exists only where the page hook is installed (DevTools opened on the tab) and only answers chrome-devtools-mcp started with `--categoryExperimentalThirdParty=true`. No manifest, permission, content-script or pre-hook change.

## Capabilities

### Modified Capabilities
- `agent-tools`: one write tool beside the read tools.

## Impact

- `src/hook/agent-tools.ts`, `src/hook/install.ts` (one more dep), `tests/hook-agent-tools.spec.ts`, `e2e/tests/agent-tools-devtools.spec.ts`.
- `docs/user-guide.md` "Agent tools (experimental)", `docs/antora/modules/ROOT/pages/agent-tools.adoc`, `openspec/specs/agent-tools/spec.md`.
- `build/hook.js`: budget 400 bytes.
