## Why

The round 28 QA passed with open points. Two are visible to every user: the Star button makes the inspector header about 3 px taller, and the Computed setter row `contact` puts its name one disclosure width right of the other Computed names. Two user paths are covered by unit tests only: starring from the Elements pane, and the Aurelia 1 `Parent.of` dependency line (a round 28 review fix).

Roadmap feature id: `round-28-leftovers` (roadmap "Next: round 29", item 0). Dependencies: none; first in round 29.

## What Changes

- The Star button no longer raises the inspector header's title line (CSS only), in the panel and the Elements pane.
- Every Computed name starts on one column; a setter row's disclosure sits in the gutter leaf rows keep empty (CSS only).
- An e2e stars a component from the Elements pane and finds it with `is:starred` in the panel, both fixtures.
- The Aurelia 1 fixture's `service-scope` injects `Parent.of(EventAggregator)`; an e2e reads its Injected row.
- Classified, not built: Aurelia 1 `<require as>` names and a real switch to the Aurelia tab become backlog notes rows; the soak length is a QA procedure; the JetBrains check stays Waiting 1.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Star button keeps the header height", "Computed names on one column", "Aurelia 1 Parent.of dependency in real DevTools".
- `elements-sidebar`: ADDED "Star from the Elements pane".

## Impact

`src/sidebar/styles/inspector-header.css`, `src/sidebar/styles/inspector-internals.css`, `e2e/fixtures/aurelia1-app/src/components/service-scope.js`, new or extended real-DevTools e2e specs (`tree-stars-devtools.spec.ts`, `inspector-devtools.spec.ts` or `aurelia1-devtools.spec.ts`), docs screenshots showing the inspector header. No hook code, no permission, dependency or pre-hook byte.
