# Performance and memory audit (2026-12-07)

Read-only audit by a senior Aurelia 2 / TypeScript reviewer. Priority: performance and memory first, idiomatic style second. Checked against installed @aurelia/runtime 2.0.0-rc.2 dist. Nothing was run.

## Summary
- Two real problems inside the inspected app keep going after DevTools closes: the hook's `debugValueLookup` is never cleared and holds strong refs to view-models, values and controllers; and once a panel has been opened, the message log and store middleware keep recording on every publish/dispatch until reload.
- Several per-event hook paths do far more work than needed: full tree walk on a v2 owner-cache miss, stack parsing per subscriber per publish, full JSON clone of app state per dispatch, full component-tree build per DOM mutation burst while streaming.
- UI: rc.2 caches template-bound getters (ComputedObserver), but getters reading other getters re-run them in full, the proxy installs observers on every element of big lists, and hidden tabs stay bound and keep working. Timeline (up to 5000 rows) is not virtualised; property-list repeat is not keyed.

## Findings (most impactful first)

F1 · hook · leak/memory · src/hook/debug-values.ts:262-269 (via component-info.ts:267-467, install.ts:130). Every setValueOnDebugInfo writes debugValueLookup[newId] = { instance, expandableValue, ... }; nothing deletes entries. Runs for every property row of every extractControllerInfo (each selection, getComponentByKey, the 500 ms fallback property poll sidebar-debug-host.ts:1025, convertObjectToDebugInfo(controller)). Grows without limit, strongly retains view-models/controllers/values incl. detached components, so the extension causes leaks its own Leak check reports. Fix: generations; on each top-level extraction (getCustomElementInfo, getComponentByKey, getNodeBindingInfo) drop the older generation, keep current+previous; expansions write into current. S-M, low risk (stale ids show "value gone").

F2 · hook · perf/memory after DevTools closes · install.ts:409-420; store.ts:105,193-206,286; message-log.ts:181-189; messaging-tab.ts:203. The devtools-closed handler turns off streaming, pending activations, tree observer, performance track, update highlighting, origins, profiler, leak check, but not the message log (set recording by MessagingTab.attaching) nor the store middleware (registered by getStoreSnapshot with recording=true, never unregistered). After the panel was opened once, every ea.publish runs previewValue+sanitize+describe per subscriber, every dispatch runs JSON.stringify+parse of whole state, diffStates up to 1 MB, until reload. Fix: in that handler messageLog.configure({ recording: false }) and stores.configureStoreLog({ recording: false }); tabs re-enable on attach/refresh. S, low.

F3 · hook · perf · message-log.ts:76-92,123-148; subscribe-recorder.ts:16-19. record calls describe(fn) per delivered handler per publish; describe runs siteFromStack → parseStack (regex over ~2 KB) every time. 50 subscribers × 100 publishes/s = 5000 parses/s on the app main thread. Every subscribe captures new Error().stack from hook install (messageLog.ensurePatched() unconditional at install.ts:372). Fix: memoise per callback (WeakMap<Function, MessagingListener>) or cache info.site on first parse; optionally skip stack capture after DevTools closed. S, none.

F4 · hook+UI · memory · store.ts:107-176; store-tab.ts:479-498. Hook push keeps both json and parsed state per record; keepWithinBudget counts only json.length against STATE_BUDGET 8 MB, so ~2x budget retained on app heap. Panel onActions keeps every record's state (≤64 KB PUSH_LIMIT) up to timelineBufferSize (5000), no budget → up to ~320 MB in the panel; notes never trimmed. Fix hook: keep only json, parse on demand (or count both). Fix panel: drop state from records older than a short tail, fetch on select via getStoreState, trim notes below records[1].index. M, low.

F5 · hook · perf hot path · timeline.ts:195-204 (from eventWrapper :387, spanEvent :257). On owners cache miss ownerOf replaces the WeakMap and walks all controllers/bindings; no negative cache for v2 (v1 has v1Misses :140). A listener binding the walk never reaches triggers a full walk per event dispatch (scroll/input/mousemove) while Events layer or performance track is on. Fix: WeakSet of missed bindings cleared in onTreeChanged. S, none.

