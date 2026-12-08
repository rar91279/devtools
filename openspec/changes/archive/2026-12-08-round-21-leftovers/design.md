# Design

## Context

Checked at `606a37f` (round 21 built and QA-verified, not archived) and against the audit (`docs/team/audit-perf-memory.md`, line numbers there are hints, names are binding).

- `src/hook/debug-values.ts` `setValueOnDebugInfo` writes `debugValueLookup[debugInfo.debugId || getNextDebugId()] = { instance, expandableValue, … }`; nothing deletes. Readers: `install.ts` `copyValueForId`, `getExpandedDebugValueForId`. Writers run for every property row of every `extractControllerInfo` (selection, `getComponentByKey`, the 500 ms fallback property poll `SidebarDebugHost.getPropertySnapshot`, which keeps no debug ids) and for every expansion.
- `install.ts` `getInstanceId` adds `instanceRegistry.set(id, WeakRef)`; `getStoredController` deletes only an id that is looked up after its controller is gone; `findByViewModel` scans the whole Map.
- `updates.ts` `recent: Map<id, Array<{ t, binding }>>` keeps the binding strongly; cleared on disable and `onDevtoolsClosed`, pruned only by `drop(ids)` from the tree observer.
- `install.ts` DevTools-closed listener (`devtools-closed` message) turns off streaming, pending activations, tree observer, performance track, update highlighting, origins, profiler, leak check; not `messageLog` (recording set by `MessagingTab`) and not the store log (`store.ts` `recording = true` by default; middleware registered by `getStoreSnapshot` → `attach`, never removed). `MessagingTab.pollMessages` already turns recording back on when the hook answers `recording !== !paused`; `StoreTab` calls `configureStoreLog` only in `togglePause`.
- `property-list.ts` `convertEditedValue` `case 'null' | 'undefined'`: `rawValue === type` keeps the row's own type; any other text goes through `parseNewValue` (JSON, else the text), so `undefined` typed on a `null` row is the string "undefined".
- `expression.ts` `evaluateAstNode` handles `AccessThis`, `AccessScope`, `AccessMember`, `AccessKeyed`, `PrimitiveLiteral` (Aurelia 2 `$kind`). Aurelia 1 (`aurelia-binding`) names the constant node classes `LiteralPrimitive` and `LiteralString` (read through `constructor.name`).
- `router.ts` `testV1` returns `{ …result, child }` when an open child router answers, dropping the `rest` (`params.childRoute`) it passed down; `router-tab.ts` `describeTest` computes `parentLength` by `segmentCount(level.route)` (`shortcut:` comment) and slices the path with it.
- `inspector-view.ts` Definition rows: `row('Has slots', yesNo(d.hasSlots))`. `hasSlots` is true only for shadow-DOM `<slot>` (runtime-html `Controller._hydrate`); `au-slot` never sets it.
- `messaging-tab.ts` `subTabChanged` stops the poll for Subscribers; the snapshot is read on show, Refresh, navigation and `navigation-end`.
- Scope chain view: `inspector-view.html` `scope-frame` with class `beyond`, `scope-divider` "Reached only with $parent", `with` frames labelled `with.bind="<expr>"` (`scope-chain.ts`). The v2 fixture `?scopes` has `role-chip` in `repeat.for` inside `repeat.for="team of teams"` and one in `with.bind="selectedTeam"`.

## Decisions

**D1 Bookkeeping.** Tick 6.4 in `scope-chain`, `data-flow-scopes`, `editing-gaps`, `aurelia1-router-details`, `round-20-leftovers` and 3.4 in `soak-check`, each with "(reviewed and approved in the round 21 workflow, 2026-12-07)".

