## Context

Four independent items. Findings 2 and 4 are cost fixes and get a before/after measurement; findings 3 and 5 are correctness and cost of one call.

Contracts (architecture section 4): the push payload `PropertyChangedPayload` (`Omit<PropertyChangeRecord, 'componentKey'>`) gains the optional `newType`; `types.ts` addition: `newType?: string` on `PropertyChangeRecord`. No new hook method.

## Decisions

### D1 Own aggregators cached until the tree changes (finding 2)

In `install.ts` one `let ownAggregators: OwnInstance[] | null = null` and `const childAggregators = () => (ownAggregators ??= services.ownInstances(isEventAggregator))`, used by both `childAggregators` deps (lines 331 and 340). The tree-change `emit` (lines 275-277) and the `au-started`/`au-stopped` app events set it to `null`. In `message-log.ts` `get()` drops `misses = new WeakSet()`; `misses` is also cleared where the cache is (tree change, app start), through a `forgetMisses()` on the log called from the same place, so the spec case "a child aggregator that publishes before the tree lists it" still works. The tree observer already batches a mutation burst into one change, so a busy app costs at most one walk per burst.

Measurement (record in Results): a unit bench with 5000 fake component containers: count `componentContainers` visits (or registration reads) for 20 Messaging snapshot reads with new messages between them, before and after (expected 20 walks to 1); and for an aggregator outside DI, 20 `get()` plus publish pairs: walks during publish before and after (expected 20 to 0). Also the wall time of the 20 reads with `performance.now()`.

### D2 Pushes carry the row type (finding 3)

One helper `rowType(value)` in `src/hook/sanitize.ts` with the rules row reads use in `debug-values.ts` (`null`, `undefined`, `array` for arrays and array-likes the reader treats as arrays, `map`, `set`, `date` for a `Date`, else `typeof`); `debug-values.ts` keeps its own branch order but its type results must match the helper on the same values (a table test over both). The watcher adds `newType: rowType(newValue)` to each `property-changed` payload; `serializePropertyValue` returns `type: rowType(value)` so `getPropertySnapshot` types match, and the debug host's poll diff copies `newType: newProp.type` into each change. `pushedType(value, current, newType?)` returns `newType` when given, except that `object` does not replace a decorated row type the rule never yields (`binding`, `node`, `context-*`); without `newType` (older payloads) it keeps today's guess. `pushedValue` then formats a `date` row as today; a `string` row shows `'tomorrow'` as text.

Expandable rows: the debug entry behind a row still holds the old value, so a row whose type moves from a plain type to `object`, `array`, `map` or `set` sets `canExpand` and the shell re-reads the selected component once per push batch through the read reselect already uses (the developer greps it; no new hook method), which gives the row a fresh `debugId`. Editing: a `date` row from a push is edited with the date field (`setDatePath`), so nothing writes a string into a Date.

### D3 Aurelia 1 child controllers once per build (finding 4)

`v1Children` splits into `collectV1Children(controller, deps)` (the one DOM walk: `view` siblings and `querySelectorAll('*')`, de-duplicated, without the `listed` filter) and the per-property loop over that list (applying `listed` and `reads`). `buildDataFlow` computes the list lazily once (`??=` on first Aurelia 1 downstream) and passes it to `downstream`. Same hops, same order.

`loadReactivity` gets `reactivityLoading` and `reactivityAgain` flags: a call while one runs sets `reactivityAgain` and returns; when the run ends and the flag is set, it clears it and runs once more (for the current `componentKey`). The 150 ms throttle stays.

Measurement (record in Results): a unit bench, Aurelia 1 root with 30 properties and 5000 elements: count `querySelectorAll` calls and elements visited per `buildDataFlow`, before and after (expected 30 scans to 1), and the time per build; the `HOOK_MEASURE=1` "Data flow, 1000 components" line for v1 (5.3 ms in round 49) before and after.

### D4 Plugin rows cut before sanitizing (finding 5)

`rows()`: `raw.filter(isObject).filter(label is string).slice(0, MAX_ROWS + 1).map(...)`; `table()`: `raw.rows.filter(Array.isArray).slice(0, MAX_ROWS + 1).map(...)`. `normalize`'s `cap` then sees 201 rows and sets `truncated`. The filters stay before the slice so invalid rows do not use up the cap, as today.

## Risks / Trade-offs

- D1: a page whose tree changes constantly still walks once per burst while Messaging is read; that is the cost the tree reload already pays.
- D2: a pushed `NaN` arrives as JSON `null` with `newType: 'number'`, so the row shows `null` as a number until the next read (today it turns into a `null` row); the "Pushed NaN" row in the backlog stays not picked.
- D2 re-read on a type change costs one component read per batch, only when a row changes kind.
- D3: the lazily collected list is per build, so children added during one build are not seen until the next, the same as today's 150 ms cadence.

## Results

- D1, bench with a child-aggregator lookup that reads 5000 containers with six registrations each (`bun test`, happy-dom): 20 Messaging snapshot reads with a new message before each walked the containers 40 times in 8.1 ms before (20 snapshot reads plus 20 publish lookups after the snapshot's `ensurePatched` cleared the misses) and once in 2.2 ms after. 20 `get()`/publish pairs of an aggregator outside DI walked 20 times (2.1 ms, inside the app's `publish`) before and 0 times (0.1 ms) after.
- D1 deviation: the cache lives in `message-log.ts` (`childAggregators()` and `treeChanged()`, which also clears the misses) instead of a variable in `install.ts`, so it is unit-testable; `install.ts` passes `messageLog.childAggregators` to the Messaging deps and calls `treeChanged` from the tree-change `emit` and on `au-started`/`aurelia-composed`. The existing test "looks a miss up again after the next log read" became "keeps a miss across log reads until the app starts", as the modified requirement says.
- D2: `rowType` matches the row read on null, undefined, array, typed array, Map, Set, Date, number, string, boolean, bigint, symbol, function and object (table test in `tests/hook-debug-values.spec.ts`). A row that turns into an object or collection gets `canExpand` (and loses `canEdit`) at once and the shell reads the selected component again through `selectComponentByKey`, once per push batch, once per poll and once per shown-again refresh. E2e (2.4) needed no fixture code: `date-edit-devtools.spec.ts` sets `plain-note.text` to `null` and then to a `Date` through `$au0`; on the old build the row showed `"2026-12-07T10:00:00.000Z"` as text, now it shows `Date …` and opens the date and time field, on Aurelia 2 and 1.
- D3, bench (Aurelia 1 root, 30 properties, 30 child components, 5000 elements, happy-dom): 150930 elements visited and 1.87 ms per `buildDataFlow` before, 5031 and 0.52 ms after; `querySelectorAll` calls 30 to 1 (unit test). `HOOK_MEASURE=1` "Data flow, 1000 components", Aurelia 1 `app`: median 5.40 ms before, 2.00 ms after; Aurelia 2 unchanged (0.70 and 1.10 ms).
- D3 in-flight guard: keyed by component, so selecting another component during a load starts its load at once; the throttle test "keeps reloading while changes arrive every 100 ms" now lets each load finish before the next tick.
- D4: 10000 rows and 10000 table rows sanitize 2 x 201 values; 50 invalid rows before 200 valid ones keep all 200, not truncated.
