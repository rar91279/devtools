## Why

User decision of 2026-12-19 (round 74): build `aurelia_component_for_element`, the agent tool that answers "which Aurelia component owns this element?". Agents in Chrome DevTools for agents work from page snapshots whose nodes are elements; today they must walk `aurelia_component_tree` and compare `host` elements by hand. The tool was held back since round 69 because the element input format was not verified; the user's research (2026-12-19) settles it: an element input is a top-level property `{ type: 'object', 'x-mcp-type': 'HTMLElement' }`, and `execute` receives a real `Element`. The `evaluate_script` path does not map the uid, so `execute` must check `instanceof Element`.

Feature id: `agent-component-for-element` (round 74 item 2; backlog parity gap 3 rest). Dependencies: `agent-tools` (archived), item 1 `chrome-151-promises` (hook headroom: -128 bytes).

Aurelia 1: works on Aurelia 1 too; it uses the same nearest-owner walk the Elements pane uses for both versions (`el.au.controller` on Aurelia 1).

## What Changes

- A seventh tool in the "Aurelia DevTools" group: `aurelia_component_for_element` with one required input `element` (`{ type: 'object', 'x-mcp-type': 'HTMLElement' }`). It returns `{ id, name }` of the component that owns the element: the element's own component when it is a host, else the nearest owner up the DOM, through a shadow root, and the innermost active template controller whose view holds it (the same pick as Inspect and the Elements pane), with the id `aurelia_component_tree` and `aurelia_component_state` use.
- Errors as `{ error }`: input that is not an `Element` ("element must be a page element."), an element no Aurelia component owns ("No Aurelia component owns this element.").
- The discovery requirement allows this one non-scalar input.

## Capabilities

### Modified Capabilities
- `agent-tools`: discovery allows the element input; a new "Component for element tool" requirement.

## Impact

`src/hook/agent-tools.ts` (tool, two deps), `src/hook/install.ts` (wire `overlay.nearest` and `componentName`); `tests/hook-agent-tools.spec.ts`; `e2e/tests/agent-tools-devtools.spec.ts` (one test per version, written, QA runs); `docs/user-guide.md` "Agent tools", Antora `agent-tools`. Hook: about +481 bytes (prototype measured on HEAD: 249,030 → 249,511). No new dependency, permission, manifest entry or pre-hook byte.
