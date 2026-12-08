## Why

The round 27 QA passed with open points. On Aurelia 1 the 500-click median with the Profiler recording and the Performance track on was 22.9 ms against 19.8 ms in round 26, with overlapping ranges: a possible recording-cost rise nobody has measured properly. Three behaviours are covered by unit tests only: the Aurelia 1 `with` item in the Elements pane and Scope chain, the Elements pane's **Open in Aurelia panel** switching DevTools to the panel, and the indent of an expanded object-valued Computed setter row. And the Memory chapter still lacks the sentence about @aurelia/fetch-client keeping its first container.

Roadmap feature id: `round-27-leftovers` (roadmap "Next: round 28", item 0). Dependencies: none; first in round 28.

## What Changes

- Measure the Aurelia 1 Profiler + Performance track cost in paired, interleaved runs against the round 26 build; fix the cause if the rule calls it real, else close the watch.
- The Aurelia 1 fixture gains a `with`; an e2e selects inside it in the Elements panel.
- An e2e clicks **Open in Aurelia panel** in the Elements pane on both fixtures.
- `user-card` on both fixtures gains an object-valued getter/setter pair; an e2e checks its expanded children sit one indent step under its name; CSS fixed if not.
- One guide sentence in the Memory chapter about @aurelia/fetch-client.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `scope-chain`: ADDED "Aurelia 1 with item from an Elements selection".
- `elements-sidebar`: ADDED "Open in Aurelia panel shows the panel".
- `component-inspector`: ADDED "Object-valued setter rows indent their children".

## Impact

`e2e/fixtures/aurelia1-app/src/app.html`, both `user-card` fixtures, `e2e/tests/scope-chain-devtools.spec.ts`, a real-DevTools Elements pane spec, `src/sidebar/styles/inspector-internals.css` if (d) finds a misalignment, possibly `src/hook/profiler.ts` if (a) finds a real cost, `docs/user-guide.md` Memory and Antora `memory.adoc`, docs screenshots that show `user-card` Computed. No permission, dependency or pre-hook byte.