F6 · hook · leak · install.ts:71-88,99-105. instanceRegistry (Map id→WeakRef) gets an entry per controller ever passed to getInstanceId; removed only when that id is looked up after GC. Grows unbounded in churny apps; findByViewModel (:323-328) scans the whole Map. Fix: FinalizationRegistry(id => instanceRegistry.delete(id)), register in getInstanceId. S, none.

F7 · hook · perf · tree.ts createTreeObserver.recollect/collect (~:250-300), install.ts:218-224, timeline.ts:400-407,:639-645, updates.ts:134-146,:296-298. While streaming, any childList mutation → (100 ms debounce) collectTree builds the full ComponentNode tree (getRootNode, branchOf per controller) only for ids; each tree-changed runs timeline.onTreeChanged→patchEvents (full binding walk when events gate on) and updates.onTreeChanged→patch (another full walk when Track updates on). Up to 3 full walks per burst; Components tab then refetches the tree (F11). Fix: ids+branches-only walk for recollect; patchEvents/updates.patch skip visited controllers (WeakSet) or scan only diff.added. M, low.

F8 · hook+messaging · perf · property-watchers.ts:76-101; devtools-shell.ts:387-391,431-439; sidebar-debug-host.ts:870-912. Each selection first calls startPropertyWatching → attachPropertyWatchers → observerLocator.getObserver on every own field (installs accessors on user objects), then watchComponent succeeds and stopPropertyWatching detaches: 2 extra evals + observer installs per selection. While attached each change runs JSON.parse(JSON.stringify(value)) unbounded (cyclic → [Object]). Fix: call watchComponent first, legacy watcher/poll only if it returns false; replace serializePropertyValue with sanitizeForTransport; fallback poll's in-page serialize (sidebar-debug-host.ts:1028-1039) bounded too. S, low.

F9 · messaging/hook · perf+leak · sidebar-debug-host.ts:1188-1215 selectComponentByKey. On getComponentByKey miss, falls back to hook.getComponentTree() (querySelectorAll('*') + full extractControllerInfo per component) then hook.getAllInfo() (recursion over every DOM element). Two whole-page extractions per miss, each adding thousands of debugValueLookup entries (F1). Fix: delete both fallbacks; instance ids + findControllerByKey's definition-key DOM scan cover it. S, low.

F10 · UI/messaging · perf · component-search.ts:16-37; sidebar-debug-host.ts:1058-1125. Every keystroke evals a full getComponentTreeV2() in the page; on v1 runs processTree(hook.getComponentTree()) (full extraction per keystroke, feeds F1). Fix: value.bind="searchQuery & debounce:150" + @observable searchQuery with searchQueryChanged() → runSearch(); drop input.trigger (idiomatic and faster). v1: walk getComponentTreeV2()'s v1 tree. S, none.

F11 · UI · perf · panel-app.html:56-64 (tabs only hidden.bind), components-tab.ts:211,251-257,342-364; timeline-tab.ts:185,570-580. Mounted tabs stay bound while hidden. Components reloads the full tree (eval + page buildTree + serialization) on every tree-changed even when another tab is active; pendingTicker rebuilds items every 1 s while anything pending even if tab/panel hidden. Timeline appends/re-renders while hidden. Fix: syncTabActivity tells each tab whether active; Components sets dirty and reloads on activation, stops pendingTicker while inactive; Timeline buffers appends, skips newCount/scroll work. S-M, low (keep retry-on-navigation).

F12 · UI · perf/memory · messaging-tab.ts:332-365,506-518,584-593; timeline-tab.ts:207-229,281-285; store-tab.ts:246-284. List-deriving getters iterate big arrays through the proxy, subscribing per element property (500 messages × 4-5, 5000 timeline items × 3), resubscribed every recompute. Nested getters re-run in full: messageCountText/noMessageMatches/messageTabStop re-run messageRows; tabStopId/noMatches re-run visibleItems; marks re-runs rows; noMatches/selected/select() re-run entries; isFrameworkEntry re-runs apps.find per entry. Fix: @computed('messages','messageFilter','regex','showFramework') etc. (visibleItems: items, filter, regex, layerOn; store rows; messaging entries/treeItems: snapshot) → ControlledComputedObserver without proxy, cached for nested readers. Arrays must be replaced or mutated via observed methods. M, low-medium (dep lists must be complete).

