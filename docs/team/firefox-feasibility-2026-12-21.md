# Firefox feasibility, 2026-12-21

A report only; nothing was built. The user decided on 2026-12-21 not to build a Firefox version for now. Unverified claims are marked (unverified).

## 1. Verdict

1. A Firefox build is feasible and the core works: the Aurelia panel, the Elements sidebar pane, `$0` selection, the hook installed through `inspectedWindow.eval`, editing, Timeline, Store and Router.
2. It loses the Sources pane, Open in Sources and the DevTools link handler (`openResource`, `setOpenResourceHandler`), and iframe inspection (`eval` takes no `frameURL`) until it is rebuilt. Leak check, memory, long-frame attribution, Performance tracks and agent tools degrade or disappear.
3. Demand is small: competitors have about 3-5% of their Chrome installs on addons.mozilla.org (AMO). A "Firefox lite" build costs about 3-4 rounds, then low but ongoing upkeep.

## 2. API by API

Sources: [BCD devtools](https://github.com/mdn/browser-compat-data/blob/main/webextensions/api/devtools.json), [MDN Extending the developer tools](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Extending_the_developer_tools), BCD `manifest/background.json` and `manifest/content_scripts.json`.

| API (where used) | Firefox status | What breaks | Fallback |
|---|---|---|---|
| `background.service_worker` | Not supported; Firefox MV3 uses `background.scripts` (event page) | Background does not load | Per-browser manifest with `"scripts": ["build/background.js"]`; `background.ts` uses no service-worker-only API |
| MAIN-world content script at `document_start` (prehook) | Supported since Firefox 128 | Nothing | `strict_min_version` 128 or later |
| `chrome.*` namespace, callbacks | Firefox exposes `chrome.*` next to `browser.*` | Nothing expected | No polyfill |
| `chrome.action.setIcon/setTitle/setPopup` | Supported in MV3 | Nothing | - |
| `runtime.*` messaging, `tabs.sendMessage/update` | Supported | `tabs.update` to `vscode://` may show an external-protocol prompt (unverified) | Accept the prompt |
| `devtools.panels.create`, `onShown/onHidden` | Since 54 | `onSearch` missing (not used) | - |
| `panels.elements.createSidebarPane`, `setPage` | Since 57 | `onShown/onHidden` fire only when switching sidebar panes, not DevTools panels (bug 1412317); breaks streaming and visibility | Treat the pane as visible, or poll `document.visibilityState` in the pane |
| `ExtensionSidebarPane.setHeight` | Missing | Only the Sources pane uses it | - |
| `panels.elements.onSelectionChanged` | Since 56 | Nothing | - |
| `panels.sources.createSidebarPane`, `onSelectionChanged` | Missing | No Sources pane | Already feature-detected |
| `panels.openResource` | Missing | Open in Sources and source links | Already returns `false`; offer Open in editor or copy `url:line` |
| `panels.setOpenResourceHandler` | Missing | No DevTools link handling | Already guarded |
| `inspectedWindow.getResources` | Missing | No page script list; weaker compiled-to-original mapping | Fetch the scripts and their `.map` files (partly exists) |
| `inspectedWindow.eval` | Since 54 | Values must be JSON-serializable, as in Chrome; Firefox 153+ needs a user grant for `file://` | - |
| `eval` options `frameURL`, `useContentScriptContext` | Not supported | Iframe inspection, the Frame select, per-frame hook install | Top frame only; later a content-script relay with `postMessage` |
| `$0`, `inspect()` in eval | Supported | `inspect(fn)` shows a preview, not the source | Reveal in Elements works; open function in Sources does not |
| `getEventListeners`, `queryObjects` in eval | Not available | No forced GC: leak check and memory counts less precise | Already guarded |
| `inspectedWindow.reload({ injectedScript })` | `reload` since 54; `injectedScript` unverified | Record from page start may fail | Prehook plus a start flag in `sessionStorage` |
| `devtools.network.onNavigated` | Since 54 | Nothing | - |
| `panels.themeName` | Since 55; values `light`/`dark` (Chrome `default`/`dark`) | Wrong value mapping | Map the values |
| `setThemeChangeHandler` | Missing; Firefox has `panels.onThemeChanged` | No live theme switching | Add an `onThemeChanged` branch |
| `performance.measure` with `detail.devtools` | Shown as User Timing markers; track groups and colours ignored (unverified) | No Aurelia track | Degrades to flat markers |
| `console.timeStamp` tracks | No track API in Firefox (unverified) | - | - |
| `devtoolstooldiscovery` agent tools | Chrome and chrome-devtools-mcp only | Event never fires | Harmless dead code |
| `performance.measureUserAgentSpecificMemory` | Chromium only | No page memory figure | Already feature-checked |
| `'long-animation-frame'` entries | Chromium only | No interaction attribution | Already guarded |
| `com.chrome.devtools.json` root | The extension fetches it itself | Root detection still works | - |
| Host permissions | User-controlled in Firefox MV3; can be withheld | Detector and prehook may not run until the site is granted | Onboarding hint using `permissions.contains` |
| `browser_specific_settings.gecko.id` | Required for AMO signing | - | Pick an id |
| `gecko.data_collection_permissions` | Required for new AMO extensions since 2025-11-03 ([announcement](https://blog.mozilla.org/addons/2025/10/23/data-collection-consent-changes-for-new-firefox-extensions/), [docs](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)) | Submission rejected without it | `"required": ["none"]`, minimum version 140 (ESR) |

## 3. Features on Firefox

- **Work:** detection and the toolbar icon; the Aurelia panel and all tabs in the top frame (tree, inspector, editing, expressions, Timeline, Store with the Redux shim, Router, DI, Resources, Messaging, i18n, Validation); the Elements pane following `$0`; Reveal in Elements; the picker; update highlight; settings (`localStorage`); the prehook's early capture; Open in editor through custom schemes.
- **Degrade:**
  - Theme needs `onThemeChanged` and value mapping.
  - Elements pane streaming suffers from the `onShown` bug.
  - Leak check and memory lose forced GC, listener counts and the page memory figure.
  - Interactions lose long-frame attribution.
  - Performance tracks become flat User Timing markers.
  - Source mapping is weaker without `getResources`.
  - Record from page start depends on `injectedScript` (unverified).
  - Sites may need an explicit permission grant.
- **Missing:** the Sources pane; Open in Sources; the DevTools link handler; iframe and cross-origin frame inspection until a relay replaces `frameURL`; agent tools; use while the debugger is paused.

## 4. Build and packaging

- **Manifest per browser:** keep `manifest.json` for Chrome; add a Firefox manifest (or a merge step in `vite.config.mjs`) without `minimum_chrome_version` and `version_name`, with `background.scripts` and `browser_specific_settings.gecko` (`id`, `strict_min_version: "140.0"`, `data_collection_permissions: { required: ["none"] }`).
- **Vite:** a `BROWSER=firefox` build into `dist-firefox/`, target `['chrome111', 'firefox128']` for the hook and prehook, copying the Firefox manifest. The byte bars are unaffected; the hook can be shared.
- **Code:** no `webextension-polyfill` (no new dependencies; Firefox has `chrome.*`). A small shim in `sidebar-debug-host.ts` and `devtools.ts`: theme mapping and `onThemeChanged`, an `IS_FIREFOX` flag to hide Open in Sources instead of failing silently, and the sidebar visibility workaround. Most Chrome-only calls are already feature-detected; the real work is the `frameURL` paths (`evalIn`, `evalAt`, `probeFrame`) and hiding what cannot work.
- **AMO review:** the bundles are minified, so a source upload with reproducible build steps is required ([source code submission](https://extensionworkshop.com/documentation/publish/source-code-submission/)). Expect questions about the 260 KB hook passed to `inspectedWindow.eval` (packaged, not remote code, so it should pass; unverified). Publishing on AMO is the upstream maintainer's call.

## 5. Testing

- Unit tests unchanged; add cases for the shim.
- `web-ext lint` on `dist-firefox/` (run with `bun x`, no new dependency).
- E2E: Playwright cannot load a Firefox extension or open the Firefox toolbox (its Firefox build uses Juggler, not CDP). Selenium with geckodriver can install a temporary add-on, but driving the toolbox needs fragile Marionette chrome context. Realistic plan:
  1. run the existing `panel-bridge.ts` approach (panel.html as a page with a `chrome.devtools` shim) in Playwright's Firefox project for Gecko rendering and CSS;
  2. smoke-test the hook in Firefox by injecting `hook.js` with `addInitScript` on the fixture app;
  3. a manual checklist with `web-ext run` for the toolbox, panel, sidebar and `$0`.

## 6. Effort and upkeep

| Part | Size |
|---|---|
| Manifest, Vite target, packaging, `web-ext lint` | S, half a round |
| Firefox shim (theme, sidebar visibility, hidden Sources and frame UI, permission hint) | M, about 1 round |
| Top-frame-only operation, auditing every `frameURL` path | S-M |
| Optional iframe support through a content-script relay | L, 1-2 rounds; skip at first |
| Optional source mapping without `getResources` | M |
| Firefox Playwright bridge, hook smoke test, manual checklist | M, about 1 round |
| AMO assets (source zip, build notes, data consent) | S |

About 3-4 rounds for the lite build. Upkeep: roughly 10-15% extra on each round that touches `chrome.devtools`, a second store review per release (days to weeks), and a separate manual checklist.

## 7. Risks and open questions

- **Demand:** AMO daily users (2026-12-21): React DevTools 158,148, Vue 53,579, Redux 38,131, Angular 8,566; against the Chrome Web Store that is about 3.2% (React) and 5.4% (Vue). No Aurelia devtools is on AMO. W3Schools puts Firefox at about 3.5% (Sep 2025). For Aurelia, likely a few hundred developers at most (unverified estimate).
- **Competitors:** React DevTools builds Firefox from the same codebase with its own manifest; Vue's Firefox listing was last updated 2025-06-11; Redux and Angular ship current Firefox builds. Their exact Firefox gaps are unverified.
- **Unverified:** `reload({ injectedScript })`; whether page CSP applies to `inspectedWindow.eval` of the hook; eval while paused; how the Firefox Profiler shows our measures; the install-time host permission grant.
- **Hook in Gecko:** stack traces read `fn@url:line:col` instead of `at fn (url:line:col)`, so source sites need a Firefox stack parser; `Function.prototype.toString`, WeakRef and FinalizationRegistry timing may differ.
- **Open questions:** is a top-frame-only build without Sources worth a second store and review cycle; who owns the AMO account and gecko id; is ESR 140 acceptable as the minimum.

Recommendation: not worth it now. If it comes back, start with packaging and the shim, and leave iframes and source mapping out.
