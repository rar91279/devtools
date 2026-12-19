## Context

Code read on HEAD `3aed3495`.

- `src/hook/agent-tools.ts` (6.5 KB source) builds one group with four tools; `install.ts:1147` passes `tree`, `state`, `timeline`, `set` and `raw`. Results go through `mask(value, secret)` (`stringifyHidden` with the Hide values pattern) or the per-row `rows()` check. Errors come back as `{ error }` through `safely()`.
- Existing hook calls the new tools reuse, all in `install.ts` near 550-680: `getErrors` (`errors.list`), `getRouterSnapshot`, `getStoreSnapshot(name?)`, `listContainers`, `listRegistrations(containerId)`, `listResources`, `getApps`, `getPendingActivation(componentId)`, `startProfiling`/`stopProfiling`/`getProfilingStatus` (`profiler.start/stop/status`), `getHostElement(id)` (overlay), `getCustomElementInfo(element)`; recorded warnings are the Timeline's `warnings` rows (`timeline.get()` rows with layer `warnings`).
- `sanitize.ts:71` copies an Error as `{ message, stack, name }` only. `errors.ts` `record()` builds `ErrorEntry` from `messageOf(error)` and the stack; `cause` is dropped.
- `profiler.stop()` returns the whole `ProfileSnapshotV3` and then `reset()`s, so whoever stops takes the recording. The panel's Profiler tab learns of a recording it did not start only when it mounts (`readRecordingState`) and stops its own poll when `status.recording` turns false.
- Hook size at HEAD: `build/hook.js` 248,386 of 249,800 (1,414 left). Round 58 spent about 880 bytes per tool with its wiring; one dispatcher over existing calls is far cheaper per area.

## Verify first

1. **Element input.** Read the chrome-devtools-mcp source (third-party tools, 1.17.0) for how an `inputSchema` declares a DOM element parameter and what `execute` receives. If a declared element arrives as an `Element`, build `aurelia_component_for_element`; if it cannot be found or needs an array or a non-scalar shape, drop the tool, keep only `host` in `aurelia_component_state`, and record it in Results and the backlog. Element outputs (`host`) need no input schema.
2. **Store and router shapes.** Check that `getStoreSnapshot()` with no name and `getRouterSnapshot()` return plain data that `mask()` can stringify (no DOM, no cycles beyond what `stringifyHidden` handles) on both fixtures (unit with the fixtures' shapes). If one holds functions or elements, map it to the fields the panel shows.
3. **Profiler ownership.** Confirm that `profiler.status().recording` is the only signal the panel uses and that the panel's Stop on an agent-started recording returns the profile to the panel (the agent's later `stop` then answers "not recording").

## Decisions

**D1 Error causes (about 120 bytes, stop line 200).** `sanitize.ts`: the Error branch adds `cause` through the same `copy(…, depth + 1)` when `value.cause !== undefined` (depth cap and `[Circular]` stop cycles). `errors.ts`: `record()` adds `causes: string[]`, `messageOf` of up to 5 linked `cause` values, only when there is one. Panel (0 hook bytes): the inspector Errors section and the Timeline error row detail show one muted line "Cause: <message>" per entry, in order. The word is "Cause", not "Caused by", which the Timeline already uses for update causes.

**D2 Name filter (about 100 bytes, stop line 160).** `aurelia_component_tree` gains `name: { type: 'string' }`. With a non-empty name, `trim()` pushes a flat `{ id, name, kind }` for each node whose name contains it (case-insensitive) and still walks the children; the 2000 cap counts visited nodes as today. Without a name the result is unchanged.

**D3 Element and component (about 200 bytes, stop line 300).** `aurelia_component_state` adds `host: deps.host(id)` after masking (an Element or null; `getHostElement`). `aurelia_component_for_element { element }` (only after Verify first 1) answers `{ id, name }` of the element's nearest component through `getCustomElementInfo(element)` with traversal, or `{ error: 'No Aurelia component at this element.' }`.

**D4 Read tool (about 450 bytes, stop line 600).** `aurelia_read { area: enum, id?: string }` with a map from area to an existing call; the result is `mask(result, secret)`:
- `errors`: `getErrors(id)`; `warnings`: Timeline rows of layer `warnings` (with the same "not recording" note as `aurelia_timeline_rows` when off);
- `router`: `getRouterSnapshot()`; `store`: `getStoreSnapshot(id)` (id = store name);
- `services`: `listRegistrations(id)` with an id, else `listContainers()`;
- `resources`: `listResources()`; `apps`: `getApps()`;
- `activations`: `getPendingActivation(id)` (id required; `false` when none). Aurelia 1 has no pending activations; the result says so.
An unknown area or a missing required id returns an `error` that names the areas or the id. Description text names each area in a few words; the enum carries the list, so no per-area schema.

**D5 Profiler tool (about 300 bytes, stop line 380).** `aurelia_profiler { action: 'start' | 'stop' | 'status' }`. `start`: when the profiler already records, answer the status with `note: 'Already recording (started in the panel or earlier).'` and do not take ownership; else `startProfiling()` and remember `mine = true`. `stop`: only when `mine`; else `{ error: 'Not started by an agent. Stop it in the Aurelia panel.' }`; the answer is a summary, one row per activity `{ trigger, ms, spans }` plus `truncated`, masked. `status`: `getProfilingStatus()`. The PO judges start and stop a recording toggle like the panel's, not an app write (no app state changes; recording wraps functions and makes the page slightly slower, which the description says). If the budget runs out, D5 is dropped and recorded first.

**D6 Wording.** Group description: "Read the Aurelia app on this page (components, state, errors, router, store, services, resources, Timeline, Profiler) and set one property." Tool descriptions stay one sentence. Parameters stay scalar.

**D7 Byte budget.** Group A total about 1,170 estimated; allowed about 1,150 (so 250 of the 1,414 stay free). The Developer builds and measures after each of D1-D5 and records bytes in Results. Over a stop line or the group budget: first a byte cut without behaviour change (shared helpers in `agent-tools.ts`, shorter descriptions), else stop the remaining items in reverse order (D5, then D3's element tool) and record each in the backlog with its measured cost. The 249,800 bar is never raised.

New `types.ts`: `ErrorEntry.causes?: string[]`. Contracts: no new debug-host method; the tools call hook functions inside the page.

## Results

Verify first:
1. Element input: not verified. The devtools-mcp third-party tools guide types `inputSchema` as plain `JSONSchema7` and says only that DOM elements are handled through snapshot UIDs; it names no schema form for an element input and not what `execute` receives. `aurelia_component_for_element` is dropped (backlog "Round 69"); `host` (an element output) is built.
2. Store and router shapes: every `aurelia_read` area calls a hook function the panel already reads through the JSON eval transport, so the results are plain data `mask()` can stringify; unit tests cover the store masking.
3. Profiler ownership: moot, the profiler tool was dropped at the budget stop.

Bytes (`build/hook.js`, start 248,386):
- D1 causes: +178 (248,564), after a cut of 41 (the Error copy spreads `cause` instead of a second object literal).
- D2 + D3 host + D4 read: +931 (249,495), after shortening the tree and Timeline tool descriptions and moving the Hide values sentence to the group description. Group A total 1,109 of 1,150; 305 free.
- D5 profiler: built, then removed: it measured 777 bytes on top, over the budget. Recorded in the backlog.
