# Design: update-highlighting

## Context

See proposal.md for the why, `specs/component-update-highlighting/spec.md` for behaviour and `docs/team/ux/update-highlighting.md` for the visuals. Facts from the code that shape the approach:

- The hook (`src/hook/install.ts`) already wires sibling modules (`tree.ts`, `overlay.ts`, `stream.ts`, `timeline.ts`, `watch.ts`). `tree.ts` exports `walkControllers` and `viewsOf`, which include template-controller views (`controller.children` alone misses them, capabilities §13.1).
- `overlay.ts` owns the hover box host and its palette in a `CSS` constant. Its host *is* the box (`display:none` when hidden), so flashes cannot share it.
- `devtools.ts` is the only caller of `setStreaming` and re-installs the hook on `onNavigated` and pane `onShown`. It is an extension page of the same origin as panel and sidebar, so it can read `localStorage` preferences and receive `storage` events.
- `devtools-shell.ts` has a capture-phase `keydown` listener on the surface window (Alt+P, Alt+H), `restoreSettings()` and `syncSetting(key)`.
- There is no existing "DevTools closed" signal: the content script opens a `content-connection` port to the background, and nothing tells the page that DevTools went away.
- Spike (§13.0, §13.1): binding class names are mangled in every bundle; `_controller` is mangled to an unknown short name; `ContentBinding` carries `${x}`; owner `state === 2` filters the first render.

## Goals / Non-Goals

**Goals:** one hook module that owns patching, counting and flash drawing; a contract that the panel, sidebar and `devtools.ts` share; DevTools-close cleanup that does not depend on the panel being visible.

