# Tasks

Prerequisites merged: `main-world-early-hook`, `aurelia-panel-shell`, `controller-component-tree` (push path, `walkControllers`, `selectComponent`), `overlay-highlight-and-reveal` (`highlight-source`, `HighlightService`). Run unit tests with `bun test`. Each group is test-first: write the failing test, then implement until it passes. Task 1.1 is types only and is checked with `tsc`.

## 1. Contracts

- [x] 1.1 Add the full `// app-timeline-tab` block to `src/shared/types.ts` as one declaration each (design D9): `TimelineLayer`, `TimelineRow` (`id`, `layer`, `t`, `duration?`, `title`, `componentId?`, `componentName?`, `payload?`, `seq`, `detail?`), `TimelineConfig`, `TimelineSnapshot` and the three `AureliaHooks` members. First grep that no earlier change added any of them; if one did, edit that declaration instead of adding a second. Verify `bunx tsc --noEmit -p tsconfig.json` passes.
- [x] 1.2 Check that `docs/team/architecture.md` §3.2 (no `pre.buffer` replay), §4 (timeline block with `seq`, `detail`, `TimelineSnapshot`, title format `navigation-end`) and §4.1 row 5 (`configureTimeline(cfg?: Partial<TimelineConfig>)`, `getTimeline(): TimelineSnapshot`) match design D5, D9 and D10. Verify by reading the three places.

## 2. Recorder core: buffer and config (timeline-recording)

- [x] 2.1 Test first in `tests/hook-timeline.spec.ts`:
  - `configure()` with no argument returns the default `{ recording:false, layers:[all four], bufferSize:500 }`
  - `bufferSize` is clamped to 50–5000
  - overflow at 50 keeps the newest 50, the first row is the 11th `seq` and `dropped` is 10
  - shrinking 200 rows to 100 drops 100
  - `get(sinceSeq)` filters by `seq`
  - `clear()` keeps `recording` and `seq`
  - a v1 `version` reduces `layers` to `['navigation']`
  - an internal throw returns `{ error }`
  - with a fake pre-hook whose `buffer` holds an `app-started` event, `get()` returns no rows and `dropped: 0` (design D10)
- [x] 2.2 Implement `createTimeline(deps)` in `src/hook/timeline.ts`: config, array buffer and `seq`/`dropped` (design D1, D6). Verify the 2.1 tests pass.

## 3. Patching and layers (timeline-recording)

- [x] 3.1 Test first, with fake classes named `ListenerBinding`, `EventAggregator` and `Controller`, a fake `walkControllers` and no globals:
  - A fake `getAppRecords` returns `{ aurelia, container, host, version }` records (same shape as `src/hook/apps.ts`). The prototype is found through `controller.bindings`, `getByName(record.container,'IEventAggregator')` and `record.aurelia.root.controller`.
  - A v1 record `{ aurelia: null, container: null, host: null, version: 1 }` next to a v2 record is skipped without throwing; with only v1 records no v2 patch is attempted.
  - A `ListenerBinding` that exists only on a `repeat` synthetic view (`vm.views[0].bindings`), with a fake `walkControllers` that yields only the custom-element and template controllers, is still found (design D3).
  - Each prototype is wrapped exactly once across repeated `configure` calls.
  - With no instance yet, `configure` succeeds, and a later `configure` or `onTreeChanged()` installs the patch.
- [x] 3.2 Test first, flag-only cost. With the patches installed and recording off:
  - 1,000 calls of each wrapper call the original 1,000 times with the same `this`, arguments and return value.
  - The buffer stays empty.
  - A spied `deps.now` and `deps.sanitize` are never called.
  - With recording on and only `navigation`, a bus publish adds no row and subscribers still get the message.
- [x] 3.3 Test first, Events rows:
  - A `click` produces `title:'click'` and `detail.target` `button.increment` (≤ 60 chars).
  - `detail.handler` is the `deps.unparse` result. With `deps.unparse` undefined or throwing, `handler` is absent and the row is still recorded.
  - `componentName` and `componentId` come from the owning custom element, including a binding inside a synthetic (repeat) view reached as in 3.1.
  - The payload contains only whitelisted fields.
  - With a fake binding whose `handleEvent` mimics the default `onError` (re-throws), a throwing handler still records the row with `detail.error` and re-throws unchanged. With `au-event-error` handled (`handleEvent` returns normally), the row has no `detail.error`. Do not patch `callSource` or `onError` (design D4).
- [x] 3.4 Test first, Event bus and Navigation rows:
  - A string channel gives `title` = channel with the subscriber count. An instance publish gives `constructor.name`.
  - `au:router:navigation-end` gives exactly one `navigation` row titled `navigation-end`, and `deps.emit` is called only with kind `timeline` (never `navigation`).
  - `navigation-error` carries `detail.error`.
  - v1 `pushState` gives a `pushState` row with `{from,to}`.
