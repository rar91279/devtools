# Design: aurelia-panel-shell

## Context

See proposal.md (Why). Binding inputs: `docs/team/architecture.md` (ARCH) §1.5, §2, §4, §5.1, §6, §8 and §10; `docs/team/design-constraints.md` (DC); `docs/team/ux/aurelia-panel-shell.md` (UX), which holds the mockups, copy, the shortcut table and the measured contrast numbers. This design only fixes how the code is laid out.

What exists today:
- `src/sidebar/sidebar-app.{ts,html,css}` (942 / 509 / 1279 lines) holds the toolbar, notices, tree block, all inspector sections including Timeline, the tokens (`:root`, `:root.dark` and a duplicated `@media (prefers-color-scheme: dark)` block), `restorePreferences`/`persist` (try/catch) and `applyTheme` (from `debugHost.getThemeName()`).
- `SidebarDebugHost.attach(consumer: SidebarApp)` is the only UI module that calls `chrome.*`. It handles Elements `onSelectionChanged`, the picker and property polling, and the per-section getters (`getDependencies`, `getRouteInfo`, ...) through `evalHook`. Today `evalHook` swallows errors and returns `null`.
- `devtools.ts` creates the Elements sidebar pane and injects the hook on `onShown`.
- `src/sidebar/components/property-list` is the only value renderer.

## Goals / Non-Goals

**Goals:**
- Move code without forking it: the inspector markup and logic move out of `sidebar-app` into `<inspector-view>` and are not rewritten.
- The panel and the sidebar are two thin shells over the same components and the same `SidebarDebugHost`.
- Every acceptance criterion has a deterministic Playwright or unit check, without screenshots.

**Non-Goals:**
- A new tree data source, `tree-view` with roving tabindex, or in-place filter. These belong to `controller-component-tree`. The panel reuses today's tree rows, moved from `sidebar-app`.
- The hover overlay, picker in the panel, and `SelectMessage` panel-to-sidebar sync. These belong to `overlay-highlight-and-reveal` and `controller-component-tree`.
- Any page-side hook change. Timeline, Router, Services and Store content.

## Decisions

### D1. Component layout (ARCH §2)
New shared elements go in `src/sidebar/components/`: `inspector-view`, `tab-bar`, `split-pane`, `state-notice` and `settings-popover`. The panel lives in `src/panel/`: `main.ts` registers the shared components plus `PanelApp`, `panel-app.*`, and `tabs/{components,timeline,router,services,store}-tab.*`. `panel.html` sits at the repo root next to `sidebar.html`. `vite.config.mjs` gets the input `'build/panel': src/panel/main.ts` and a copy target for `panel.html`. `manifest.json` adds `panel.html` to `web_accessible_resources`.
*Alternative:* a `src/shared-ui/` folder. Rejected because ARCH §2 keeps `src/sidebar` as the shared folder, and moving it would mean a rename.

### D2. Debug host consumer interface
`SidebarDebugHost.attach(consumer: DebugHostConsumer)` takes a small interface. It contains the callbacks `sidebar-app` already receives today (detection, selection, property updates, invalidation). `SidebarApp` and `PanelApp` both implement it. Inside the panel, the Components tab and `<inspector-view>` get the host through Aurelia DI (`IDebugHost` token registered in each `main.ts`). This keeps `chrome.*` inside `sidebar-debug-host.ts` (ARCH §1.5).
*Alternative:* a second host class for the panel. Rejected because it would duplicate eval code.

### D3. Inspector extraction
`<inspector-view>` takes over the sections block of `sidebar-app.html` without the Timeline section. It also takes the related view-model state and methods: section toggling, `au-devtools.sections`, edit, evaluate and section loaders. Bindables: `component` (the selected `IControllerInfo`) and `compact`. `sidebar-app` keeps the toolbar, search dropdown, notices and the new link. Timeline CSS stays in place until `app-timeline-tab` reuses or deletes it. The existing `sidebar-app.spec.ts` cases that target inspector logic move to `inspector-view.spec.ts` unchanged except for the setup. That is the regression guard for the move.

