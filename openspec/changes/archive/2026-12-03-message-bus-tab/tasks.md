# Tasks

Test-first: in each group, write the failing test that encodes the user-facing requirement, then the code. Verify every group with `bun test` and `bun run lint` (zero warnings); e2e groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`. Hook e2e that claims "prod" runs against `build:prod` on port 4174. Counts are asserted after a repeated round trip, never only after a first visit.

## 1. Fixture

- [x] 1.1 Add to `e2e/fixtures/aurelia-app`: a routed page component that subscribes to `counter:changed` in `attached` and disposes in `detaching`; a `CounterChanged` message class and one `ea.subscribe(CounterChanged, ...)` plus one `subscribeOnce('wizard:step', ...)` in `App`; a routed component (not the root) with `${tick() & signal:'refresh'}`, an attribute `title="t ${msg & signal:'refresh'}"` and `${msg | probeLocale}` where `probeLocale` is a normal value converter resource with `signals: ['locale']`; verify: `bun run build` and `build:prod` in the fixture succeed and the full existing e2e suite is green (update only full-tree count expectations).

## 2. Shared contracts

- [x] 2.1 Add `MessagingName`, `MessagingChannel`, `MessagingPart`, `MessagingApp`, `MessagingSnapshot`, `MessagingGroup`, `MessagingListener`, `MessagingListeners`, `DispatchSignalResult`, the `listener` `ConsoleLogTarget` kind and the optional hook methods (`getMessagingSnapshot`, `getMessagingListeners`, `dispatchSignal`, page-only `getMessagingSource`) to `src/shared/types.ts`; add the rows to `docs/team/architecture.md` §4 and §4.1; verify: `bun run lint` and type check via `bun run build`.

## 3. Hook: snapshot

- [x] 3.1 Unit tests (new `tests/hook-messaging.spec.ts`, mangled-shaped fakes with renamed constructors `Lm`/`Tv`, reached only through `getByName`): sorted channels/types/signals with counts and no functions in the result (`JSON.stringify` round trip); two apps read from their own root containers; disposed channel kept at 0; `au:router:*` framework+opaque, `i18n:` framework only, app channel neither; minified type name listed as is; no `ISignaler` → `signals: null`; no EA → `channels: null`; missing `eventLookup` → `'unavailable'` while types still list; throwing `signals` → `{ error }` while channels still list; v1 app → `{ error: 'unsupported' }`.
- [x] 3.2 Implement `src/hook/messaging.ts` (`readMessagingSnapshot(records, deps)`) and wire `getMessagingSnapshot` in `src/hook/install.ts` with `try`/typed error until 3.1 is green; verify: `bun test tests/hook-messaging.spec.ts`.

## 4. Hook: listeners, dispatch, source, log

- [x] 4.1 Unit tests: channel rows in subscription order with `onUserSaved`, `handleSave` + `bound: true`, `anonymous`; `subscribeOnce` row is plain `anonymous` and the count drops to 0 after one publish; type row labelled with `cb.name`; opaque channel → `{ opaque: true, rows: [] }`; signal rows `text` / `interp` (part binding resolved through public `owner`) / `vc` with expression from `unparse` and owner id/name from `binding-owners`; `{ handleChange }` → `flush`, "debounce/throttle flush", no owner; unresolved owner → no owner fields; unknown name → `{ error: 'gone' }`; `dispatchSignal` calls the signaler and returns `{ ok: true }`, no signaler → `{ error }`; `getMessagingSource` returns the subscriber function for channel/type rows and `false` for opaque channels and signals; `logToConsole({ kind: 'listener', ... })` logs the function or binding with the console-references prefix and returns `found: false` for a stale index.
- [x] 4.2 Implement in `src/hook/messaging.ts`, `install.ts` and `console-refs.ts` (index the tree through `createBindingOwners` before resolving owners) until 4.1 is green; verify: `bun test`.
- [x] 4.3 Hook e2e (new `e2e/tests/messaging.spec.ts`, `injectHook(page)` + `page.evaluate`, production fixture on port 4174): `counter:changed` 1 while the subscribing page is attached and 0 after leaving, checked again after a second round trip; `au:router:navigation-end` framework and opaque; `refresh` listeners include a `text` and an `interp` row owned by the routed component and `locale` a `vc` row; `dispatchSignal(0, 'refresh')` returns `{ ok: true }` and the signalled text changes (`expect.poll`); verify: spec green.

## 5. Debug host and shell

- [x] 5.1 Unit tests in `tests/sidebar-debug-host.spec.ts`: `getMessagingSnapshot`, `getMessagingListeners`, `dispatchSignal` and `openMessagingSource` embed arguments with `JSON.stringify`, wrap in `try` and return the typed error; `openMessagingSource` uses `inspect()` on `getMessagingSource` exactly like `openRouteSource`; then implement in `src/sidebar/sidebar-debug-host.ts` and the passthroughs in `src/sidebar/devtools-shell.ts`; verify: `bun test`.

## 6. Panel tab registration

- [x] 6.1 Update `tests/panel-app.spec.ts`/`tests/tab-bar.spec.ts` and `e2e/tests/panel.spec.ts` expectations to six tabs ending with Messaging and wrap from Messaging to Components; add `messaging-tab` skeleton (`src/panel/tabs/messaging-tab.{ts,html,css}`), register it in `src/panel/main.ts` and `PANEL_TABS` (`id: 'messaging'`, last); verify: `bun test` and the panel e2e spec green.

## 7. Messaging tab: tree, states, detail

- [x] 7.1 Unit tests (`createFixture` + `tasksSettled`, new `tests/messaging-tab.spec.ts`, fake shell): default groups and expansion, Channels title "Root container only"; two apps → "App 1"/"App 2"; row accessible names ("user:saved, 2 subscribers"); type label `class X` with minified title; empty channel muted with "0 subscribers, disposed"; growth `+1` on a second snapshot and none when equal or lower; chip off removes the framework group and is remembered (try/catch storage); filter narrows and no-match text; group empty lines incl. `signals: null` → "No signals..." and no `state-notice`; `'unavailable'` → "Not available in this Aurelia version."; snapshot error and listener error each with own Retry, the other zone kept; v1 → notice and no snapshot call; loading text after 300 ms.
- [x] 7.2 Implement tree building, states and toolbar in `messaging-tab.{ts,html}` with getters only (`treeItems`, `emptyMessages`, ...) reusing `split-pane`, `tree-view`, `state-notice` and the Services chip/filter markup until 7.1 is green; verify: `bun test`.
- [x] 7.3 Unit tests: single click on a name makes exactly one listener request and no dispatch/source call; no listener request before selection; Alt+Enter/double click on a name focuses the first listener row, on a group does nothing; opaque channel shows the router explanation and no action buttons; disabled actions with "Select a subscriber"; flush row: Select component disabled and no `aria-keyshortcuts`; double click on an owned signal listener calls select-component with the owner id; Open outside DevTools announces "Open in Sources needs DevTools"; Dispatch announces "Dispatched refresh"; detached owner announces "Component was detached"; `aria-label`/`aria-keyshortcuts` on buttons ("Open onUserSaved in Sources", "Alt+O"); selected name gone → "refresh is no longer subscribed."
- [x] 7.4 Implement detail header, actions and listener list (Select component through the Router/Services path into Components) until 7.3 is green; verify: `bun test`.

## 8. Keyboard and freshness

- [x] 8.1 Unit tests: window keydown Ctrl/Cmd+F focuses the filter, Alt+O/Alt+C/Alt+L run on the selected listener with focus outside the tab body, nothing happens and nothing is prevented when the tab is hidden or there is no target; fake timers: three `navigation-end` events in 100 ms → one snapshot read at 250 ms, none while hidden, one read on `onPageNavigated`, one on visibility show, selection kept and listeners reloaded.
- [x] 8.2 Implement the window listener (`event.code`, attach/detach) and the refresh triggers (`PANEL_VISIBILITY_EVENT`, `shell.onPageNavigated`, `shell.onNavigationEvents`) until 8.1 is green; verify: `bun test`.

## 9. Narrow layout and CSS

- [x] 9.1 CSS in `messaging-tab.css` using existing tokens only (`--text-muted` for muted rows, counts, growth; `--syntax-tag` owner badge; `--accent` busy bar): container query on `.messaging-tab` below 400px shows "Fw" (full label kept in `aria-label`) and folds Open/Select/Log into a "More actions" menu while Dispatch stays; ellipsis with full `title`; verify: `bun run lint` and the 380px check in 10.1.

## 10. Panel e2e (panel-bridge)

- [x] 10.1 New `e2e/tests/messaging-panel.spec.ts`: groups render; chip off hides `au:router:navigation-end`; filter `refresh` narrows; Dispatch on `refresh` updates the page text (`toHaveText`/`expect.poll`); keyboard path from the tab list (focus the selected tab, End) … Alt+C ends with the owner row focused in Components; Alt+C with focus on the tab bar works; Open in Sources announces "Open in Sources needs DevTools"; at 380px Dispatch and "More actions" visible, no horizontal scroll, chip named "Show framework channels"; verify: spec green.

## 11. Timeline "Show listeners"

- [x] 11.1 Unit tests in `tests/timeline-tab.spec.ts` and `tests/messaging-tab.spec.ts`: the link shows only on Event bus rows; activating it switches to Messaging, sets the filter to the exact channel, selects and focuses the row; an unknown channel leaves the filter set with the no-match line. Implement via a shell callback (`showMessagingChannel`) handled by the panel app; verify: `bun test`.

## 12. Real DevTools e2e (CDP)

- [x] 12.1 New `e2e/tests/messaging-devtools.spec.ts` with `launchWithDevTools`/`showPanel` from `e2e/helpers/devtools-cdp.ts`: Open in Sources on the `counter:changed` subscriber switches DevTools to Sources (as `router-devtools.spec.ts`); Alt+O via `realKey` does the same; Timeline BUS row "Show listeners" lands on Messaging with `counter:changed` filtered and selected; navigating home ↔ counter page twice in the app refreshes the visible tab's count through the real content-script path without pressing Refresh; verify: spec green.

## 13. Docs and integration

- [x] 13.1 Add a "Messaging" section to `docs/user-guide.md` (groups, disposed rows, growth badge sentence from the spec, shortcuts, root-container-only and Aurelia 2 only) and list the feature in `README.md`; verify: the documented shortcuts match `aria-keyshortcuts` in the tab.
- [x] 13.2 Full gate: `bun test`, `bun run lint`, `bun run build`, full Playwright suite green; verify: all four commands pass.
- [x] 13.3 Manual check in real Chrome: muted rows readable in light and dark themes; Open in Sources on an arrow subscriber lands on the arrow; record the result in the change's commit message or `docs/team/backlog.md`.
  - The manual run needs a person driving real Chrome, so it moved to `docs/team/backlog.md` (message-bus-tab, "Manual check: muted rows and arrow subscribers" and "Manual check: Open in Sources shows the subscriber's line"). The CDP e2e suite covers the switch to Sources.

## Workflow follow-up

- PO confirms or flips the recorded defaults (framework chip shown, growth badge kept, "Root container only" title); moved to `docs/team/backlog.md` (message-bus-tab, "PO review of recorded defaults").
- Archive the change after review.
