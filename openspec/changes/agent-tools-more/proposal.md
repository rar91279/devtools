## Why

Rounds 58 and 63 gave agents four Aurelia tools (tree, one component's state, Timeline rows, set one property) through Chrome's experimental DevTools third-party tools API. The research of 2026-12-19 compared them with React's `react-devtools-cdt-mcp` (12 tools) and Angular's two tools: agents cannot find a component by name, cannot go from a page element to its component, cannot read errors, the router, the store, services, resources or apps, and errors lose their `cause`. The user said on 2026-12-19 "take Agent tools into next".

Feature id: `agent-tools-more` (round 69 group A; research gaps 5, 2, 3, 1, 4 and 8, in value-per-byte order). Dependencies: `agent-tools` (archived), `error-recording`, `profiler-recording`.

## What Changes

In build order (value per hook byte; a budget stop drops the last ones first):

1. **Error causes** (about 120 bytes): `sanitizeForTransport` keeps an Error's `cause` (depth-capped like any value); recorded error entries carry `causes`, the messages of up to 5 linked causes. The inspector's Errors section and the Timeline error detail show them as "Cause: <message>" lines.
2. **Name filter** (about 100 bytes): `aurelia_component_tree` takes an optional `name`; with it, the result is a flat list of matching components (`id`, `name`, `kind`), case-insensitive substring.
3. **Element and component** (about 200 bytes): `aurelia_component_state` adds `host`, the component's host element (DevTools maps it to a snapshot uid). A new `aurelia_component_for_element` takes a page element and returns the id of its nearest component, only if Verify first 1 shows how an element input is declared; else it is dropped and recorded.
4. **One read tool** (about 450 bytes): `aurelia_read { area, id? }` over existing hook calls, for `errors`, `warnings`, `router`, `store`, `services`, `resources`, `apps` and `activations`, every result masked by Hide values.
5. **Profiler** (about 300 bytes): `aurelia_profiler { action }` with `start`, `stop` and `status`, reusing the hook's profiler. The agent stops only a recording it started, so it never takes the panel's profile away.
6. **Guide** (0 bytes): the agent section names the new tools, the flag `--categoryExperimentalThirdParty=true` and that the tools exist only after DevTools opened the tab.

Not changed: tool parameters stay scalar (chrome-devtools-mcp 1.11.0 rejects JSON arrays); discovery stays `devtoolstooldiscovery` from the installed hook (no WebMCP, no `web_accessible_resources`, no pre-hook bytes: open question A1, default NO); no new write tool (A2, default NO). The PO judges Profiler start and stop a recording toggle, not an app write: it changes no app state, and the agent never stops the panel's recording.

Aurelia 1: every tool works on both versions except `activations` (Aurelia 2 only; the tool says so) and services on Aurelia 1 (the hook's existing container list, as the Services tab shows).

## Capabilities

### Modified Capabilities
- `agent-tools`: name filter, host element, element lookup, the read tool, the profiler tool, the write rule.
- `error-recording`: entries keep their causes.
- `hook-event-stream`: transported Errors keep `cause`.
- `component-inspector`: causes in the Errors section.
- `timeline-tab-ui`: causes in the error row detail.

## Impact

- `src/hook/agent-tools.ts`, `src/hook/install.ts` (deps), `src/hook/sanitize.ts`, `src/hook/errors.ts`, `src/shared/types.ts` (`ErrorEntry.causes`).
- `src/sidebar/components/` inspector Errors section, `src/panel/tabs/timeline-tab.*` error detail.
- Docs: `docs/user-guide.md` "Agent tools (experimental)" and Errors, Antora `agent-tools.adoc`, `components.adoc`, `timeline.adoc`.
- Hook bytes: about 1,170 estimated against about 1,150 allowed (249,800 bar, 250 kept free); item 5 is the expected budget stop.