**Non-Goals:** a settings framework beyond the small pref-to-hook table in D5 (it has two rows: this preference and `performance-track`'s); repositioning boxes on scroll; any per-binding data.

## Decisions

### D1. Two new hook modules
- `src/hook/binding-owners.ts`: `createBindingOwners({ walk })` with `index(roots)` (fills a `WeakMap<binding, controller>` from `walkControllers` over `controller.bindings`, including views from `viewsOf`) and `ownerOf(binding, rootCtor)` (WeakMap hit, else `Object.values(binding).find(v => v?.constructor === rootCtor)`, cached). Also `componentOf(controller)` walking `parent` to the nearest `vmKind === 'customElement'`. Separate because `message-bus-tab` reuses it (roadmap item 7).
- `src/hook/patch.ts`: `wrapOnce(proto, method, wrap)` and its per-prototype `MARK` set, moved unchanged out of `timeline.ts` (which then imports it). One patching mechanism for the whole hook, so no prototype method is wrapped twice by two modules.
- `src/hook/updates.ts`: `createUpdateHighlighter({ owners, getInstanceId, emit, raf, now, setTimeout, document, isV1 })` returning `enable`, `counts`, `clear`, `flashes`, `onTreeChanged`, `onDevtoolsClosed`. Pure over injected timers and document so `bun test` drives it with fakes.
- Alternative rejected: putting this in `overlay.ts` (311 lines, different lifecycle, and the hover host semantics would leak).

### D2. Patch by prototype walk, gated by one flag
For each binding in walked controllers, climb `Object.getPrototypeOf` until `hasOwnProperty('updateTarget')`; patch that prototype with `wrapOnce(proto, 'updateTarget', (orig) => function (v) { if (on) record(this); return orig.call(this, v); })` from `src/hook/patch.ts`, whose `MARK` set makes a second enable (or another module) a no-op. No module-local `WeakSet`. The single gate `on` is a module-level `let` read inside the wrap function. `record` does the owner lookup, `state === 2` check, `counts.set`, `dirty.add` and one `raf` request if none is pending. Disable sets `on = false`, cancels the frame, removes the host, clears maps; prototypes stay patched (unpatching races with other wrappers such as Timeline's). If no binding is found, `enable` returns `status: 'pending'` and `onTreeChanged` (called from the existing tree observer callback in `install.ts`) retries.
- Alternative rejected: `constructor.name` matching (mangled, §13.0) and patching `Controller` (no per-binding signal).
- Implementation note: `if.bind` / `repeat.for` are property bindings in the parent's template whose target is the template controller's view model, so toggling an `if` would count on the parent. `record` skips a binding whose `target.$controller` is a template controller (public `target` and `$controller` members), which keeps the "if turning on does not count" rule; `value.bind` into a custom element still counts on the parent.

### D3. Flash layer
`<au-devtools-updates>` with a closed shadow root, created lazily on the first drawn frame. One frame: take `dirty`, sort by count, keep 50, read rects (host `getBoundingClientRect`, or a `Range` over `controller.nodes` for containerless, reusing the rect helper exported from `overlay.ts`), upsert one box element per component id, reset its expiry to `now + 600`. A single `setTimeout` sweeps expired boxes. Fade is a CSS transition on opacity started 300 ms before expiry, disabled by `@media (prefers-reduced-motion: reduce)`; `forced-colors` mirrors `overlay.ts`. Colours come from constants exported by `overlay.ts` (`ACCENT`, `LABEL_BG`, `LABEL_TEXT`, `LABEL_NAME`), no new literals. `getUpdateFlashes()` returns the live box list `{ componentId, name, count, rect }`.

### D4. Contracts (architecture.md §4 / §4.1)
`src/shared/types.ts`, appended in an `// update-highlighting` block. Every cross-context message is declared here (architecture §4 keeps all envelopes in this file) and imported by `hook/install.ts`, `contentscript.ts`, `background.ts` and `devtools.ts`; no string literal for these names elsewhere:
```ts
export type HookEventKind = ... | 'update-counts';          // payload: UpdateCountsPayload
export interface UpdateCountsPayload { counts: Record<string, number> }   // totals of changed componentIds
export interface UpdateHighlightStatus { enabled: boolean; status: 'ok' | 'pending' | 'unsupported' }
export interface UpdateFlash { componentId: string; name: string; count: number; rect: { x: number; y: number; width: number; height: number } }
// AureliaHooks (optional members)
enableUpdateHighlight?: (on: boolean) => UpdateHighlightStatus | { error: string };
getUpdateCounts?: () => Record<string, number>;
clearUpdateCounts?: () => true;
getUpdateFlashes?: () => UpdateFlash[];

// DevTools lifetime (D6)
export const DEVTOOLS_PAGE_PORT_PREFIX = 'au-devtools-page:';                 // port name: prefix + tabId (devtools page -> background)
export interface DevtoolsClosedMessage { type: 'au-devtools:devtools-closed' } // background -> contentscript (tabs.sendMessage)
export interface ContentToPageMessage { source: 'aurelia-devtools-content'; type: 'devtools-closed' } // contentscript -> page (window.postMessage); first page-bound envelope
```
`docs/team/architecture.md` gets `update-counts` and the D6 types in §4, a §4.1 row for the four methods, and the new page-bound direction (devtools page -> background -> contentscript -> page) in §5. Pushed totals (not deltas) so a dropped batch self-heals. Emission goes through `stream.emit`, which is already gated by `setStreaming`; when the panel is shown again the tab pulls `getUpdateCounts()`.

### D5. Who applies the preference
`devtools.ts` keeps one pref-to-hook table (pref key → hook call) and, for every row, reads the pref and evaluates the call after every hook (re)install and on `storage` events for that key. This change adds `au-devtools.updateHighlight` → `hook.enableUpdateHighlight(on)`; `performance-track` (its D4a) adds `au-devtools.performanceTrack` → `hook.configurePerformanceTrack({ enabled: on })`. Failures are ignored. This makes the setting work with only the sidebar open, after navigation, and with no UI visible. The shell (`devtools-shell.ts`) writes the preference (checkbox, Alt+U) and also calls `debugHost.enableUpdateHighlight(on)` directly to get a status for the error/Retry UI; the call is idempotent, so two callers are harmless. Status lives on the shell (`updateHighlightStatus`, `updateHighlightError`) and is read by the settings popover and the Components tab through bindings/getters.
- Alternative rejected: only the UI applies it (misses navigation and the "no UI shown" case).

### D6. DevTools-close signal
All three messages use the D4 types. `devtools.ts` opens `chrome.runtime.connect({ name: DEVTOOLS_PAGE_PORT_PREFIX + tabId })` and reconnects (and re-applies D5) if the port drops while the page is alive. `background.ts` `onConnect` for that prefix: on `onDisconnect` it sends a `DevtoolsClosedMessage` with `chrome.tabs.sendMessage(tabId, …)`. `contentscript.ts` relays it as a `ContentToPageMessage` with `window.postMessage(…, '*')`. The hook listens for that message (checking `event.source === window` and `source`) and calls `enableUpdateHighlight(false)` (and `setStreaming(false)`); `performance-track` (its D4b) adds `configurePerformanceTrack({ enabled: false })` to the same listener. Stored prefs are untouched, so D5 re-applies them when DevTools reopens. No new permission. When the MV3 service worker is stopped, the port disconnects too: the hook briefly disables, then the devtools page reconnects and re-enables (accepted, D-Risk 2).
- Alternatives rejected: a lease renewed by a timer while DevTools is open (timer runs while hidden, against architecture §6); `chrome.tabs.connect` from the devtools page directly to the content script (devtools-page access to `tabs` is not guaranteed).

### D7. Tree badge and throttle
`components-tab.ts` keeps `updateCounts: Record<string, number>` and `recentIds: Record<string, true>`; incoming `update-counts` events are merged into a pending map and flushed by a 250 ms timer (stopped while hidden). `badgesOf(node, count, recent)` appends `{ text: '×N', word: 'updated N times', count: true, className: recent ? 'node-kind recent' : 'node-kind', title }`; `TreeBadge` gains optional `count`, `className` and `title`, and the template binds `class.bind="badge.className"` (precomputed, no template expression). The tree-view search skips badges with `count: true` so `×N` never matches. `ariaLabel` already joins badge words, giving "counter, updated 2 times". Recent ids expire with one 600 ms timer per flush.

### D8. Shortcut
Add `else if (event.code === 'KeyU') this.toggleUpdateHighlight();` to `onShortcut`. `toggleUpdateHighlight` returns early with the v1 announcement when `aureliaVersion === 1`.

### D9. Production fixture build
Add `"build:prod": "vite build --mode production --outDir dist-prod"` to the fixture and a second Playwright `webServer` (`vite preview --outDir dist-prod --port 4174`). The `[e2e-prod]` test uses `http://localhost:4174`. `dist-prod` is git-ignored with the fixture's `dist`.

## Risks / Trade-offs

- [The owner fallback relies on the binding holding its controller as an own enumerable value] → Verified in both builds by the spike; unit test with mangled-shaped fakes; unowned updates are ignored, not thrown.
- [Service worker restart disconnects the port and briefly disables flashing] → Reconnect plus re-apply in `devtools.ts`; the flash is a diagnostic, a sub-second gap is acceptable.
- [Pages with hundreds of updating components per frame] → 50-box cap (`shortcut:` comment in `updates.ts`); counts stay exact.
- [Boxes do not follow scroll] → Lifetime ≤ 600 ms; accepted.
- [`--accent-text` on `--bg-selected` contrast not measured] → Extend the tokens contrast unit test to that pair in both themes; adjust the token if it fails.
- [Patches stay installed after disable, other wrappers may chain] → Wrapper only calls through; all hook patching goes through the shared `wrapOnce`, so `updateTarget` is wrapped at most once per prototype.

## Migration Plan

Additive. Default off, so existing users see no change. Rollback is reverting the change; the preference key is ignored by older builds.

## Open Questions

- UX §8: counts in the sidebar inspector header and rolled-up counts on collapsed ancestors. Both deferred; neither changes this design.

## Test paths

Scenario titles in the specs carry a tag: `[unit]` = `bun test`; `[e2e]` = Playwright through `e2e/helpers/panel-bridge.ts` or `page.evaluate` on the injected hook; `[e2e-prod]` = Playwright against the `--mode production` fixture build (D9); `[cdp]` = Playwright driving the real DevTools frontend over CDP, as in `e2e/tests/store-devtools.spec.ts` (Alt+U in the real panel, DevTools close); `[manual]` = manual check in real Chrome (hidden panel keeps flashing, reduced motion, forced colours, narrow pane).