- [x] 3.5 Test first, Lifecycle rows. Use fake timers:
  - A sync `activate` gives one row with `duration >= 0`.
  - A promise settling after 20 ms gives `duration >= 20`, and the same promise object is returned.
  - A rejected promise still rejects, and the row is recorded.
  - Synthetic and custom-attribute controllers give no row.
- [x] 3.6 Test first, push: each recorded row is passed once to a spied `deps.emit('timeline', row)`. Rows are buffered in either case. (Gating on `setStreaming` is the stream's job and is tested in controller-component-tree.)
- [x] 3.7 Implement `bindingControllers`, the patches, the per-layer flags, the attribution `WeakMap`, payload shaping, the router-channel split and the v1 `history` wrap in `timeline.ts` (design D2–D7). Verify the 3.1–3.6 tests pass.

## 4. Hook wiring and old recorder removal

- [x] 4.1 Test first: extend `tests/hook-instance-registry.spec.ts`, or add a small hook-install test, to assert:
  - the installed hook exposes `configureTimeline`, `getTimeline` and `clearTimeline`
  - it exposes no `startInteractionRecording`, `getInteractionLog`, `replayInteraction`, `applyInteractionSnapshot` or `clearInteractionLog`
  - `EventTarget.prototype.addEventListener` is untouched after install
- [x] 4.2 In `src/hook/install.ts`:
  - Build `deps` (design D1): `getAppRecords` from `src/hook/apps.ts` (never `pre.apps` directly, no repeated DOM-scan fallback, no separate version probe), `walkControllers` from `tree.ts`, `getInstanceId`, `sanitizeForTransport` as `sanitize`, the AST unparser as `unparse`, `stream.emit` as `emit`, `protoOf`/`getByName` from `di.ts`, and `now`. Call `createTimeline`, expose the three methods and call `onTreeChanged()` next to the `tree-changed` emit.
  - Delete `installEventProxy`, `tryPatchListenerBindingPrototype`, `tryPatchAureliaV1Listener`, `patchAddEventListener`, `recordInteraction`, `logInteraction`, the snapshot and replay functions, `installNavigationListeners` (moved) and `installRouterEventTap`.
  - Replace the main-world-early-hook e2e case that drives `installRouterEventTap` through `startInteractionRecording()` (its task 5.2) with the same publish asserted through `configureTimeline` + `getTimeline()` (a `navigation-end` row). Do not just delete it.
  - Verify 4.1 passes and `grep -rn "globalThis.*ListenerBinding\|au.ListenerBinding\|Aurelia.ListenerBinding\|installRouterEventTap" src/hook` returns no hits.
- [x] 4.3 Remove the `aurelia-devtools:interaction` forwarding from `src/contentscript/contentscript.ts`. Update `tests/contentscript.spec.ts` if it covers that path, and verify `bun test` stays green.

## 5. UI plumbing

- [x] 5.1 Test first in `tests/sidebar-debug-host.spec.ts`:
  - `configureTimeline`, `getTimeline` and `clearTimeline` eval strings embed their arguments with `JSON.stringify`.
  - Each returns `{ error }` when the eval reports an exception.
  - A pushed `au-devtools:events` batch with `kind:'timeline'` events reaches the timeline consumer through the existing filtered receive path (one case for the inspected tab; the tab/frame filter itself is tested by controller-component-tree).
  - Replace the old `start/stopInteractionRecording`/`clearInteractionLog` tests with these. Do not just delete them.
- [x] 5.2 Implement these in `src/sidebar/sidebar-debug-host.ts` and delete the interaction methods. Update `tests/helpers.ts` mocks. Verify 5.1 passes.
- [x] 5.3 Test first in `tests/format.spec.ts`: `toProperties({a:1,b:{c:2},d:null})` returns three `Property` entries with names, values and types, and `canExpand:false`. Implement it in `src/sidebar/format.ts` and verify it passes.
- [x] 5.4 Test first: extend the token contrast unit test (from aurelia-panel-shell) to require `--warn` at ≥ 4.5:1 on `--bg` in both themes and the four `--layer-events|bus|lifecycle|nav` aliases to exist. Watch it fail. Then add the tokens to `src/sidebar/tokens.css` (light `#b06000`, dark `#fdd663`, UX §1) and verify it passes.
- [x] 5.5 Test first: "Timeline buffer size" (default 500, 50–5000, step 50) clamps out-of-range input and persists. Then add it to the panel settings, persisted with try/catch `localStorage`, and verify the test passes.

## 6. Timeline tab (timeline-tab-ui)

- [x] 6.1 Test first in `tests/timeline-tab.spec.ts`, with a fake host:
  - Record sends `configureTimeline({recording:true,...})`, sets `aria-pressed` and announces "Recording started".
  - Clear calls `clearTimeline`, keeps recording and resets the dropped counter (banner gone).
  - Chips show their layer's row count when > 0 (`Events 42`) and the plain label at 0.
  - A chip toggle sends `layers` without that layer and hides its rows.
  - All layers off shows "All layers are off." with Show all.
  - Chip state persists.
- [x] 6.2 Test first:
  - The filter has a 150 ms debounce (fake timers), matches case-insensitively over title, component, target and channel, and makes no host call. The no-match text has a Clear filter button.
  - The option accessible name has the form `"HH:MM:SS.mmm, Events, click, counter"`.
  - Lifecycle durations 20, 16, 15.9 and 0.4 format as `20.0 ms`, `16.0 ms`, `15.9 ms` and `<1 ms`, and only the first two get the warn class (threshold 16 ms).
- [x] 6.3 Test first:
  - The UI cap at bufferSize 50 with 60 pushed rows leaves 50 rows, the banner "10 older events dropped (buffer 50).", the count `50/50` and the announcement.
  - The banner's "Change buffer size" button opens the settings and focuses the "Timeline buffer size" field.
  - A selected row that is evicted shows "This event was dropped from the buffer." in the detail.
  - Catch-up `dropped:7` is added to the banner.
  - On first show, `configureTimeline({ layers, bufferSize })` is sent from persisted settings (e.g. 1000, bus off) without a `recording` key, before `getTimeline`.
  - On show, `getTimeline(lastSeq)` is called and the loading class is applied while it is pending.
  - A snapshot with `config: { recording: true, layers: ['events','navigation'] }` makes Record `aria-pressed="true"` ("Stop recording") and presses only those two chips (reopen while recording).
  - A `configureTimeline` `{error}` shows a `role=alert` with Retry, Record stays unpressed, and Retry succeeds.
  - The two empty texts and the detail placeholder are shown.
- [x] 6.4 Test first:
  - Selecting a row shows the Event, Payload and Component sections. The Payload section is hidden when there is no payload.
  - The selection survives new rows and filtering.
  - A detached `componentId` renders `(detached)` as text.
  - With the real `HighlightService`, a fake host and fake rAF: hovering a row with `componentId: 'aui-3'` and running a frame sends `highlight({componentId:'aui-3'})`; leaving it and running a frame sends `highlight({componentId:null})`; a row without `componentId` sends nothing. Assert that each option element carries the `highlight-source` attribute and that `timeline-tab.ts` has no direct `highlight` call.
  - The component link and Alt+Enter call a spied shell `selectComponent(componentId)` once with the row's id.
  - v1 shows three chips with `aria-disabled` and the note.
- [x] 6.5 Test first, keyboard:
  - Up/Down/Home/End/PageUp/PageDown work with a roving tabindex (exactly one `tabindex=0`).
  - Enter, Escape and keys 1–4 work, as do Ctrl/Cmd+E, Ctrl+L, Ctrl/Cmd+F and Escape in the filter.
  - Ctrl/Cmd+C on a focused row writes `time<TAB>layer<TAB>title<TAB>component` to a spied clipboard.
  - Shortcuts do nothing when the event target is outside the tab.
  - Test stick-to-bottom and the "N new" button.
- [x] 6.6 Implement `src/panel/tabs/timeline-tab.{ts,html,css}` per `docs/team/ux/app-timeline-tab.md`:
  - Use tokens only, no literals.
  - Use the shell's `split-pane`, `state-notice`, live region and settings popover. If the shell has no way to open settings at a given field, add `openSettings(fieldId)` to `panel-app` with the 6.3 test.
  - Rows use `highlight-source.bind="row.componentId"`. Links use the shell's `selectComponent`.
  - Move `.text-btn.recording` and `.recording-dot` here from `sidebar-app.css`.
  - Add the recording dot on the Timeline tab label.
  - Narrow rules: below 720px stack, below 480px icon-only buttons, below 400px hide the component column and show `ss.mmm` time with the full time in `title`. Covered by 8.8.
  - Verify the 6.1–6.5 tests pass.

## 7. Delete the per-component timeline leftovers

- [x] 7.1 Test first in `tests/sidebar-app.spec.ts`: one regression test that the sidebar view-model has no `isRecording`, `timelineEvents` or `startRecording` members and the rendered inspector has no "Timeline" section header. It replaces whatever timeline tests remain after the shell landed. Write it first and watch it fail on the members that still exist.
- [x] 7.2 Grep `src/sidebar` and `tests` for `timeline`, `TIMELINE_LIMIT`, `onInteraction` and `au-devtools:interaction`, and delete what is still there after the shell landed: view-model state and methods in `sidebar-app.ts` (`isRecording`, `timelineEvents`, `expandedTimelineIds`, `startRecording`, `stopRecording`, `onInteraction`, `clearTimeline`, `toggleTimelineEvent`, `selectTimelineComponent`, the getters and `TIMELINE_LIMIT`, if present), the `au-devtools:interaction` handler, the `.timeline-*` CSS and the old timeline tests. Then delete `EventInteractionRecord`, `InteractionPhase` and `InteractionTargetHint` (and `TimelineEvent` if unused) from `types.ts`. Verify 7.1 passes, the grep finds only the new Timeline tab, `bun test` is green and the test count is ≥ 244 plus the new tests.

## 8. Fixture and Playwright (one check per acceptance criterion)

- [x] 8.1 Fixture: `Counter` resolves `IEventAggregator` and publishes `counter:changed` with `{ label, value }` in `increment()`. Verify that the existing `e2e/tests/components.spec.ts` stays green.
- [x] 8.2 AC1 controls. In `e2e/tests/timeline.spec.ts`, load `panel.html` with a debug host and select Timeline. Assert by role:
  - Record (`aria-pressed`) and "Clear timeline"
  - the filter labelled "Filter events"
  - the "Layers" toolbar with four `aria-pressed` buttons Events, Event bus, Lifecycle and Navigation
- [x] 8.3 AC2 click row on the production build:
  - Hook level: `injectHook(page)` on the fixture, call `configureTimeline({recording:true, layers:[all], bufferSize:500})` and click the first `counter button.increment`. `getTimeline().rows` contains `{layer:'events', title:'click', componentName:'counter'}`, its `componentId` is in `getComponentTreeV2()`, and there is a `counter:changed` event-bus row.
  - Panel level: with the debug host delivering that row, the option name contains "Events, click, counter". The detail shows `type`, `target` and payload rows. Activating the `counter` link (through the shell's `selectComponent`) gives the Components tab and the `counter` treeitem `aria-selected="true"`, and the treeitem has focus.
- [x] 8.4 AC3 instance prototypes and flag-only cost:
  - e2e: after `injectHook` and recording on, `window.ListenerBinding` is undefined and `EventTarget.prototype.addEventListener.toString()` contains `[native code]`.
  - The flag-only cost itself is covered by unit test 3.2, so reference that test in the spec file comment.
- [x] 8.5 AC4 buffer cap:
  - e2e: with `bufferSize:50`, click increment 60 times. `getTimeline().rows.length === 50` (events layer only) and `dropped > 0`.
  - Panel: the count reads `50/50` and the dropped banner with "Change buffer size" is visible. The unit tests are unit tests 2.1 / 6.3.
- [x] 8.6 AC5 removal, as a regression check (the shell removed the markup): `sidebar.html` with a selected component has no section header named "Timeline" and no "Start recording" button. The panel Components inspector has no "Timeline" header either. If the shell's e2e already asserts this, extend that test with the "Start recording" check instead of adding a new one.
- [x] 8.7 Lifecycle e2e: with the lifecycle layer recording, clicking "Add User" yields an `activate` row for `user-card` with a numeric `duration`.
- [x] 8.8 Narrow layout: resize the panel viewport to 600px (detail below the list) and 380px (component column hidden, time `ss.mmm` with full time in `title`, option name still ends with the component). Assert `scrollWidth <= clientWidth` on the tab at both widths.

## 9. Integration checks

- [x] 9.1 Run `bun test` (all green, count ≥ 244 plus the new tests), `bun run build` and the Playwright suite (all green).
- [x] 9.2 Go through the architecture §10 drift checklist. `grep -rn "_resolvers\|_resolver\b\|globalThis.ListenerBinding\|hooks.Aurelia" src/hook` returns no hits. `chrome.*` is called only in `sidebar-debug-host.ts` and `devtools.ts`.
- [x] 9.3 Manual check in real Chrome DevTools on the fixture. Record notes in this change's folder:
  - Ctrl+E and Ctrl+L inside the Timeline tab are not taken by DevTools.
  - Row hover highlights `counter` on the page.
  - The component link selects it in Components.
  - Closing and reopening the panel while recording catches up the missed rows.
  - The manual run needs a person driving a real DevTools window, so it moved to `docs/team/backlog.md` (app-timeline-tab, "Manual check in real Chrome DevTools"). The e2e suite covers the same paths against extension pages.
