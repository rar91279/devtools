# Proposal: state-store-tab

Feature id: `state-store-tab` (roadmap feature 8, P3; architecture §4/§4.1 still label its store block "feature 7", from before `services-tab` became roadmap feature 7). Dependencies: `main-world-early-hook` (pre-hook, Redux shim recording and chaining, `di.ts`), `aurelia-panel-shell` (panel, `tab-bar`, `split-pane`, `state-notice`, live region), `controller-component-tree` (`stream.ts` push path, `setStreaming`, the filtered `au-devtools:events` receive path), `app-timeline-tab` (buffer-size setting). Dependents: none. It may slip to the next iteration without blocking anything.

## Why

Apps that use `@aurelia/state` have no way to see their store in the extension: no state tree, no action history, no time travel. Vue users get this from the Pinia tab. `@aurelia/state` already offers the two hooks we need: a public `'after'` middleware sees every action with its resulting state, and the Redux DevTools channel (`connectDevTools`) accepts `JUMP_TO_STATE` and `RESET`. The pre-hook from feature 1 owns that channel, so this feature is mostly wiring plus one tab.

## What Changes

- New page-side module `src/hook/store.ts`, imported by `install.ts`:
  - Finds `@aurelia/state` stores through `IStoreRegistry` (DI by `friendlyName`) on each app's root container and lists their names.
  - Attaches one `'after'` middleware per store (public `registerMiddleware`) that records `{ index, t, action, state }` in a per-store ring. Row 0 is a synthetic `@init` record holding the initial state from the shim's `init()`.
  - Time travel through the shim connection recorded for that store: `storeJumpTo(name, index)` sends `DISPATCH / JUMP_TO_STATE` and `storeReset(name)` sends `DISPATCH / RESET` to the store's own `subscribe` listener.
  - The hook opens its own connection with the public `store.connectDevTools()` (`@aurelia/state` rc.2 usually never connects on its own, see design), so time travel works on plain apps. It does so only when the pre-hook recorded Redux state (`pre.redux`) and `window.__REDUX_DEVTOOLS_EXTENSION__ === pre.redux.shim`, passes `__auDevtoolsOwn: true` so the shim records the connection but never forwards it, and finds that record by its name `au-devtools:<store>`; otherwise time travel is off and row 0 is `@attached`, so nothing the hook does ever reaches a real Redux DevTools extension.
  - Pushes a `store-action` `HookEvent` per dispatch through the existing stream.
- New hook methods `getStoreSnapshot(name?)`, `getStoreState(name, index)`, `storeJumpTo(name, index)`, `storeReset(name)`, typed in `src/shared/types.ts`. `StoreSnapshot` gains `currentIndex` and `timeTravel`.
- New panel tab `src/panel/tabs/store-tab.{ts,html}` per `docs/team/ux/state-store-tab.md`: store picker, action log (listbox), state tree (`property-list`, read-only), Jump to state, Reset, Clear log, empty, loading and error states.
- New pure helpers next to `format.ts`: `toProperties(json)` (JSON to nested `Property[]`) and `actionLabel(action)`.
- `SidebarDebugHost` gains thin wrappers for the four hook methods.
- The e2e fixture gains `@aurelia/state` with a `default` store and two actions, visible in the page DOM.

Out of scope (named, not built): state editing, dispatching custom actions, action diff view, export/import of the log, filtering the log, persisting the log across reloads, the "connection disabled" empty variant, the "Also connected to Redux DevTools" note, the "Store is no longer available" stale state (UX §3.1; a store that disappears simply leaves the picker on the next snapshot), and any store-v1 UI.

## v1 behaviour

Not supported in this version. On Aurelia v1 pages the Store tab shows "Not supported in this version". `getStoreSnapshot` returns `status: 'none'` there. The shim still records store-v1 connections (feature 1), which makes a later store-v1 change mostly UI work.

## Capabilities

### New Capabilities
- `state-store-inspection`: page-side discovery of `@aurelia/state` stores, the per-store action log with resulting states, the snapshot/state/jump/reset hook contract, the `store-action` push event, and coexistence with a real Redux DevTools extension.
- `store-tab`: the Store tab in the Aurelia panel: store picker, action log, state tree, time-travel controls, and its empty, loading, error, keyboard and accessibility behaviour.

### Modified Capabilities
- None. `openspec/specs/` is empty. The Redux shim's recording and chaining, the `__auDevtoolsOwn` own-connection flag and the `pre.redux.shim` reference all belong to `page-prehook` (`main-world-early-hook` design D8, requirement "Own Redux connections and shim reference"); this change only consumes them and adds no `src/prehook/` code.

## Impact

- New files: `src/hook/store.ts`, `src/panel/tabs/store-tab.{ts,html}`, `src/sidebar/store-format.ts` (`toProperties`, `actionLabel`), `tests/hook-store.spec.ts`, `tests/store-format.spec.ts`, `tests/store-tab.spec.ts`, `e2e/tests/store.spec.ts`, `e2e/fixtures/aurelia-app/src/store.ts`.
- Changed: `src/hook/install.ts` (import and expose `store.ts` methods only), `src/shared/types.ts` (store block), `src/sidebar/sidebar-debug-host.ts` (four wrappers and `store-action` routing), `src/panel/panel-app.{ts,html}` (mount the tab), panel CSS (tokens only), fixture `package.json`, `main.ts`, `app.ts`, `app.html`.
- Dependency: `@aurelia/state@2.0.0-rc.2` in the e2e fixture only (matches the `aurelia` version there). The extension itself gets no new dependency.
- Merge order: after `router-tab`. `services-tab` (roadmap feature 7) also appends to `src/shared/types.ts` and touches `src/hook/install.ts` and `src/sidebar/sidebar-debug-host.ts`; whichever of the two merges second rebases onto the other's blocks (architecture §9 hot spots).
- Runtime: nothing runs while DevTools is closed. After the hook is installed, each dispatch costs one JSON clone of the state.
