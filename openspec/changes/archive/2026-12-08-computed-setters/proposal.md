## Why

A getter with a setter (`get fullName()` / `set fullName(v)`, a facade over a store or a form field) is part of a component's write API, but the Computed section shows only its name: you can neither see its value nor try a value through it while debugging.

Roadmap feature id: `computed-setters` (roadmap "Next: round 27", item 3; backlog #50, deeper editing slice C). Dependencies: item 2 `builtin-values` (same row building in `debug-values.ts`); round 26 `member-sources`, `watch-nested-paths`, `map-set-editing` are archived.

## What Changes

- A Computed row whose accessor has a setter shows its current value (read when the section loads) and is editable with the property list's editor (string, number, boolean, null, undefined; the invalid-number and invalid-boolean messages).
- The write goes through `setPropertyPath(id, [name], value)`: Aurelia 2 runs `ComputedObserver.setValue` (the setter, then bindings update), Aurelia 1 runs the setter by assignment. The row then re-reads the getter and shows what it returns; a throwing setter shows its message at the row.
- Getter-only rows stay as they are (name only; user decision 2026-12-08). Object and array values are not editable through a setter (user decision). The row keeps Open in Sources, Open in editor, Log changes and Pause when changes.
- One editor: the setter rows reuse `property-list`.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Computed setter rows show and edit their value", "Computed setter writes".

## Impact

`src/hook/component-extras.ts` (`extractComputedProperties`), `src/shared/types.ts` (`ComputedPropertyInfo`), `src/sidebar/components/inspector-view.ts|html` (Computed rows), both fixtures (one getter/setter pair), user guide and Antora. `watch.ts` and `property-path.ts` unchanged. No permission, dependency or pre-hook byte; not a recording path.