F13 · UI · perf · timeline-tab.html:71 repeat.for="item of visibleItems", MAX_BUFFER 5000 (timeline.ts:65). Not virtualised: up to 5000 rows × ~10 bindings; each append runs filter().reverse() and identity diff over all views. Fix: reuse tree-view windowing (fixed row height, spacer, slice, key row.id). M, low.

F14 · UI · perf · property-list.html:2; property-list.ts:118-133. rows builds new row objects whenever any property changes (applyPushedValue mutates property.value); repeat not keyed, so every row view is destroyed/recreated; with a hot property (100 ms batches) the list DOM is rebuilt ~10×/s. Fix: stable key (key: path.join('.') from flattenProperties), repeat.for="row of rows; key: key". S, none.

F15 · messaging · perf · devtools-shell.ts:258-273,110-121; sidebar-debug-host.ts:855-867 (setActive only from panel-app.ts:319). In the sidebar the 2 s detection eval never stops (after detection and while hidden); the 500 ms fallback property poll and picker pull are not paused when hidden. Fix: move the panel's setVisible logic (stop/start detection polling, debugHost.setActive) into DevtoolsShell.onSurfaceVisibility; optionally stop detection polling once detected and rely on navigation events. S, low.

F16 · messaging · perf (low) · contentscript.ts:107-114; stream.ts; install.ts:131; sidebar-debug-host.ts:541-543. Hook batches go via window.postMessage(batch,'*') (every app message listener sees them every 100 ms), then chrome.runtime.sendMessage to every extension page, each deserialising and dropping foreign batches. Fix: long-lived port content→background keyed by tabId → that tab's DevTools port. M, medium (routing change).

F17 · hook · leak (low) · updates.ts:98,122-131,285-290. recent ring buffer keeps strong refs to up to 20 bindings per component id; pruned only by drop() from tree-observer removals, which don't happen while streaming is off though Track updates stays on. Fix: prune ids where deps.isLive(id) is false in onTreeChanged/patch/counts, or keep only { t, target, expression } plus WeakRef binding. S, none.

F18 · messaging · perf (low) · messaging-tab.ts:290-313 (MESSAGE_POLL_MS 500). Messages view evals every 500 ms even when idle (stops when hidden). Fix: cheap message-logged stream event, pull getMessageLog(sinceSeq) only after one arrives. S, low.

## Idiomatic-only items (neutral or better for perf)
- devtools-shell.ts:189-219 forwarding get/set pairs (detectionState, extensionInvalidated, hasPreHook) and aureliaVersion/isDetected are refactor leftovers (da28d36). Bind status.x directly; set status.invalidated at :277. Update tests panel-app.spec.ts:382,539,631; sidebar-app.spec.ts:200.
- component-search: value.bind and input.trigger both write searchQuery; use & debounce + searchQueryChanged (F10).
- Dead code: SidebarDebugHost.getComponentTree() (:1407-1423) and hook getSimplifiedComponentTree have no callers; after F9/F10 getAllInfo/getComponentTree become unused too (smaller hook.js).
- Three "serialize value" helpers (property-watchers.ts:11-24, getPropertySnapshot eval string, evaluateInComponentContext JSON.parse(JSON.stringify)); use sanitizeForTransport.
- messaging-tab.ts:281-286 subTabs returns a new constant array each evaluation; make it a module const.
- inspector-view.ts:640-642 errorItems copies+reverses on every change and errors grows while a component stays selected; cap like the hook error log.

## Checked and fine
- messaging-tab poll stops when hidden, on Subscribers and on detach; one read in flight; replaces messages only when new.
- Panel detection, picker and property polls pause via setVisible/setActive while hidden.
- tree-view virtualised (windowRows) and keyed (key: id); scroll/ResizeObserver removed in detaching.
- Keyed repeats already for messages, listeners, delivered rows, store rows, services registrations, plugin panels, tree rows.
- Hook buffers bounded: timeline rows (bufferSize, WeakRef targets), message log 500 with WeakRef payloads, error log capacity, stream queue 500 in batches of 50, profiler MAX_SPANS/MAX_ACTIVITIES, updates MAX_BOXES with rAF coalescing.
- Wrappers check one precomputed boolean when off (deps.onError always set: every activate goes through try/promise path, cheap, intentional).
- sanitizeForTransport bounded (depth 5, 30 keys, 50 items).
- Leak-check and request/profiler patches restored after each run; pending activations cleared when streaming goes off.
- detaching cleanup balanced in DevtoolsShell, PanelApp, MessagingTab, ComponentsTab, TimelineTab, TreeView, PropertyList.
- components-tab update counts throttled to 250 ms and skipped while hidden.
- repeat identity diff reuses views for stable items, so timeline push does not rebuild existing rows.

