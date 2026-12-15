## Why

The fifth audit (2026-12-15, `audit-round-50.md`) found two Should fix and two Nice to have items in the hook and the inspector. None was reproduced in a browser; each gets a failing test first.

2. (Should fix) Messaging walks every component container on each burst (`src/hook/services.ts:300-310` `ownInstances`; `src/hook/message-log.ts:135-146`, reset at `:228`; `src/hook/messaging.ts:108` through `src/panel/tabs/messaging-tab.ts:352`). A: with the Subscribers view open while recording, each poll with new messages walks about 5000 components (about 30k registration reads). B: an app event aggregator outside DI: `getMessageLog` clears `misses` on every panel read, so the next publish runs `ensurePatched` and the full walk inside the app's `publish`.
3. (Should fix) A pushed value on a row that held a primitive keeps the guessed type (`src/sidebar/format.ts:62-71`, `src/hook/watch.ts:32-39`, `src/sidebar/devtools-shell.ts:690-697`): `null` to `new Date()` becomes an editable string row (editing writes a string into app state); `null` to an object stays type `null`, not expandable; a date row replaced by `'tomorrow'` shows "Date tomorrow". The poll path pushes "Date …" as a string too.
4. (Nice to have) Aurelia 1 Reactivity scans the component DOM once per property every 150 ms (`src/hook/reactivity.ts:503-507`, `512-537`, per property at `:601`; `src/sidebar/components/inspector-view.ts:914-923`, `739-749`): a root component with 30 properties and 5000 elements reads about 150k elements per reload, and `loadReactivity` has no in-flight guard.
5. (Nice to have) Plugin rows are sanitized before the 200-row cap (`src/hook/plugins.ts:50-63`, `75-77`).

Roadmap feature id: `push-type-and-load` (roadmap "Next: round 50", item 3). Dependencies: runs after `editor-reopen-focus` (both touch `property-list.ts` `applyPushedValue`).

## What Changes

- The hook caches `ownInstances(isEventAggregator)` and clears it on a tree change and on app start; `getMessageLog` no longer clears `misses` (the reset on app start stays, and a tree change resets it too, so a child aggregator that publishes before the tree lists it is still found).
- `property-changed` payloads and the poll diff carry `newType`, computed with the row-read rules (`null`, `undefined`, `array`, `map`, `set`, `date`, else `typeof`); `applyPushedValue` and `onPropertyChanges` use it when present; a row that becomes expandable is read again so it can open.
- Aurelia 1 `buildDataFlow` collects the child controllers in the component's view once and every property's downstream uses that list; `loadReactivity` skips a call while one runs and runs one trailing read afterwards.
- Plugin `rows()` and `table()` slice to `MAX_ROWS + 1` after the cheap filters and before sanitizing; `truncated` stays right.

No new permission, dependency or manifest change. The pre-hook is not touched; `hook.js` may grow by a few hundred bytes.

Aurelia 1: finding 2 covers both versions (Aurelia 1 child containers and `EventAggregator`); finding 3 covers both (the v1 watcher and the poll fallback); finding 4 is Aurelia 1 only (the in-flight guard is shared); finding 5 is version-independent.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `message-bus-inspection`: own aggregators cached until a tree change; misses kept across log reads.
- `component-live-state`: pushes carry the row type.
- `reactivity-inspection`: Aurelia 1 child controllers read once per build.
- `reactivity-section`: one Data flow load at a time.
- `plugin-api`: rows cut before sanitizing.

## Impact

- `src/hook/install.ts` (cache and its reset in the tree-change `emit` and on `au-started`), `src/hook/message-log.ts` (`get()`), `src/hook/services.ts` (unchanged API), `src/hook/watch.ts`, `src/hook/sanitize.ts` (`serializePropertyValue` type, one row-type helper shared with `debug-values.ts`), `src/shared/types.ts` (`newType?: string` on `PropertyChangeRecord`), `src/sidebar/sidebar-debug-host.ts` (poll diff), `src/sidebar/format.ts` (`pushedType`), `src/sidebar/components/property-list.ts` (`applyPushedValue`), `src/sidebar/devtools-shell.ts`, `src/hook/reactivity.ts`, `src/sidebar/components/inspector-view.ts`, `src/hook/plugins.ts`.
- Tests: `tests/hook-message-log.spec.ts`, `tests/hook-messaging.spec.ts`, `tests/hook-watch.spec.ts`, `tests/format.spec.ts`, `tests/property-list.spec.ts`, `tests/hook-data-flow.spec.ts`, `tests/inspector-reactivity.spec.ts`, `tests/hook-plugins.spec.ts`; e2e for null to Date in `e2e/tests/date-edit-devtools.spec.ts` if the fixture can set it.
- Docs: none beyond `openspec/specs` (no user-visible wording changes).
