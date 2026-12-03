## 1. Contracts and fixtures

- [x] 1.1 Append the `update-highlighting` block to `src/shared/types.ts`: `'update-counts'` in `HookEventKind`, `UpdateCountsPayload`, `UpdateHighlightStatus`, `UpdateFlash`, the optional `AureliaHooks` members `enableUpdateHighlight`, `getUpdateCounts`, `clearUpdateCounts`, `getUpdateFlashes`, and the D6 envelopes `DEVTOOLS_PAGE_PORT_PREFIX`, `DevtoolsClosedMessage`, `ContentToPageMessage`
- [x] 1.2 Export the overlay palette constants and the host/`Range` rect helper from `src/hook/overlay.ts` (no behaviour change; existing overlay tests stay green)
- [x] 1.3 Add `build:prod` (`vite build --mode production --outDir dist-prod`) to `e2e/fixtures/aurelia-app/package.json`, a second `webServer` on port 4174 in `e2e/playwright.config.ts`, and ignore `dist-prod`
- [x] 1.4 Update `docs/team/architecture.md`: §4 adds `update-counts` and the three D6 envelopes; §4.1 gets an `update-highlighting` row (`enableUpdateHighlight`, `getUpdateCounts`, `clearUpdateCounts`, `getUpdateFlashes`; `performance-track` adds its own row); §5 documents the page-bound direction devtools page -> background (port) -> contentscript (`tabs.sendMessage`) -> page (`postMessage`)
- [x] 1.5 Move `wrapOnce` and its `MARK` set from `src/hook/timeline.ts` to a new `src/hook/patch.ts`; `timeline.ts` imports it (no behaviour change; existing timeline tests stay green)

## 2. Binding owners (hook, TDD)

- [x] 2.1 Write failing `tests/hook-binding-owners.spec.ts`: WeakMap filled from `controller.bindings` including `viewsOf` views; fallback owner by `constructor === rootCtor` on mangled-shaped fakes, cached after first hit; `componentOf` walks a synthetic view up to its custom element
- [x] 2.2 Implement `src/hook/binding-owners.ts` until 2.1 passes

## 3. Update highlighter (hook, TDD)

- [x] 3.1 Write failing `tests/hook-updates.spec.ts` (fake `raf`, timers, happy-dom document): flag off = original called N times, no `raf`/owner lookup/map write; prototype found by walk and patched once across two enables; `pending` when no binding then patched on `onTreeChanged`; owner `state === 1` not counted; synthetic view counted on custom element; 100 calls one frame = one box, count 100, no rect read inside `updateTarget`; timer restart instead of stacking (900 ms present, 1100 ms gone); 50-box cap highest-count first with all counts kept; one `update-counts` event with totals per frame; `clearUpdateCounts` empties; disable removes the host and counts; v1 returns `unsupported` and patches nothing; `onDevtoolsClosed` disables
- [x] 3.2 Implement `src/hook/updates.ts` (patch the prototype found by the walk with `wrapOnce` from `src/hook/patch.ts`, no own `WeakSet`; the one module-level `on` gate is checked inside the wrap function; flash host `<au-devtools-updates>`, closed shadow root, reduced-motion and forced-colors CSS, `shortcut:` comment on the 50-box cap) until 3.1 passes
- [x] 3.3 Wire into `src/hook/install.ts`: the four hook methods, `onTreeChanged` from the tree observer callback, drop counts for removed ids, and the `message` listener for a `ContentToPageMessage` (imported type; checks `event.source === window`); unit test the listener

## 4. DevTools lifetime (extension scripts, TDD)

- [x] 4.1 Write failing tests: `devtools.ts` applies every row of its pref-to-hook table (D5), here `enableUpdateHighlight(true)`, after (re)install when the preference is on and on a `storage` event for the key; it opens a `au-devtools-page:<tabId>` port and reconnects on disconnect; `background.ts` sends `au-devtools:devtools-closed` to the tab on that port's disconnect; `contentscript.ts` relays it to `window.postMessage`
- [x] 4.2 Implement in `src/devtools/devtools.ts`, `src/background/background.ts`, `src/contentscript/contentscript.ts` until 4.1 passes, importing `DEVTOOLS_PAGE_PORT_PREFIX`, `DevtoolsClosedMessage` and `ContentToPageMessage` from `src/shared/types.ts`

## 5. Settings and shortcut (UI, TDD)

