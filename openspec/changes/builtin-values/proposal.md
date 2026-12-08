## Why

A typed array, `ArrayBuffer`, `Temporal` value, `WeakMap`, `WeakSet`, `WeakRef` or `Promise` in a property reads as `{}` or as an object with numbered keys. Worse for performance and memory: a large typed array (an image buffer, a `Float32Array` of audio samples) costs the page a full `Object.keys` list on every selection (`value-preview.ts` `dataEntries`) and a quadratic key de-duplication on expand (`debug-values.ts` `getDebugPropertyKeys` uses `indexOf` inside `filter`), which can freeze the app while it is inspected.

Roadmap feature id: `builtin-values` (roadmap "Next: round 27", item 2; backlog #121). Dependencies: none (round 26's `rangeRows` changes are archived).

## What Changes

- Previews like the Console: `Uint8Array(1024) [0, 0, 0, …]` (first items read by index, never `Object.keys`), `DataView(16)`, `ArrayBuffer(16)` / `SharedArrayBuffer(16)`, `Temporal.PlainDate 2026-12-08` for every `Temporal.*` tag, and `WeakMap`, `WeakSet`, `WeakRef`, `Promise` by name with a title that says why there is nothing to list.
- Typed arrays expand like arrays (groups of 100, of 10 000 above 10 000 items); numeric items are editable in place, `BigInt64Array`/`BigUint64Array` items read-only. `ArrayBuffer` expands to `byteLength` only; Temporal, Weak* and Promise do not expand.
- `getDebugPropertyKeys` de-duplicates with a `Set` (linear) for every object.
- Payloads and Copy: typed arrays as arrays (array caps apply), Temporal as its string, Weak* and Promise as `[WeakMap]` etc.
- Guide: a short "Built-in values" list in the Inspector chapter. Shared by Aurelia 1 and 2.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "More built-in values are readable", "Typed array rows", "Values that cannot be listed", "Linear key listing".

## Impact

`src/shared/value-preview.ts`, `src/hook/debug-values.ts`, `src/hook/sanitize.ts`, possibly `src/sidebar/format.ts` (`typeClass`), both fixtures (a `?values` flag with a `value-zoo` element), `docs/user-guide.md`, Antora Inspector page. No permission, dependency or pre-hook byte; not a recording path.
