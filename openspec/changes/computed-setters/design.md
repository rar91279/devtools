# Design

## Context

HEAD `6eca505` (names binding, lines not).

- `component-extras.ts` `extractComputedProperties` lists prototype accessors with a getter, reads the value and returns `hasSetter`; the Computed rows (`inspector-view.html`) show the name, a `get`/`set` tag, Log changes / Pause when changes (round 26 `watch-nested-paths`), Open in Sources / Open in editor (round 26 `member-sources`) and Log to console. The guide says Computed rows show no value.
- A write already works: `setPropertyPath` with a one-key path goes to `setPropertyById` (`watch.ts`), which calls `$observers[name].setValue` on Aurelia 2; `ComputedObserver.setValue` calls the setter when there is one, else assigns `vm[name]`, which runs the setter (Aurelia 1 too).
- Neither fixture has a setter.

## Decisions

**D1 Row shape.** For an accessor with a setter, `extractComputedProperties` adds `row`: the debug row `setValueOnDebugInfo({ name }, value, viewModel)` builds (type, `canEdit`, preview), so the panel gets the shape `property-list` renders. `canEdit` is false when the current value is an object or array (user decision: no whole-value replacement through a setter). Getter-only accessors get no `row` and no value (user decision: a value read once goes stale without an observer; the filter stays by name). Write-only accessors (setter, no getter) stay as today.

**D2 One editor.** The Computed section renders setter rows through `property-list` (one list holding all setter rows of the section, with the Computed row extras passed as row actions in the shared `open-actions` place), getter-only rows as today. Why not a second editor: round 21 keeps one edit implementation. The developer records in this file if `property-list` needs a slot for the extras, and how it is done.

**D3 Commit and re-read.** A commit calls the existing edit path with `[name]`; on success the section re-reads the component's computed list (the existing section reload), so the row shows what the getter returns now; a getter that returns something other than what was written is shown as is. A setter that throws shows its message at the row, as other edits do.

**D4 Fixture.** `user-card` (both fixtures) gets `get displayName()` / `set displayName(v)` over `name`; check first with `grep` that no e2e pins `user-card`'s Computed count, else pick another component and record it here.

## Measurement

Not a recording path.

## Risks

- The Computed rows carry four row actions already; the row must still fit 200 px in the Elements pane (the `property-list` layout handles narrow rows).

## Results

- **D2 as built.** Each setter row holds its own one-row `property-list` (`properties.bind="[computed.row]"`, `set-value.bind="writeComputed"`) in place of the name; the Computed extras (get/set tag, Log changes, Pause when changes, Log to console, `open-actions`) stay in the Computed row beside it. No slot was added to `property-list`: a section rarely has more than a few setters, so one list per setter row costs little and keeps `property-list` unchanged. Getter-only rows render as before.
- **D3 as built.** `writeComputed` calls `setPropertyById` (what `setPropertyPath` with a one-key path calls) and on success re-reads the Computed section through the same loader as Retry (`reload`), without moving focus. A throwing setter's message comes back as the write's error, and `property-list` shows it at the row and restores the value.
- The hook reads the Computed list inside its own debug root (`<id>#computed`), so the setter rows' lookup entries are replaced on each read instead of piling up.
- **Layout.** A setter row drops the property list's disclosure spacer and its own left padding, so its name lines up with the getter-only rows and the row still starts one indent step in (the Internals indent e2e). The `get set` tag follows the value.
- **D4.** No e2e pinned `user-card`'s Computed rows, so `user-card` got `displayName` on both fixtures.
- **Spec wording.** The filter requirement said "Computed rows show no value"; it now says only that Computed rows match by name, since setter rows show one.
- **Tests.** tests/hook-computed-setters.spec.ts (6) and five rendered tests in tests/inspector-view.spec.ts failed before the change. The e2e `edits a Computed setter row through its setter` passes on both fixtures in real DevTools, Aurelia 1 three times in a row. Screenshot `computed.png` is new.