### D4. Per-section errors
`evalHook` (and the expression eval path, which already does this) returns `{ error: string }` when an exception is thrown inside the eval (today's inner `catch { return null; }` becomes `catch (e) { return { error: String(e) }; }`) or `exceptionInfo` is set, instead of `null`. `null` still means "no data". Its signature changes from `Promise<T | null>` to `Promise<T | HookCallError | null>`, and so does every public getter built on it: `getLifecycleHooks`, `getComputedProperties`, `getDependencies`, `getEnhancedDISnapshot`, `getRouteInfo`, `getSlotInfo` and `getTemplateSnapshot`. Each caller guards the result with `isHookCallError` before using it as data. `getComputedProperties` currently does `.then(r => r || [])`; it becomes `.then(r => isHookCallError(r) ? r : r || [])`, so an error object never reaches the view as an array. `getComponentTree` is deliberately not in this list: it keeps swallowing failures into `[]` (today's behaviour), and the panel shows no tree error in this change. Tree errors come with `controller-component-tree`, whose `getComponentTreeV2` already returns `ComponentTreeSnapshot | HookCallError` and renders through `<state-notice state="error">`. The return-type change and the caller guards land in the same task (4.2), so the build and the sidebar stay green before `<inspector-view>` exists; until 4.4, `sidebar-app` treats a `HookCallError` like `null`.
Type addition: `export interface HookCallError { error: string }`, plus a type guard `isHookCallError`, in `src/shared/types.ts`. This matches the ARCH §4.1 eval rule.

`<inspector-view>` keeps a `sectionErrors: Record<SectionId, string | null>` and `retry(section)` re-runs only that section's loader. It renders through `<state-notice state="error">` and is the only section error renderer. It absorbs the DI error from `main-world-early-hook` (detection-status-ui "DI read failure shows a section error with Retry"), which leaves `sidebar-app` when the sections move (task 4.4), so there are never two renderers. One rule for every section, Dependencies included:
- Copy: "Could not read <section name in lower case>." (Dependencies: "Could not read dependencies.", the hook change's copy). The raw `error` string is shown below it as a muted detail line, never as the only text.
- Button: visible text "Retry", accessible name "Retry <Section name>" through `aria-label` (Dependencies: "Retry Dependencies"). The name starts with the visible text (WCAG 2.5.3), so the hook change's "a `Retry` button" still holds, and names stay unique when several sections fail.
- Role: `role=alert` on the notice only when the error first appears, not on re-render.
- Focus: after a successful Retry, focus moves to that section's header button (the hook change's rule), because the Retry button is removed. If the retry fails again, focus stays on the new Retry button.

The DI empty reasons ("No dependencies.", "Not available for this build.", "Not available for Aurelia 1.") from the hook change stay section content and move with the DI section unchanged.

### D5. State notice, detection status and live region
Precondition: `main-world-early-hook` merges first (ARCH §9). This change builds on what that change adds to `sidebar-app` (its design D6): `isNotFoundNoHook` (variant B), `isNotFound` (variant A), `showChecking` / `checkingDelayElapsed` (the 300ms timer), the precedence extension reloaded > disabled > detected > B > A > detecting, `debugHost.reloadInspectedPage()`, and the one `<div aria-live="polite">` wrapper around the notices.

**Detection status, moved not rebuilt.** The hook change's precedence getters and its 300ms `checkingDelayElapsed` timer move out of `sidebar-app` into `src/sidebar/detection-status.ts`: a plain class `DetectionStatus` (no `chrome.*`) with `update(snapshot, invalidated)`, `start()` (arms the one 300ms timer), `stop()` (clears it) and a getter `notice: 'invalidated' | 'disabled' | 'not-found-reload' | 'not-found' | 'detecting' | null` (`null` means detected, or still checking before 300ms). Both shells create one and render `<state-notice state.bind="status.notice">`. `sidebar-app` calls `start()` in `attached` and `stop()` in `detaching`. `panel-app` also calls `stop()` when hidden and `start()` when shown again while still checking. The hook change's precedence and delay tests in `sidebar-app.spec.ts` move to `tests/detection-status.spec.ts` with only the setup changed. No second timer is written.