**D2 Debug values bounded (audit F1).**
- Stable ids: a `WeakMap<object, Map<string, number>>` gives the same debug id to the same owner object and row name (the owner is the instance or the expanded value, the name the property or key), so re-reading a component overwrites its entries instead of adding new ones. Rows with no object owner get a fresh id as today.
- Bounded by component: each top-level read (`extractControllerInfo` entered from `getCustomElementInfo`, `getComponentByKey`, `getNodeBindingInfo`, the tree builders) sets the current root (the instance id); every entry written during it, and every expansion of one of its entries, is tagged with that root. A small LRU of roots keeps the last 16 roots read; when a root falls out, its entries are deleted.
- Leak check: when Check collects (`collectLeakGarbage`, before its allocation round), entries whose root is a component the check saw removed (`leakCheck.removedIds()`, no `WeakRef` read) are deleted, and the live watch (`watcher.unwatchComponent`) of those ids ends. Built this way after the e2e showed that reading a removed controller through its `WeakRef` (`getControllerByInstanceId`) right before the collection keeps it alive for that collection, and that the selected component's live watch and the unused `hooks.currentElement` / `currentAttributes` (deleted) also held it. A component's re-read during a read writes the same ids; a read's top-level rows that are not written again (rows of fresh objects such as Scope chain values) are deleted at the end of the read, expansions stay until the root goes. Scope chain and node binding reads use their own roots (`<id>#scope`, `node:<nodeId>#scope`, `node#binding`).
- A deleted id expands to nothing (`getExpandedDebugValueForId` answers `null`, the row stays closed) and copies `null`, as today for an unknown id. Only components not read in the last 16 reads are affected; the inspector re-reads on selection.

**D3 Instance ids released (audit F6).** When `FinalizationRegistry` exists, `getInstanceId` registers the controller with its id; the callback deletes the id from `instanceRegistry` if it still maps to a dead ref. Without it, today's behaviour.

**D4 Track updates ring weak (audit F17).** `recent` holds `{ t, ref }` with a `WeakRef` to the binding (strong only when `WeakRef` is missing); `recent(componentId)` and `last` skip dead refs; describe at read time as today.

**D5 Recording stops when DevTools closes (audit F2).** The close listener also calls `messageLog.configure({ recording: false })` and the store log's `configureStoreLog({ recording: false })`, each in its own `try`. `StoreTab` sends `configureStoreLog({ recording: !this.paused })` after every successful snapshot read, so reopening DevTools resumes recording without a click. Messaging needs no change (its poll re-enables).

**D6 The word undefined.** In `convertEditedValue` `case 'null' | 'undefined'`, a trimmed `undefined` sets `undefined` (type `undefined`) and a trimmed `null` sets `null` on either row type. To store the text, type `"undefined"` (JSON string), as for any other quoted string. Other types are unchanged.

**D7 Aurelia 1 literals.** `evaluateAstNode` treats `LiteralPrimitive` and `LiteralString` like `PrimitiveLiteral` (`expr.value`).

**D8 Check match split.** `testV1` keeps `rest` next to `child` (`{ …result, rest, child }`). `describeTest` takes the consumed part as the path without the last parent's `rest` suffix (leading and trailing `/` trimmed) and the unmatched part as that `rest`; when a parent has no `rest` (Aurelia 2 single level), the segment count stays. The `shortcut:` comment goes. `levelsOf` and the "is ignored" / "open … to check" notes read only the last level's `rest`, so they do not change; the first task checks every reader of `rest`.

**D9 Native <slot> row.** The Definition row reads `Native <slot>` with the title `Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.`; value Yes/No/– as today.

**D10 Live subscriber counts.** While Subscribers is visible and recording is on, the tab keeps the existing message poll (`MESSAGE_POLL_MS`, one read in flight, no second timer); when a poll returns new entries, it reads the messaging snapshot once (coalesced with the navigation-end read, at most one read per poll). Hidden or paused: no poll, as today. The Messages view is unchanged.

**D11 Scope chain e2e.** In `scope-chain-devtools.spec.ts`, on `?scopes`, select the `role-chip` inside `with.bind="selectedTeam"`: the Scope chain has a frame labelled `with.bind="selectedTeam"`. Its parent component is `app`, the root, so it has no frame past a boundary; the divider and the dimmed frames are checked on the same page with `counter-badge` (inside `counter`): one separator "Reached only with $parent" and only the `app view-model` frame carries `beyond`. Assertions read text and attributes, never whole elements. (Adjusted while building: the `with` chip alone shows no divider.)

## Copy

- Definition row: `Native <slot>`; title `Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.`
- User guide null and undefined editing: `Type undefined or null to set that value; type "undefined" in quotes for the text.`
- Messaging Subscribers (guide): `While recording, the published count and last time follow new messages.`

## Risks

- D2 changes when an old id stops expanding; the LRU size (16) covers the panel and the Elements pane reading different components plus the fallback poll (which re-reads the same root). Unit tests pin it.
- D2 stable ids must not let an expansion of one owner overwrite another's entry: the key is the owner object, not the name alone.
- D5: a user who paused the Store log keeps it paused (the tab sends `!paused`).
- D8 touches Aurelia 1 router code: Aurelia 1 specs three times.
