## Why

Seven shipped behaviours are covered by unit tests only, so no browser run has ever shown them in real DevTools: the Store budget and too-large states, the reload restore to an ancestor, the leak check's retaining path, Open in Sources from a slow interaction's longest script, the Page memory row on an isolated page, Ctrl+wheel zoom inside real DevTools, and hovering an Aurelia 1 template-controller row. RC1 should not ship a path that no browser test ran.

Roadmap feature id: `e2e-gaps` (roadmap "Next: round 22", item 5; architecture §28 R22-5; `closeout-round-22.md` #16-#19; backlog round-16 candidate 7 (d), round-12 candidate 10, round-14 candidate 11, round 19 QA known limit 2).

## What Changes

- Seven e2e cases in the existing spec file of each tab, each asserting text the main specs already pin.
- v2 fixture flags only: `?bigstate` (Store states over the budget and over 1 MB), `?isolated` (COOP/COEP headers) and `?slowscript` (a slow plain click listener with a source position). No visible change without them.
- No product code change.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. Test-only: `.openspec.yaml` sets `skip_specs: true`; the scenarios already exist in the main specs (`store-tab` "State over budget", `component-tree-ui` reload restore, `leak-check` "Retaining path", `profiler-tab-ui` slow interactions, `memory-tab` "Page memory row", `profiler-tab-ui` zoom, `component-overlay` hover).

## Impact

`e2e/tests/*.spec.ts`, v2 fixture (`src` flag code, vite server headers for `?isolated`), rebuilt fixture `dist` and `dist-prod`. No `src` change, no permission, no dependency, no pre-hook bytes.
