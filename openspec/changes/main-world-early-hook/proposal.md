# Proposal: main-world-early-hook

Feature id: `main-world-early-hook` (roadmap feature 1, P1). Dependencies: none. Dependents: `controller-component-tree`, `app-timeline-tab`, `router-tab`, `state-store-tab`. It can be built in parallel with `aurelia-panel-shell`. The only shared files are `manifest.json`, `vite.config.mjs`, the `package.json` build script and `src/shared/types.ts`, and this change merges first (architecture §9).

## Why

The hook is evaluated only when DevTools opens (`devtools.ts` `inspectedWindow.eval`), so it misses `au-started`, startup events and the Redux shim window (capabilities §0.4). Four other defects come from the same gap or from mangling: the router tap is dead because `hooks.Aurelia` is never set and `{ key: 'IEventAggregator' }` is not a DI key. DI introspection reads `_resolvers` and `_resolver`, which are mangled to short names in production builds, so the DI section is empty. Detection uses `[au-started]` attribute selectors, which v2 never sets. The detection globals are written in the ISOLATED world, where `devtools.ts` evals never see them. These are capabilities §12 items 1, 2, 3, 6 and 7. Every later feature builds on a hook that is present before the app boots and reads DI safely, so this change goes first.

## What Changes

- New MAIN-world content script `build/prehook.js` (`run_at: document_start`, `all_frames`, `world: MAIN`), built by its own Vite mode `prehook`. It creates `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` with `{ __au_devtools_prehook__: 1, apps, buffer, emit, redux }`. It captures `au-started`, `au-stopped` and v1 `aurelia-composed` on `document`, keeps a 200-entry ring buffer of `HookEvent`s with a `dropped` counter, owns the MAIN-world detection globals, posts a `detected` message, and removes itself when the page has opted out.
- The pre-hook installs the Redux DevTools shim: a configurable accessor for `__REDUX_DEVTOOLS_EXTENSION__` whose value is callable (an identity enhancer without a real extension, forwarded calls and members with one), records `connect()` connections (name, initial state and `subscribe` listeners only, `send` is forwarded but never kept) and chains to a real extension, except connections opened with `__auDevtoolsOwn: true`, which are recorded but never forwarded. `pre.redux.shim` exposes the shim so the full hook can check that it still owns the key. Only recording, chaining, the own-connection flag and the shim reference are in this change. `state-store-tab` consumes them.
- The pre-hook posts `ready` once and `disabled` on opt-out. The detector's ISOLATED-world `au-started` fallback runs only when no pre-hook message arrived, so a global opt-out no longer colours the icon.
- `manifest.json` gets the MAIN-world content script and `"minimum_chrome_version": "111"`.
- The full hook (`src/hook/index.ts`) attaches to the pre-hook object instead of replacing it. Roots come from one page-side accessor, `getAppRecords()` in new `src/hook/apps.ts` (`{ aurelia, container, host, version }`): `pre.apps` first, the `$aurelia` scan as a fallback, plus v1 records. A new `getApps()` maps it to JSON (`version: 1 | 2`) and replaces the dead `hooks.Aurelia`. The router tap and every later hook module use `getAppRecords()`.
- New `src/hook/di.ts` with mangling-safe helpers (`resolverMap`, `getByName`, `listRegistrations`, `resolverInstance`, `protoOf`). Every `_resolvers`/`_resolver` read in `install.ts` switches to them. `installRouterEventTap` resolves `IEventAggregator` by `friendlyName` from the app root container.
- `detector.ts`, `contentscript.ts` and `devtools.ts` drop every `[au-started]` selector. `detector.ts` turns the pre-hook `detected` message into the existing `aureliaDetected` runtime message, so the toolbar icon turns colour with DevTools closed, also on `hideProp` and minified apps.
- The detection reply (`SidebarDebugHost.getDetectionState`) gains `hasPreHook`, `earlyEvents { count, dropped }` and a reliable `version`.
- Sidebar UX (from `docs/team/ux/main-world-early-hook.md`): the "Looking for Aurelia…" notice appears after a 300ms delay. "Not detected" splits into variant A (pre-hook present, no reload advice) and variant B (pre-hook absent, `[ Reload page ]` button through `sidebar-debug-host.ts`). One persistent polite live region wraps the notices. The DI section shows "No dependencies.", "Not available for this build." or "Not available for Aurelia 1.", and a failed read shows a section error with `[ Retry ]`. A muted early-events note appears when the buffer had events.
- The popup `src/popups/enabled-v2.html` drops "(You may have to reload this page)".
- The e2e fixture gains `?hideProp`, `?delayStart=<ms>` and opt-out query flags, and `App` resolves `IEventAggregator`, so the JIT registration exists in the root container.
- Two existing unit tests that assert `[au-started]` attribute detection (`tests/contentscript.spec.ts`, `tests/detector.spec.ts`) are rewritten to assert the replacement signal. The test count does not go down.

No breaking changes for users. Opt-out keeps working, but on opted-out pages the hook global exists briefly until `DOMContentLoaded` (documented in README "Opting out").

## v1 behaviour

v1 works as before. The pre-hook also listens for `aurelia-composed` and reports `version: 1` without an app object. The v1 tree, inspector and `.au` paths are unchanged. The DI section on v1 pages shows "Not available for Aurelia 1." in place of the generic empty line, because v1 DI is not read by the new helpers.

## Capabilities

### New Capabilities
- `page-prehook`: the MAIN-world `document_start` pre-hook: global hook object, app capture from `au-started`/`au-stopped`/`aurelia-composed`, early event ring buffer, opt-out removal, Redux shim recording and chaining, and how the full hook attaches to it.
- `aurelia-detection`: how a page is detected as Aurelia v1/v2 and reported to the toolbar icon, the popup and the DevTools detection reply, without attribute selectors.
- `di-introspection`: mangling-safe DI access by interface `friendlyName` and resolver `_state`, used by the DI inspector section and the router event tap.
- `detection-status-ui`: the sidebar detection notices (detecting, not detected A/B, disabled), the live-region behaviour, the DI section empty and error states, and the early-events note.

### Modified Capabilities
- None. `openspec/specs/` is empty.

## Impact

- New files: `src/prehook/prehook.ts`, `src/hook/di.ts`, `src/hook/apps.ts`, `tests/prehook.spec.ts`, `tests/hook-di.spec.ts`, `e2e/tests/prehook.spec.ts`.
- Changed: `manifest.json`, `vite.config.mjs` (mode `prehook`), `package.json` build script, `src/hook/index.ts`, `src/hook/install.ts` (call-site swaps only), `src/detector/detector.ts`, `src/contentscript/contentscript.ts`, `src/devtools/devtools.ts`, `src/shared/types.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/sidebar-app.{ts,html}`, `src/popups/enabled-v2.html`, `e2e/fixtures/aurelia-app/src/{main.ts,app.ts}`, `e2e/helpers/extension-utils.ts`, README "Opting out".
- Runtime: one extra content script on every page and frame. Budget: ≤ 4 KB minified, < 0.5 ms, two idle listeners, no patches and no DOM mutation.
- Requires Chrome 111+.
