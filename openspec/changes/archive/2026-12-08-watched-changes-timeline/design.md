# Design

## Context

HEAD `bff9546` (names binding, lines not). Architecture §4: Timeline rows are pushed through the stream (`timeline` events) and pulled with `getTimeline(since)`; unchanged.

- `property-watch.ts` `createPropertyWatch({ getController, isSelfWrite, pageLog, pause })`; `subscribe` (:44-58) listens to the observer and, on a change, logs `label, old, '→', new` when `log` or `break`, and pauses for `break` unless the write is the inspector's own.
- `timeline.ts` `push(row)` (:188-193) numbers the row and emits it; `has(layer)` is true only while recording with that layer on (:603). Payloads elsewhere go through `sanitizeForTransport` (depth 5, 30 keys, 50 items).
- `timeline-tab.ts` maps layers to type words (Event, Message, Navigation, Error, Warning) and renders `detail` in the detail pane.

## Decisions

**D1 Hook.** `createPropertyWatch` gains an optional `onChange(controller, prop, oldValue, newValue)` dependency, called in the listener before `pageLog` and before the pause when `log || break` (so the row exists when the debugger stops). `install.ts` passes `timeline.recordChange`. `recordChange` returns at once unless `has('events')` (a flag check, the "Flag-only cost when not recording" rule), else pushes `{ layer: 'events', t: now, title: '<componentName>.<prop>', componentId, componentName, detail: { change: 'watched', from: preview(old), to: preview(new) }, payload: { oldValue, newValue } through sanitizeForTransport }`. `preview` is the existing one-line value preview, cut at 60 characters.

**D2 Panel.** A row with `detail.change === 'watched'` reads type "Change" and shows `from → to` in the row's summary column; its detail pane shows the two values as property rows (the existing payload rendering). The Events chip title adds "and watched property changes". The Performance track does not get these rows (they are not spans).

**D3 Inspector self-writes.** An edit made in the inspector is still a change; it gets a row (the console already logs it for Log changes). Break on change does not pause for it (unchanged).

## Measurement

Not a performance item. The QA recording-cost run (500 counter clicks) covers the added flag check; no watched property is set there, so no row is added.

## Risks

- A hot watched property can fill the buffer; the buffer cap and the Dropped events notice already cover it.

## As built

- D2: the row list has no separate summary column, so the Change row's title column reads `<component>.<property>: <old> → <new>` (the hook's row title stays `<component>.<property>`, so the filter and the detail name are unchanged). The Event section lists Type Change, name, time, from and to; the `change` marker is not shown.
- D1: `recordChange` checks the events flag before anything else; `sanitize` is not called while the layer is off (unit test).
