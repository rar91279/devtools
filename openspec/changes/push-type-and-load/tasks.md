# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. Never assert DOM elements with `toBe`/`toEqual`. No new dependency, permission or manifest change; the pre-hook is not touched. Runs after `editor-reopen-focus`. Commit each finished task.

## 1. Messaging own-instance cache (finding 2, Should fix)

- [x] 1.1 Before measurement (design D1): unit bench with 5000 fake component containers, 20 snapshot reads with new messages, and an outside-DI aggregator with 20 `get()`/publish pairs; record walks and time in Results.
- [x] 1.2 Failing unit tests (delta scenarios "Log reads keep the miss", "Late child aggregator", "Reads between tree changes", "Tree change refreshes") in `tests/hook-message-log.spec.ts` and `tests/hook-messaging.spec.ts`, Aurelia 2 and an Aurelia 1 child container.
- [x] 1.3 Design D1 in `install.ts` and `message-log.ts`; 1.2 passes; "One lookup" and "Late app" stay green; after measurement recorded.

## 2. Pushed row type (finding 3, Should fix)

- [x] 2.1 Failing tests: `tests/hook-watch.spec.ts` payload `newType: 'date'` for `null` to `new Date(0)` on v2 and v1 view-models; a table test that `rowType` and the `debug-values` row read agree on `null`, `undefined`, array, Map, Set, Date, number, string, boolean, bigint, symbol, function, object; `tests/format.spec.ts` `pushedType` with `newType` (including `binding` kept for `object`).
- [x] 2.2 Failing rendered tests in `tests/property-list.spec.ts` / the shell spec: null to Date gives an editable date row; date to `'tomorrow'` gives a string row; null to object re-reads the component once and the row expands; poll fallback change carries `newType`.
- [x] 2.3 Design D2: `rowType` in `sanitize.ts`, watcher payload, `serializePropertyValue`, `newType?` in `types.ts`, the poll diff in `sidebar-debug-host.ts`, `pushedType`, `applyPushedValue`, `onPropertyChanges`, the re-read on a kind change; grep every `pushedType` and `serializePropertyValue` caller; 2.1 and 2.2 pass; "Pushed dates keep their row" stays green.
- [x] 2.4 E2e if the fixture can do it without new fixture code (a component field that goes from `null` to a `Date` on a button): the row becomes a date row with the date field; otherwise record why not in Results.

## 3. Aurelia 1 Data flow cost (finding 4, Nice to have)

- [x] 3.1 Before measurement (design D3): unit bench, Aurelia 1 root with 30 properties and 5000 elements: `querySelectorAll` calls, elements visited and ms per `buildDataFlow`; `HOOK_MEASURE=1` "Data flow, 1000 components" v1 line; record in Results.
- [x] 3.2 Failing unit test in `tests/hook-data-flow.spec.ts` (delta scenario "Many properties": one scan, same hops as before).
- [x] 3.3 Design D3 in `reactivity.ts`; 3.2 passes; every existing Aurelia 1 data-flow test stays green; after measurement recorded.
- [x] 3.4 Failing fake-timer test in `tests/inspector-reactivity.spec.ts` (delta scenario "Slow load"), then the in-flight guard in `inspector-view.ts`; the throttle tests stay green.

## 4. Plugin rows cap (finding 5, Nice to have)

- [x] 4.1 Failing tests in `tests/hook-plugins.spec.ts` (delta scenarios "Ten thousand rows" with a counting `sanitize`, "Invalid rows do not use the cap", the same for table rows), then design D4; the "Limits" scenario stays green.

## 5. Check

- [x] 5.1 Fill design Results; sync the delta specs into `openspec/specs`; `openspec validate push-type-and-load --strict`.
