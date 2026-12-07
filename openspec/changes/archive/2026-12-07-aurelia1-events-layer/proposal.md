## Why

On Aurelia 1 the Timeline has no Events chip, so "what did my click run, in which component" cannot be answered, and the Profiler names every such activity "Activity" instead of the event. Aurelia 1 parity part 1 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-events-layer` (roadmap "Next: round 18", item 5; architecture §24 R18-5).
Dependencies: round 17 `aurelia1-track-updates` (`src/hook/v1-bindings.ts`); `aurelia1-lifecycle-errors` (same `ensurePatches` branch).

## What Changes

- The hook wraps the Aurelia 1 listener binding's `handleEvent` once (found by shape through the round 17 binding walk) and records Events rows with the event type, element, handler expression and component.
- On Aurelia 1 the Profiler names an activity started by an event after it ("click → increment()").
- Aurelia 1 records all five Timeline layers and shows the Events chip; one empty text for both versions.
- The v1 fixture gets a `click.delegate` button "Increment (delegate)".

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: REMOVED "Aurelia 1 supports Event bus, Navigation and Errors"; ADDED "Aurelia 1 records every layer", "Aurelia 1 event rows".
- `timeline-tab-ui`: REMOVED "Aurelia 1 chips"; MODIFIED "Timeline empty text"; ADDED "Aurelia 1 Events chip".
- `profiler-recording`: ADDED "Aurelia 1 event activities".

## Impact

`src/hook/timeline.ts` (v1 listener wrap, `V1_LAYERS` removed), `src/hook/v1-bindings.ts` (reused), `src/panel/tabs/timeline-tab.ts` (`V1_LAYERS`, `isV1` empty text), `e2e/fixtures/aurelia1-app/src/app.html|js`, unit tests, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Timeline", "Profiler", "Aurelia 1 limitations"; Antora `timeline.adoc`, `profiler.adoc`, `aurelia-1.adoc`.