Not checked: services-tab, router-tab, plugins-tab internals beyond getters; devtools.ts pref evals; prehook.ts.

## Decisions (Project Owner with the Architect, 2026-12-07)

Each finding was checked against the code at `606a37f`. All eighteen hold as described (F2: `MessagingTab` already turns recording back on through its poll, so only the Store tab needs a resume). RC1 items are built in round 22 item 1 `round-21-leftovers` (R22-1) or item 3 `review-nits` (R22-3); rows are `closeout-round-22.md` #136-#158.

| Finding | Holds | Decision | Where | Why |
|---|---|---|---|---|
| F1 debug values never cleared | yes | RC1 | R22-1 | Leak in the inspected app caused by the extension; makes Check report components the extension holds. Design: stable ids per owner and name, last 16 components, drop dead ones when Check collects (generations alone would break expansion after two fallback polls) |
| F2 recording after DevTools closes | yes | RC1 | R22-1 | Work in the inspected app after DevTools closes |
| F3 stack parse per publish | yes | RC1 | R22-3 | App main-thread cost per publish; one `WeakMap`, no risk |
| F4 store state kept twice, panel unbounded | yes | Post-RC1 | backlog #139 | M; after F2 the hook copies only while DevTools is open |
| F5 v2 owner walk per event on a miss | yes | RC1 | R22-3 | Hot path in the app; one `WeakSet`, as v1 already has |
| F6 instance registry grows | yes | RC1 | R22-1 | Unbounded growth in the app; `FinalizationRegistry`, no risk |
| F7 tree walks per mutation burst | yes | Post-RC1 | backlog #142 | M; only while DevTools is open |
| F8 legacy watcher per selection | yes | Post-RC1 | backlog #143 | Changes the selection flow; only while DevTools is open |
| F9 whole-page fallbacks on a miss | yes | RC1 | R22-3 | Both fallbacks can never match what the first lookup missed; deletion only |
| F10 search eval per keystroke | yes | Post-RC1 | backlog #145 | Changes search timing and its e2e waits |
| F11 hidden tabs keep working | yes | Post-RC1 | backlog #146 | Touches every tab's lifecycle |
| F12 list getters through the proxy | yes | Post-RC1 | backlog #147 | Medium risk: `@computed` dependency lists must be complete |
| F13 Timeline not virtualised | yes | Post-RC1 | backlog #148 (with #76) | M |
| F14 property list not keyed | yes | Post-RC1 | backlog #149 | Rendering change late in RC1, gain only on hot properties |
| F15 Elements pane polls while hidden | yes | RC1 | R22-3 | Move the panel's existing pause into the shared shell |
| F16 batch routing | yes | Post-RC1 | backlog #151 | Routing change, medium risk |
| F17 Track updates ring strong refs | yes | RC1 | R22-1 | Keeps removed components alive while Track updates is on; `WeakRef`, no risk |
| F18 idle Messages poll | yes | Post-RC1 | backlog #153 | Stops when hidden already |
| Forwarding get/set pairs | yes | RC1 | R22-3 | Refactor leftover, small |
| component-search double write | yes | Post-RC1 | with F10 | |
| Dead code (`getComponentTree` host, `getSimplifiedComponentTree`) | yes | RC1 | R22-3 (with F9) | hook `getComponentTree` stays (Aurelia 1 search) and `getAllInfo` stays (the hook uses it internally) |
| Three serialize helpers | yes | Post-RC1 | backlog #156 (with F8) | |
| `subTabs` new array | yes | Won't do | closeout #157 | A three-item array, no measurable cost |
| `errorItems` copy and growth | yes | Post-RC1 | backlog #158 | |
