## Context

Read on HEAD `bb7b71d3`. Bytes (built): `build/hook.js` 254,206, `hook-plugins.js` 16,707, pre-hook 3,714. Panel-side only.

At HEAD (all open):
- `inspector-view.html:156-162` Properties opens from `expandedSections.properties` (stored, default open) for every component; `BUILT_IN_TEMPLATE_CONTROLLERS` (`inspector-view.ts:56`) knows the built-in names.
- `inspector-view.ts:1497` `bindingModeLabel` returns "event" for listeners; the row head already shows the kind "event" (`BINDING_TYPE_LABELS.listener`).
- `inspector-view.html:560-563` binding detail: Type, Mode, Value, Bound.
- `inspector-view.ts:1346` `currentContainerLabel` falls back to "current".
- `inspector-view.ts:627` `starTitle` "Star <key>"; `aria-label="Star ${starKey}"`.

## Verify first

1. Unit for each item at HEAD; each must fail first.
2. Check that a closed Properties section still counts and filters (search finds a property inside a closed section and opens it, as for other closed sections).
3. Grep `e2e/` and `e2e/docs/` for "Bound", the binding detail "Type", ".binding-mode" on listeners, "current" in the container hierarchy and the Star title.

## Decisions

**D1 Closed for built-ins.** A per-selection flag `builtInPropertiesOpen` (reset on each selection, not stored); the Properties header and body read `propertiesOpen`, a getter that returns the flag for a built-in template controller and `expandedSections.properties` otherwise; the toggle writes the flag for built-ins and the stored state otherwise. The template reads the getter, which reads both states itself (CLAUDE.md observation rule).

**D2 No mode on listeners.** The mode span is not rendered for `binding.type === 'listener'`; `bindingModeLabel` loses its listener branch.

**D3 Binding detail.** Value always; "Bound no" only when `!binding.isBound`.

**D4 Container name.** `ownerName || this.headerName || 'this component'`.

**D5 Star title.** `${starred ? 'Unstar' : 'Star'} every ${starKey} on this site`; aria-label unchanged.

## Not done

- Moving built-in Properties into Internals: user Q3 no.
- 3.9 condition expressions: change `controller-condition`.
