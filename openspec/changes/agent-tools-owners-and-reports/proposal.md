## Why

Market research 2026-12-21, section 3: React gives agents the owner chain, the source location of a component and a report per render; Angular gives its signal and DI graphs. Checked against the nine `aurelia_*` tools at HEAD (`src/hook/agent-tools.ts`):

- Owner chain: built, but only under `aurelia_read` area `definition` (`owners`, root first, with `declaredIn`, the component whose template declares it). An agent that reads a component's state does not see it.
- Source location: not available page-side. The panel opens a class in Sources through DevTools' `inspect()` and in an editor through the dev server; a page script cannot find a function's file, and chrome-devtools-mcp tools run as page script. Not built; the reason is recorded here.
- Report per interaction: `aurelia_profiler` `stop` gives per activity the trigger, ms, span count and the single slowest span, plus slow interactions without their component id. The Profiler already holds the cause of an update activity (`Activity.cause`), the time per component span and, on update spans, the slowest bindings (`WaterfallSpan.bindings`).
- DI graph: `aurelia_read` `dependencies` already answers it.

## What Changes

- `aurelia_component_state` adds `owners` (root first, id and name), as `definition` has it.
- `aurelia_profiler` `stop` adds per activity `cause` (its label, when the Profiler has one), `components` (up to 5 components by their own time: id, name, ms) and `bindings` (up to 3 slowest bindings of its update spans: expression, target, ms, count); slow interactions add `componentId`. Masked like the rest.
- Descriptions stay at most 200 characters; the tools stay behind the experimental flag.

## Capabilities

### Modified Capabilities
- `agent-tools`: owners in the state tool; a fuller Profiler stop report.

## Impact

`src/hook/agent-tools.ts`, unit specs, the agent tools e2e (`agent-tools-devtools.spec.ts`) on both fixtures, docs (Agent tools in the user guide, `agent-tools.adoc`). Hook about +300 bytes, run only when an agent calls a tool. Aurelia 1 and 2.