**`<state-notice>` contract.** `<state-notice state title message retry.bind retry-label reload.bind>`. `state` is one of `detecting | not-found | not-found-reload | disabled | invalidated | empty | loading | error`. It renders the existing `.notice`, `.notice-title`, `.empty`, `.notice-error` and `.tool-btn` classes, so the CSS moves without changes. The global copy is the `sidebar-app.html` copy **after `main-world-early-hook` merged**, not today's:
- `detecting`: "Looking for Aurelia…".
- `not-found` (variant A, pre-hook present): "No Aurelia application detected" / "This page has not started an Aurelia app. Apps started later are picked up automatically." No button.
- `not-found-reload` (variant B, pre-hook absent): "No Aurelia application detected" / "The extension was not active when this page loaded. Reload the page to attach." and one `<button type="button">` "Reload page" that calls `reload` (bound to `debugHost.reloadInspectedPage()`). It is never called automatically.
- `disabled`: unchanged copy, no button. `invalidated`: unchanged copy, `role=alert`.
- `error`: the D4 copy and the "Retry" button named "Retry <retry-label>" that calls `retry`.

The "Check again" button from UX §4.2 is dropped: variant A picks up late apps by itself and variant B offers "Reload page" (the hook UX §1.3 wins because it merges first).

**One live region.** Each shell (`sidebar-app`, `panel-app`) owns one `<div class="sr-only" role="status" aria-live="polite" aria-atomic="true">${statusMessage}</div>`. This region **replaces** the hook change's `<div aria-live="polite">` notice wrapper: task 3.2 removes that wrapper (the notices render without any `aria-live`), so the document has exactly one `[aria-live]`. The shell writes the new notice title to the region once when `status.notice` changes (and "Aurelia 2 app detected" on detection), never on every poll, which keeps the hook change's "announced once when it changes" rule. Superseded in `main-world-early-hook` detection-status-ui: the sentence "All detection notices SHALL be rendered inside a single element with `aria-live="polite"`" and the scenario "Live region persists". This change's "One region per page" replaces them; the shell region is in the DOM in every state, so the intent still holds. The hook change's tests that assert the wrapper (its tasks 7.2 and 7.3) are rewritten in task 3.2 to assert the shell region. Components announce through an `IAnnouncer` (one method, `announce(text)`, which the shell implements and registers in DI). Tree announcements are throttled to one every 2s inside the announcer.

