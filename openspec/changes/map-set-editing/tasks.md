# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. `dist/build/prehook.js` stays byte-identical (3753 bytes). Page-facing code inside `try`, the page's error rethrown unchanged.

## 1. Path consumers first

- [x] 1.1 (already pinned by `property-path`, `hook-console-refs`, `format` and `property-list` specs, green at the start) Baseline tests that pin today's behaviour of every path consumer (edit, add, delete, Log to console, Copy) with string and number segments; green on the starting commit.
- [x] 1.2 Failing unit first (D1/D2): `flattenProperties` gives a Map entry and a Set item `{ entry, id }`; `run` resolves it by the original key (object keys by identity); a key deleted or moved in between answers "The value at roleCounts[2] is no longer there" and writes nothing; Log to console on an entry still resolves.

## 2. Hook writes

- [x] 2.1 Failing unit first (D3): editing `roleCounts` entry `admin` to 5 calls `Map.prototype.set` with the original key; Add entry with an existing key replaces the value; Delete removes by the original key; Set Add and Delete call `add`/`delete`; frozen Map refused as today.
- [x] 2.2 Implement D1-D3 (`types.ts`, `debug-values.ts`, `property-path.ts`, `console-refs.ts`, `format.ts`).

## 3. Panel

- [x] 3.1 Failing unit first (D4): Map entry rows are editable; Map rows offer Add entry with "New entry key" and "New entry value"; Set rows offer Add item; entries and items offer Delete; keys and Set items are not editable.
- [x] 3.2 Implement D4 (`property-list.ts|html`).

## 4. E2E

- [x] 4.1 v2 fixture `?scopes`: edit a `teams[0].roleCounts` value and the page's rendered count changes; add and delete an entry. Aurelia 1 fixture's Map and Set (from `live-map-set`): edit, add, delete, three times.

## 5. Close

- [x] 5.1 User guide and Antora `components.adoc`: Maps and Sets leave the read-only list; Add entry, Add item and Delete on them.
- [x] 5.2 Sync spec `component-live-state`; `openspec validate map-set-editing --strict`.
- [x] 5.3 Senior Engineer code-quality review; fix should-fix findings. (Approved, no actionable finding.)
- [x] 5.4 `bun run build` so `dist/` is current.
