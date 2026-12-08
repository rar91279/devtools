# Design

## Context

HEAD `6eca505` (names binding, lines not).

- `value-preview.ts`: `BUILTIN_KINDS` is Date, RegExp, URL, Error; `previewValue`, `nested`, `dataEntries` (calls `Object.keys(value)` before stopping at 40 items), `toJson`.
- `debug-values.ts`: `expandDebugValue`, `rangeRows` (groups for arrays, Map and Set since round 26), `setValueOnDebugInfo` (row shape: type, `canEdit`, preview), `getDebugPropertyKeys` (`Object.keys` + `getOwnPropertyNames`, de-duplicated with `indexOf` in `filter`).
- `sanitize.ts` `sanitizeForTransport` copies 30 index keys of a typed array as an object.

## Decisions

**D1 Detection across realms.** Typed arrays and `DataView` by `ArrayBuffer.isView(value)` plus the internal tag (`Object.prototype.toString`), buffers, Weak*, Promise and `Temporal.*` by the internal tag, as `builtinKind` does for Date. No `instanceof`, so values from iframes work.

**D2 Previews.** Typed array: `<Tag>(<length>) [<first items>, …]` with the same 40-item and text caps as arrays, items read by index. `DataView(<byteLength>)`, `ArrayBuffer(<byteLength>)`, `SharedArrayBuffer(<byteLength>)`. Temporal: `<Tag> <String(value)>` through the value's prototype `toString` (a throwing `toString` falls back to the tag). `WeakMap`, `WeakSet`, `WeakRef`, `Promise`: the name, with the row title "Entries of a WeakMap cannot be listed." / "Items of a WeakSet cannot be listed." / "A WeakRef's target is not read." / "A promise's state cannot be read without waiting for it.".

**D3 Rows.** Typed arrays go through `rangeRows` exactly as arrays (one path; group sizes 100 and 10 000 above 10 000). Item edits use the existing path edit; the typed array coerces the number as the page would (writing `"7"` stores 7, `"x"` is refused by the editor's invalid-number message). BigInt arrays: `canEdit: false` (the editor has no BigInt input). `ArrayBuffer` and `SharedArrayBuffer` expand to one read-only row `byteLength`; `DataView` to `byteLength` and `byteOffset`. Temporal, Weak* and Promise: leaf rows.

**D4 Linear keys.** `getDebugPropertyKeys` builds the result with a `Set` for every object. Typed arrays never reach it (D3).

**D5 Payloads.** `sanitizeForTransport` and `toJson`: typed arrays as arrays (`MAX_ARRAY` and the 1 MB cap as for arrays; BigInt items as strings as today's BigInt rule), `ArrayBuffer`/`DataView` as `{ byteLength }`, Temporal as its string, Weak* and Promise as `"[WeakMap]"` etc.

**D6 Fixture.** Both fixtures gain a `?values` flag rendering `value-zoo` with `bytes = new Uint8Array(1024)`, `samples = new Float64Array(1_000_000)`, `buffer = new ArrayBuffer(16)`, `cache = new WeakMap()`, `ready = Promise.resolve(1)` and, when `globalThis.Temporal` exists, `day = Temporal.PlainDate.from('2026-12-08')`; a text binding shows `bytes[0]` (re-rendered by a button "Read bytes" because typed array writes are not observed). Check first that no other flag is named `values`.

## Measurement

Page time of selecting `value-zoo` and of expanding `samples` (median of 7), before and after; panel heap after collection with `samples` expanded. Not a recording path.

## Risks

- `Temporal` may be missing in the test Chromium; the e2e guards on `globalThis.Temporal` and the unit test uses a stub with the `Temporal.PlainDate` tag and a prototype `toString`.

## Results

- The test Chromium and bun both have `Temporal`, so the unit tests use a real `Temporal.PlainDate` and the e2e checks `day` (guarded on `globalThis.Temporal`). A thrown `toString` falls back to the tag (unit test with a stub).
- Item edits needed no change in `property-path.ts`: a typed array index is an own writable data property, so the existing `parent[key] = value` stores it and the array coerces it.
- Found while building: a typed array row has type `array`, so the panel offered Add item on it and Delete on its items, which a fixed-length array refuses. Rows of a typed array and its groups now carry `fixedSize`; the property list hides Add item and Delete for them. The requirement "Typed array rows" says so.
- Weak collections and promises carry their reason in a new optional row field `title`, shown under the value on hover.
- Measurements are in tasks.md 1.1 and 4.3: selection 38.2 to 0.5 ms (Aurelia 2) and 35.2 to 0.3 ms (Aurelia 1); expanding a million items from about 27 minutes to 0.5 ms.