### D6. Tab bar
`panel-app` declares the tabs as one array `PANEL_TABS: { id, label }[]` in the A1 order Components, Timeline, Router, Services, Store; the tab bar and the tab panels are rendered from it with `repeat.for`, and a placeholder tab is one entry pointing at the shared placeholder view. A feature change (for example the Services tab, roadmap #7 "The Services tab, added to the panel role=tablist") replaces its placeholder entry's view; it does not add markup to `tab-bar` or `panel-app.html`. Services is a placeholder here, not left out, because roadmap #2 A1 lists it in the tablist.
`<tab-bar tabs.bind active.two-way>` implements the WAI-ARIA tabs pattern with automatic activation (UX §5.1). The tabs are `id=tab-<id>` and `aria-controls=panel-<id>`. Below 400px (container query on the `panel-app` root) a menu button with `menuitemradio` items replaces the tab list visually. The tab list stays in the DOM and is hidden with `display:none` only below 400px. `panel-app` uses `show.bind` / the `hidden` attribute for tab panels rather than `if.bind`, so they stay mounted. The active tab is persisted under `au-devtools.panel.tab`. Ctrl+[ and Ctrl+] cycle tabs from anywhere in the panel. F6 is left out (optional in UX).

### D7. Split pane
`<split-pane storage-key default-ratio="0.35" min-start="200" min-end="240">` with `au-slot` `start` and `end`. The host has `container-type: inline-size`. One `@container (max-width: 719.98px)` rule switches the grid to rows. The view-model reads the orientation from a `ResizeObserver` on the host (width < 720 means horizontal). It only uses this for ARIA and the arrow axis, since the CSS layout is set by the container query. It stores the ratio per orientation under `au-devtools.split.<key>.<v|h>`. Size is a CSS custom property `--split-start` (px) computed from the ratio. `aria-valuenow = round(ratio*100)`. Keys: 16px per arrow, 64px with Shift, Home/End, Enter or dblclick to reset. Pointer drag uses `setPointerCapture`.
*Alternative:* store pixels. Rejected because a ratio survives panel width changes.

### D8. Tokens and theme
The `:root` and `:root.dark` blocks move to `src/sidebar/tokens.css`, which both `main.ts` files import. The `@media (prefers-color-scheme: dark)` copy is deleted. `src/sidebar/theme.ts` exports `resolveTheme(setting, devtoolsTheme, prefersDark)`, a pure function, and `applyTheme(root, theme)`. Each `main.ts` calls them at startup, on `matchMedia` change and on settings change. `devtoolsTheme` comes from `debugHost.getThemeName()`. Token value changes: `--text-faint` light `#6b7075`, dark `#8f949a`. Selected-row secondary text and `[aria-pressed=true]` toolbar buttons use `var(--text)`. `.sr-only` is added to `tokens.css`. Contrast is checked by `tests/tokens.spec.ts`, which reads `tokens.css` with `fs`, parses the custom properties of the two rules with a regex, alpha-composites `rgba()` over `--bg`, and checks the pairs in the ui-theme spec. It has a ~15-line luminance helper and no new dependency.
*Alternative:* keep the media block and generate it at build time. Rejected because it adds a build step. The cost is one frame of light theme before `main.ts` runs on a dark OS with Auto (UX open question 2), which is acceptable for a DevTools page.

### D9. Settings and preferences
`src/sidebar/preferences.ts` exports `readPref(key, parse, fallback)` and `writePref(key, value)`. Both are wrapped in try/catch as `restorePreferences`/`persist` are today, and `sidebar-app` switches to them. The keys are those in UX §10. `<settings-popover>` is a non-modal `role=dialog` with native checkbox and radio inputs. It closes on Escape or an outside click and returns focus to the gear. Both shells listen to `window`'s `storage` event and re-apply follow, highlight and theme. Hover highlight is stored and mirrored into the disabled `hl` toggle's `aria-pressed`. This change owns the key names: `preferences.ts` exports them as constants (`PREF_FOLLOW_SELECTION = 'au-devtools.followChromeSelection'`, `PREF_HOVER_HIGHLIGHT = 'au-devtools.hoverHighlight'`, `PREF_THEME = 'au-devtools.theme'`, plus the panel tab, split and sections keys). `overlay-highlight-and-reveal` reads `PREF_HOVER_HIGHLIGHT` from `preferences.ts` and defines no key of its own (its earlier `au-devtools.highlightOnHover` was renamed there).

### D10. Open in Aurelia panel and panel visibility
Type addition (ARCH §4, already specified there): `export interface OpenPanelMessage { type: 'au-devtools:open-panel'; tabId: number; componentId?: string }`. The sidebar link calls `debugHost.openPanel(componentId?)`, which sends it with `chrome.runtime.sendMessage` and the inspected `tabId`. `componentId` is the selected `customElementInfo.instanceId` when there is one. `devtools.ts` keeps the `ExtensionPanel` handle from `panels.create`. On a matching `tabId` it calls `panel.show()` if `typeof panel.show === 'function'` and answers through `sendResponse({ shown: boolean })`. `openPanel()` resolves to that `shown` value, or `false` when no response arrives. On `false` the sidebar shows the "Switch to the Aurelia tab" fallback. Panel visibility: `devtools.ts` uses `panel.onShown(win)` / `onHidden` and dispatches `win.dispatchEvent(new CustomEvent('au-devtools:visibility', { detail: { visible } }))` on the last panel window. While hidden, `panel-app` pauses every timer it owns: its detection poll (`setInterval(pollDetection, DETECTION_POLL_MS)`, the same 2s poll `sidebar-app` runs, cleared with `clearInterval`), the `DetectionStatus` 300ms delay (`DetectionStatus.stop()`), and the debug-host polls through `debugHost.setActive(false)`. On `visible: true` it re-arms the detection poll, calls `start()` if still checking, and calls `setActive(true)`. `SidebarDebugHost.setActive(active)` is new (task 4.5): `false` clears `pickerPollingInterval` and `propertyWatchInterval` and remembers which were running (and the last `WatchOptions`); `true` restarts exactly those (`startPickerPolling()`, `startPropertyWatching(lastOptions)`). It is idempotent and leaves the event-driven watcher path alone. This is the single visibility hook point (see Contracts); `setStreaming` (ARCH §5) and the overlay's clear-on-hide use it later.

**The panel consumes `OpenPanelMessage` (ARCH §5.1).** `runtime.sendMessage` reaches every extension page except the sender, so the panel page receives the same message that `devtools.ts` handles. `panel-app` registers `debugHost.onRuntimeMessage('au-devtools:open-panel', ...)` in `attached` and removes it in `detaching`. It ignores messages whose `tabId` differs from the inspected tab (read through a new `debugHost.getInspectedTabId()`, so `chrome.*` stays in the host) and messages without `componentId`. Otherwise it activates the Components tab and calls the existing `debugHost.selectComponentByKey(componentId)`, the same path the sidebar search and tree rows use today, which ends in `consumer.onElementPicked(info)` and fills `<inspector-view>`. `controller-component-tree` (its design 13) later replaces the direct call with `selectComponent(componentId)`, which keeps calling `selectComponentByKey` internally and also selects, reveals and focuses the tree row; the filters and this scenario stay valid.

## Contracts (ARCH §4)

`src/shared/types.ts`, in a block commented `// aurelia-panel-shell`:
- `OpenPanelMessage` (as in ARCH §4). Consumers: `devtools.ts` (`panel.show()`) and `panel-app` (preselects `componentId`, D10).
- `HookCallError { error: string }` and `isHookCallError(x): x is HookCallError`. This is the one error shape and the one guard for hook call results in the UI. Later changes reuse it instead of declaring their own: `controller-component-tree` writes `HookResult = { ok: true } | HookCallError`, and `overlay-highlight-and-reveal` writes `SourceNavResult = boolean | HookCallError`. UI code detects errors only with `isHookCallError`.
- `ThemeSetting = 'auto' | 'light' | 'dark'`.
- `PANEL_VISIBILITY_EVENT = 'au-devtools:visibility'` with detail `{ visible: boolean }` (`CustomEvent<{ visible: boolean }>`). This is the single visibility hook point of the panel: `devtools.ts` dispatches it on the panel window from `panel.onShown` / `panel.onHidden`, and `panel-app` handles it (it pauses `DetectionStatus` and calls `debugHost.setActive(visible)`). Downstream changes (`setStreaming`, overlay clear-on-hide, timeline catch-up) subscribe through `panel-app` or `debugHost.setActive`, never with their own `chrome.devtools.panels` `onShown`/`onHidden` listeners. Where their specs say "the panel's `onHidden`", they mean this event with `visible: false`.

`src/sidebar/preferences.ts` exports the settings key constants (D9). Later changes import them instead of writing key strings.

This change uses no `HookEvent`/stream types and adds no hook methods. Its debug-host additions are `openPanel`, `getInspectedTabId`, `setActive` and the `evalHook` return type (D4). `reloadInspectedPage` and `hasPreHook` in `getDetectionState` come from `main-world-early-hook`.

## Risks / Trade-offs

- [Moving `sidebar-app` sections breaks existing tests or behavior] → the specs move with the code (D3), and the 244 baseline must stay green after each task group.
- [`panel.show()` is missing on Chrome < 140] → fallback copy plus a live-region announcement (UX open question 1, which ARCH §11 marks acceptable pending PO confirmation).
- [Container queries are not testable in happy-dom] → layout scenarios are Playwright-only (bounding boxes after `setViewportSize`). Unit tests cover the keyboard and the ratio math.
- [Real DevTools wiring (`panels.create`, `onShown`, `panel.show`) is not testable in Playwright] → unit tests with a `chrome` mock on `devtools.ts` (as `tests/devtools-optout.spec.ts` does), plus a manual checklist item.
- [One frame of wrong theme on first paint] → accepted (D8).
- [This change edits code that `main-world-early-hook` adds (notice wrapper, DI error, checking delay)] → the hook change merges first (ARCH §9). D4 and D5 name every piece that moves or is superseded, and the hook change's tests move with the code instead of being deleted.
- [Placeholder tabs (Timeline, Router, Services, Store) are visible before their features ship] → required by acceptance A1, which lists all five tabs. The copy says "Coming in a later version."

## Migration Plan

UI only, with no stored data migration. The existing keys `au-devtools.followChromeSelection` and `au-devtools.sections` are kept. Rollback is a revert of the change. The Elements sidebar keeps working on its own if the panel fails to register.

## Open Questions

- PO confirmation of the Chrome < 140 fallback copy (UX §12.1). Only the copy would change.
- Roadmap #7 says the Services tab is "added to the panel role=tablist". This change already adds Services as a placeholder (A1 wins), so the #7 change replaces the placeholder entry in `PANEL_TABS` instead of adding a tab. No A1 deviation remains; the #7 change should word its spec accordingly.

## Implementation notes

Deviations made while implementing, kept minimal:
- Shell logic shared by both surfaces lives in `src/sidebar/devtools-shell.ts` (`DevtoolsShell`, extended by `SidebarApp` and `PanelApp`), and the dropdown search moved into `<component-search>` so the panel reuses it. Neither was named in D1, both avoid forking code.
- `<inspector-view>` bindables are `component`, `attributes`, `node-type`, `context-tag` and `compact` (D3 named only `component` and `compact`; the others carry what the header and export already needed). Its empty notice is the shared copy on both surfaces.
- The Dependencies Retry re-runs `getEnhancedDISnapshot`, which is the call that loads that section today (tasks 4.1 said `getDependencies`).
- The four placeholder tabs share one `placeholder-tab` element; each is still its own `PANEL_TABS` entry.
- `IDebugHost` lives in `src/sidebar/di.ts` so `sidebar-debug-host.ts` stays free of the `aurelia` import (the e2e suite imports it in Node).
- The panel gets `tokens.css` and `sidebar-app.css` through CSS `@import` in `panel-app.css`; importing them from `src/panel/main.ts` would make them modules shared by both entries and move their CSS into the shared chunk. The theme is applied by the shell's `attaching`, not by `main.ts`.
- `devtools.ts` is a classic script and may only import types, so it uses an event-name literal typed as `typeof PANEL_VISIBILITY_EVENT`.
- The sidebar toolbar stays visible in every detection state (detected-only controls inside it) so the settings gear is always reachable.
- Known limit: the panel page only exists after the panel was shown once, so an open-panel request that creates it via `show()` brings the panel up without preselecting the component.
- The settings dialog is non-modal and does not trap Tab.
