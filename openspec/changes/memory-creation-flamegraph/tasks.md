# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No `chrome.debugger`, no JS Self-Profiling API, no new dependency or permission; pre-hook untouched. Runs after `pane-link-and-layout`. Commit each finished task.

## 1. Hook sampler

- [ ] 1.1 Spike (design D1): find each creation point by shape on both fixtures' built bundles (production names mangled); record the shapes and any kind not found in Results.
- [ ] 1.2 Failing unit tests in `tests/hook-creations.spec.ts` (delta scenarios "Ten bindings sampled once", "Aurelia 1 kinds", "Off is one check", "Cap"; no patch before the first start; `Error.stackTraceLimit` restored).
- [ ] 1.3 `src/hook/creations.ts`, wiring in `install.ts`, `types.ts` additions, debug host methods; 1.2 passes.
- [ ] 1.4 `HOOK_MEASURE=1` "Record creations" line on both fixtures (design D5), 3 runs, ranges in Results; adjust the rate if the target fails.

## 2. Panel

- [ ] 2.1 Failing unit tests: `mergeCreations` ("Merge", framework frames hidden, tiny nodes merged, 2000-node cap), rendered `creation-flame` ("Filter", keyboard, frame title, nav-actions), Memory tab ("Note", toggle disabled during Check for leaks, reload stops).
- [ ] 2.2 Merge function, `creation-flame` element (registered in `src/panel/main.ts`, own CSS, tokens only), Memory tab section and toggle; 2.1 passes.
- [ ] 2.3 E2e `e2e/tests/memory-creations-devtools.spec.ts`: "Record and stop" on both fixtures, "Frame opens in Sources" on v2 and v1.

## 3. Docs and check

- [ ] 3.1 User guide and Antora `memory.adoc`: what is recorded, the sample rate, the limits, the scope note; one docs screenshot of the graph.
- [ ] 3.2 Results filled (shapes, cost, hook size); manual checklist lines (branded Chrome: record creations on both fixtures, open a frame in Sources and in the editor); `openspec validate memory-creation-flamegraph --strict`.
