## Why

The 2026-12-19 agent tools research left two read-only gaps (backlog "Round 69", group A, "Not picked"): gap 6, what a component injects and from which container, and gap 7, where a component is declared and what its definition says. The panel already reads both (Dependencies in the inspector, the definition facts and the "Declared in" line); an agent cannot.

Feature id: `agent-read-dependencies-definition` (round 71 group A). Dependencies: `agent-tools-more`, `hook-headroom-profiler-tool` (archived). About 200 hook bytes (measured with a prototype: 248,757 to 248,956, so 844 stay free of the 249,800 bar).

## What Changes

- `aurelia_read` gains two areas, both needing a component id, both read-only, both masked by Hide values like every other area:
  - `dependencies`: the existing DI snapshot of the component (`getEnhancedDISnapshot`): each injected key, the container that answered it, its lifetime, shadowing registrations, held fields and the container chain. Aurelia 1 and 2.
  - `definition`: the existing definition facts (`getDefinition`: name, aliases, containerless, shadow, slots, capture, local dependencies, watches) plus `declaredIn` (`{ componentId, name }`), the component whose template declared it when that is not its tree parent (Aurelia 2 `au-slot` projection). Aurelia 1 has no such case, as in the inspector.
- A missing id for either area returns "<area> needs an id.", as `activations` does today.
- Two areas instead of two new tools: the dispatch, masking, id check and `devtoolstooldiscovery` answer already exist in `aurelia_read`, so the pair costs about 200 bytes against about 400 for two tools.

Not changed: no new tool, no write, no new hook call; the open questions A1 and A2 keep their defaults. The class's source file and line is not part of `definition`: page JavaScript cannot read where a function is defined (only DevTools' `inspect()` can), so it stays with the panel's Sources and Editor buttons.

## Capabilities

### Modified Capabilities
- `agent-tools`: two read areas, the id check and the unknown-area list.

## Impact

- `src/hook/agent-tools.ts` (areas, id check, `definition` join), `tests/hook-agent-tools.spec.ts`, `e2e` agent tools spec (written, not run).
- Docs: `docs/user-guide.md` agent section, `docs/antora/modules/ROOT/pages/agent-tools.adoc`.
- `build/hook.js` about +200 bytes; `hook-plugins.js` and the pre-hook unchanged.