- [x] 5.1 Write failing unit tests: `PREF_UPDATE_HIGHLIGHT` defaults off and syncs through `syncSetting`; Alt+U toggles the preference and calls `debugHost.enableUpdateHighlight`, Alt+Ctrl+U / Alt+Shift+U / Alt+Meta+U do nothing; v1 announces "Not available for Aurelia 1" and changes nothing; live region says "Update highlighting on/off"; enable `{ error: 'boom' }` shows "Could not attach to bindings: boom" with Retry that calls enable again; settings popover renders the checkbox after "Highlight on hover" with `aria-keyshortcuts="Alt+U"`, `aria-describedby` hint, and `aria-disabled` + v1 hint on Aurelia 1
- [x] 5.2 Add `PREF_UPDATE_HIGHLIGHT` to `src/sidebar/preferences.ts`; add `enableUpdateHighlight`, `getUpdateCounts`, `clearUpdateCounts` eval wrappers to `src/sidebar/sidebar-debug-host.ts` (JSON-stringified args, `{ error }` on failure, `orUnavailable` for a missing method)
- [x] 5.3 Implement in `src/sidebar/devtools-shell.ts` (state, `KeyU`, `syncSetting`, status/error) and `settings-popover.html|ts` (checkbox, `.setting-hint`, `.notice-error` + Retry); add `.setting-hint` to `src/sidebar/sidebar-app.css` until 5.1 passes

## 6. Tree counts and Clear counts (panel, TDD)

- [x] 6.1 Write failing `tests/components-tab-updates.spec.ts` (`createFixture`, fake host): count badge is last, `×9999+` above 9999 with exact title, `recent` class for 600 ms after a change, row `aria-label` contains "updated 2 times", search for "2" or "×" does not match the count badge, 20 events in 200 ms apply once with the last totals, counts survive a tree refresh, no badges and no `Clear counts` with the setting off or in the error state, `Clear counts` calls `clearUpdateCounts`, announces "Update counts cleared" and is `aria-disabled` when all counts are 0, counts pulled on show
- [x] 6.2 Implement in `src/panel/tabs/components-tab.ts|html` and `src/sidebar/components/tree-view.ts|html` (`TreeBadge.count|className|title`, search skip), plus CSS in `src/sidebar/sidebar-app.css`: `.node-kind.recent` (`--accent-text`), container query below 320 px hiding kind badges before the count and collapsing `Clear counts` to `×0`
- [x] 6.3 Extend the tokens contrast unit test with `--accent-text` on `--bg-selected` in both themes; adjust the token only if it fails

## 7. End-to-end acceptance (Playwright)

- [x] 7.1 `e2e/tests/update-highlighting.spec.ts` (panel-bridge + injected hook): counter `+` flashes `counter` only with rect within 1 px of its host and the list empty after 700 ms; tree shows `×1` then `×2` and `aria-label` "updated 2 times"; idle enable and `if` toggle give no flash and no count; clicking the count badge only selects the row; `Clear counts` resets and the counter host's `className`, `style` and attributes are unchanged; setting off gives no flash and no `au-devtools-updates` element; the settings dialog shows the checkbox with hint and `aria-keyshortcuts`
- [x] 7.2 `[e2e-prod]`: run the counter-flash test against `http://localhost:4174` (production fixture build)
- [x] 7.3 `[cdp]` in a new `e2e/tests/update-highlighting-devtools.spec.ts` reusing the `store-devtools.spec.ts` launch/CDP helpers: show the Aurelia panel, focus a non-input element, press Alt+U, click `+` in the page and assert a `counter` flash via `getUpdateFlashes()`; close the DevTools frontend target and assert a further click gives no flash
- [x] 7.4 Manual checklist in real Chrome: the checklist is in `docs/team/ux/update-highlighting.md` §7; "hidden panel keeps flashing" is automated in `update-highlighting-devtools.spec.ts` (Console panel shown, and after a reload); the remaining visual checks (reduced motion, forced colours, narrow tree pane, flash vs hover box) moved to `docs/team/backlog.md` under `update-highlighting`

## 8. Docs and gates

- [x] 8.1 `docs/user-guide.md`: the setting, what counts (parent flashes for `value.bind`), the Alt+U row in the shortcut table, v1 not supported
- [x] 8.2 `bun test`, `bun run lint` (zero warnings), `bun run build`, `bun x playwright test --config=e2e/playwright.config.ts` all green; tick the architecture §10 drift checklist. Drift check: no `_resolvers`, `hooks.Aurelia`, `globalThis.ListenerBinding` or `constructor.name` in the new hook modules; `chrome.*` stays in `sidebar-debug-host.ts` and `devtools.ts`; patches no-op behind one gate when off
