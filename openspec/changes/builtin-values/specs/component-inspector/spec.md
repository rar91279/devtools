## ADDED Requirements

### Requirement: More built-in values are readable
The inspector, the Store and Messaging payloads and Copy SHALL show typed arrays as `<Tag>(<length>) [<first items>, …]`, `DataView`, `ArrayBuffer` and `SharedArrayBuffer` as `<Tag>(<byteLength>)`, every `Temporal.*` value as `<Tag> <its string>`, and `WeakMap`, `WeakSet`, `WeakRef` and `Promise` by name with a title saying why nothing is listed, on Aurelia 1 and Aurelia 2, also inside one-line previews.

#### Scenario: Preview texts [unit]
- **WHEN** `previewValue` gets `new Uint8Array(1024)`, `new Float64Array([1, 2, 3])`, `new ArrayBuffer(16)`, `new DataView(new ArrayBuffer(16))`, a `Temporal.PlainDate` for 2026-12-08 (or a stub with that tag and prototype `toString`), `new WeakMap()`, `new WeakSet()`, `new WeakRef({})` and `Promise.resolve(1)`
- **THEN** it returns `Uint8Array(1024) [0, 0, 0, …]` (capped as arrays), `Float64Array(3) [1, 2, 3]`, `ArrayBuffer(16)`, `DataView(16)`, `Temporal.PlainDate 2026-12-08`, `WeakMap`, `WeakSet`, `WeakRef` and `Promise`

#### Scenario: Large typed array preview stays cheap [unit]
- **WHEN** `previewValue` gets a `Float64Array(1_000_000)`
- **THEN** `Object.keys` is never called on it and the call takes under 1 ms

#### Scenario: Payload and Copy [unit]
- **WHEN** `sanitizeForTransport` and `toJson` get a `Uint8Array([1, 2])`, a Temporal stub and a `WeakMap`
- **THEN** they give `[1, 2]`, the Temporal string and `"[WeakMap]"`

### Requirement: Typed array rows
A typed array row SHALL expand like an array (items in groups of 100, groups of 10 000 above 10 000 items); its numeric items SHALL be editable in place and store the number as the page would; `BigInt64Array` and `BigUint64Array` items SHALL be read-only; a typed array row SHALL offer no Add item and its items no Delete. An `ArrayBuffer` or `SharedArrayBuffer` row SHALL expand to a read-only `byteLength` row, a `DataView` row to `byteLength` and `byteOffset`.

#### Scenario: Million items [unit]
- **WHEN** a `Float64Array(1_000_000)` row is expanded
- **THEN** it shows 100 groups of 10 000 items

#### Scenario: Item edit [unit]
- **WHEN** item 0 of a `Uint8Array` is set to `7` through the path edit
- **THEN** the array holds 7 at index 0

#### Scenario: BigInt items [unit]
- **WHEN** a `BigInt64Array` row is expanded
- **THEN** its item rows have `canEdit: false`

#### Scenario: Value zoo in Chrome [e2e]
- **WHEN** on each fixture with `?values` the user selects `value-zoo`, expands `bytes` and sets `bytes[0]` to 7
- **THEN** the previews read as above, `bytes` shows groups starting `[0 … 99]`, and after "Read bytes" the page shows 7

### Requirement: Values that cannot be listed
`Temporal` values, `WeakMap`, `WeakSet`, `WeakRef` and `Promise` rows SHALL NOT be expandable or editable.

#### Scenario: WeakMap row is a leaf [unit]
- **WHEN** a component property holds `new WeakMap()` and the hook describes it
- **THEN** the row has no expansion and `canEdit` is false

### Requirement: Linear key listing
Listing an object's own keys for its rows SHALL take time linear in the number of keys.

#### Scenario: Fifty thousand keys [unit]
- **WHEN** `getDebugPropertyKeys` gets an object with 50 000 own keys
- **THEN** it returns 50 000 keys without an `indexOf` de-duplication, in under 50 ms
