## Context

Read on HEAD `bd8eff84`.

- Watched change rows: `recordChange(controller, prop, oldValue, newValue)` pushes `{ layer: 'events', title: '<name>.<prop>', componentId, detail: { change: 'watched', from, to }, payload: sanitize({ oldValue, newValue }) }` only while the Timeline records with the Events layer and a property is watched with Log changes.
- `sanitizeForTransport` turns Dates, RegExps and URLs into strings, Maps and class instances into plain objects, cuts arrays and keys, and writes markers (`[Circular]`, `[Max Depth]`, `[Too large]`): only primitives come back exactly.
- `previewValue` quotes strings, so `detail.from` tells a recorded string from a Date or RegExp turned into a string.
- `debugHost.setPropertyById(componentId, name, value)` is the inspector's write (both versions, returns `{ error }` when the component is gone or the write fails).
- The Event detail has a `more-menu` (`timeline-exclude`) with "Exclude this event" and "Exclude <name>".

## Verify first

1. A nested or getter watch: what are `title` and `prop` (`a.b`, a getter name)? The item shows only when `prop` is a plain own name of the view-model (no dot) and the component has no getter-only `prop` (the write would fail).
   Outcome: a nested watch is titled `<name>.a.b` and gets no item. A getter watch is titled `<name>.<getter>` and the panel cannot tell it from a field, so the item shows and a failed write shows "Could not restore <prop>: <reason>" (departure from the line above).
2. `detail.from` for a string old value starts with `"`; for a Date it does not. Confirm on both versions with a unit test of `previewValue`.
3. `undefined` old values: the payload key is dropped over transport; then the item is not shown.

## Decisions

**D1 One row, one property (chosen).** Restore writes one recorded old value. It needs no new page memory (the payload is already in the capped buffer, only while recording) and no hook bytes. It answers "put this back as it was before that click" for the common case (a count, a flag, a selected id, a text).

**D2 Rejected: rewind a component to a row.** Writing back every later change of one component in reverse order replays side effects through change handlers and watchers in an order the app never had, and only watched properties were recorded, so the result would be a partial state that looks complete. Not built.

**D3 Rejected: page memory per change for every property.** Holding old values of all properties of all components while recording costs page memory per write and hook bytes for a patch on every observer; the user asked for capped, recording-only memory, which the watched payload already is.

**D4 Eligible values.** Number, boolean, `null`, or a string whose `detail.from` starts with `"` and whose payload is not one of the sanitize markers. The write passes the payload value unchanged.

**D5 After the write.** Announce "Restored <prop>"; on `{ error }` show the existing detail error line with the hook's message. The new row the write causes is the confirmation; nothing else changes.

## Not done

- Objects, arrays, Maps, Sets, Dates and class instances (do not come back exactly).
- A loaded Timeline file (the page is not the recorded one): the item is not shown for loaded rows.
- Agents: no agent tool restores values (G9 stays ASK USER).
