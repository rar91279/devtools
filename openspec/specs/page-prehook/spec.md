# page-prehook Specification

## Purpose

Provides a small page-world hook that the browser installs before any page script runs. It records Aurelia apps and early events, so DevTools features work without a reload and before DevTools is opened.

## Requirements

### Requirement: Pre-hook is declared as a MAIN-world document_start content script
The extension manifest SHALL declare a content script that runs in the page's MAIN world at `document_start` in all frames on all URLs. The manifest SHALL declare a minimum Chrome version of 111.

#### Scenario: Manifest declares the pre-hook
- **WHEN** the built `dist/manifest.json` is read
- **THEN** one `content_scripts` entry has `"world": "MAIN"`, `"run_at": "document_start"`, `"all_frames": true` and `"matches": ["<all_urls>"]`, and lists the pre-hook script
- **AND** `minimum_chrome_version` is `"111"`

### Requirement: Hook global exists before DevTools is opened
On every page that has not opted out, `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` SHALL exist and be marked as the pre-hook before any page script runs, without DevTools being open.

#### Scenario: Global present on the fixture without DevTools
- **WHEN** the production-built fixture page is loaded in a browser with the extension and no DevTools window is opened
- **THEN** `page.evaluate(() => !!window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__)` returns true
- **AND** the global carries the pre-hook marker `__au_devtools_prehook__`
- **AND** `__au_devtools_installed__` is not set

#### Scenario: Existing global is not replaced
- **WHEN** `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` already exists when the pre-hook runs
- **THEN** the pre-hook leaves the existing object in place and installs no second set of listeners

### Requirement: Pre-hook records every started Aurelia 2 app from the au-started event
The pre-hook SHALL record each app announced by an `au-started` event that bubbles to `document`, with the app object from the event detail, its host element and a start time. Recording SHALL NOT depend on `$au` or `$aurelia` properties being present. On `au-stopped` the pre-hook SHALL remove the app's entry, so a stopped app and its host are not kept alive, with DevTools open or closed.

#### Scenario: One app on the fixture
- **WHEN** the fixture page has loaded and the app has started
- **THEN** `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.apps.length === 1`
- **AND** that entry's host is the fixture's `<app>` element

#### Scenario: App recorded when Aurelia hides its element properties
- **WHEN** the fixture is loaded with the `?hideProp` query flag, which sets `refs.hideProp = true` before the app starts
- **THEN** `hook.apps.length === 1`

#### Scenario: Stopped app is removed
- **WHEN** an app fires `au-started` and then `au-stopped`
- **THEN** `apps` is empty and an `app-stopped` event is buffered

#### Scenario: Start and stop many times [unit]
- **WHEN** a widget app starts and stops 50 times
- **THEN** `apps` is empty and the built pre-hook is at most 3840 bytes

### Requirement: Pre-hook detects Aurelia 1 from aurelia-composed
The pre-hook SHALL treat an `aurelia-composed` event as detection of Aurelia 1 and SHALL record version 1 without an app object.

#### Scenario: v1 composed event
- **WHEN** an `aurelia-composed` event is dispatched on the page
- **THEN** the pre-hook reports version 1 and `apps` gains no v2 app entry

### Requirement: Pre-hook records the page load
The pre-hook SHALL read `location.href` at `document_start` as the requested URL. On the first `au-started` or `aurelia-composed` event it SHALL store `pageLoad: { requestedUrl, finalUrl, t }` on the hook global, where `finalUrl` is `location.href` at that moment, because routers finish the first navigation, redirects included, before the app reports that it started. Later app starts SHALL NOT change it. The pre-hook SHALL NOT subscribe to any router.

#### Scenario: Typed URL with a redirect
- **GIVEN** the user types `/old-users`, a redirect route to `users/1`
- **WHEN** the app starts
- **THEN** `pageLoad.requestedUrl` ends in `/old-users` and `pageLoad.finalUrl` ends in `/users/1`

#### Scenario: Aurelia 1
- **WHEN** `aurelia-composed` is dispatched
- **THEN** `pageLoad` is set the same way

### Requirement: Early events are kept in a capped ring buffer
The pre-hook SHALL buffer app lifecycle events as `HookEvent` entries in a ring buffer that holds at most 200 entries. When the buffer is full it SHALL drop the oldest entry and SHALL count the drops.

#### Scenario: Buffer below the cap
- **WHEN** 12 events have been emitted
- **THEN** the buffer holds 12 events in emission order with increasing `seq`, and the dropped count is 0

#### Scenario: Buffer overflow drops oldest
- **WHEN** 237 events have been emitted
- **THEN** the buffer holds 200 events, the oldest held event is the 38th emitted, and the dropped count is 37

### Requirement: Pre-hook honours opt-out flags
On a page that opts out through a global flag (`__AURELIA_DEVTOOLS_DISABLED__`, `__AURELIA_DEVTOOLS_DISABLE__`, `AURELIA_DEVTOOLS_DISABLE`), the `aurelia-devtools` meta tag or the `data-aurelia-devtools` attribute on `<html>`, the pre-hook SHALL remove its listeners and delete the hook global no later than `DOMContentLoaded` or the first `au-started`, whichever comes first. It SHALL set the detection state to `disabled`.

#### Scenario: Global flag opt-out
- **WHEN** the fixture is loaded with the opt-out query flag that sets `window.__AURELIA_DEVTOOLS_DISABLED__ = true` in an inline script
- **THEN** after load `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__` is undefined and `__AURELIA_DEVTOOLS_DETECTION_STATE__ === 'disabled'`

#### Scenario: Meta tag opt-out
- **WHEN** the fixture is loaded with the variant that adds `<meta name="aurelia-devtools" content="disable">`
- **THEN** after load the hook global is undefined

#### Scenario: HTML attribute opt-out
- **WHEN** the fixture is loaded with the variant that sets `data-aurelia-devtools="off"` on `<html>`
- **THEN** after load the hook global is undefined

### Requirement: Pre-hook is inert on non-Aurelia pages
On a page without Aurelia, the pre-hook SHALL NOT mutate the DOM, write to the console or start a repeating timer, and from 3 seconds after the page's `load` event it SHALL leave no patch on `Object.prototype` and no accessor of its own on `window.__REDUX_DEVTOOLS_EXTENSION__`. Its minified size SHALL be at most 3840 bytes, which keeps 100 bytes of headroom under the 3940-byte rule.

#### Scenario: Non-Aurelia page
- **WHEN** a page without Aurelia is loaded with the extension
- **THEN** no console errors or messages come from the extension, and `hook.apps.length === 0`

#### Scenario: Size budget
- **WHEN** the extension is built
- **THEN** `dist/build/prehook.js` is at most 3840 bytes

### Requirement: Stand-down runs once
The pre-hook SHALL remove its `eventLookup` setter and restore the Redux global at most once per page. A `teardown()` after a stand-down SHALL NOT restore the Redux global again.

#### Scenario: Teardown after stand-down keeps the page's Redux global [unit]
- **GIVEN** fake timers and a page without Aurelia, and the pre-hook stood down 3000 ms after `load`
- **WHEN** the page assigns its own object to `window.__REDUX_DEVTOOLS_EXTENSION__` and then an opt-out makes the pre-hook tear down
- **THEN** `window.__REDUX_DEVTOOLS_EXTENSION__` is still the page's object

### Requirement: Pre-hook stands down on pages without Aurelia
3 seconds after the page's `load` event, when no Aurelia app was detected and no event aggregator was created, the pre-hook SHALL remove its `Object.prototype.eventLookup` setter and restore `window.__REDUX_DEVTOOLS_EXTENSION__` to its original descriptor, or to the value a real extension assigned meanwhile. It SHALL keep its event listeners and the hook global. Otherwise it SHALL change nothing.

#### Scenario: Plain page [unit]
- **GIVEN** fake timers and a page without Aurelia
- **WHEN** `load` fires and 3000 ms pass
- **THEN** `Object.getOwnPropertyDescriptor(Object.prototype, 'eventLookup')` is undefined and `'__REDUX_DEVTOOLS_EXTENSION__' in window` is false

#### Scenario: Real Redux extension kept [unit]
- **GIVEN** a real extension object was assigned to `__REDUX_DEVTOOLS_EXTENSION__` after the pre-hook installed
- **WHEN** the pre-hook stands down
- **THEN** `window.__REDUX_DEVTOOLS_EXTENSION__` is that object and a connection made before standing down still forwards `send` to it

#### Scenario: Aurelia page keeps everything [unit]
- **WHEN** `au-started` fires before `load` and 3000 ms pass after `load`
- **THEN** the `eventLookup` setter and the shim are still installed

#### Scenario: Event aggregator seen [unit]
- **WHEN** an object with `subscribeOnce` on its prototype assigns `this.eventLookup = {}` before `load` and no app has started 3000 ms after `load`
- **THEN** the setter and the shim are still installed

#### Scenario: Late app still detected [unit]
- **WHEN** the pre-hook has stood down and `au-started` fires
- **THEN** the pre-hook posts `detected` with version 2 and `hook.apps.length === 1`

#### Scenario: Plain page in Chrome [e2e]
- **WHEN** `non-aurelia.html` of the fixture is loaded with the extension and 4 s pass after load
- **THEN** `Object.prototype` has no `eventLookup` descriptor and `window.__REDUX_DEVTOOLS_EXTENSION__` is undefined

### Requirement: Pre-hook records Redux DevTools connections and chains to a real extension
The pre-hook SHALL provide `window.__REDUX_DEVTOOLS_EXTENSION__` through a `configurable: true` accessor. `connect(options)` SHALL record one connection with only `name`, the last `init` state (`initialState`) and the `subscribe` listeners (`ReduxConnectionRecord`). When a real extension exists, installed before or after the pre-hook, every connection call SHALL also be forwarded to it (own connections excepted, see below). `send` SHALL be forwarded but SHALL NOT be retained.

#### Scenario: No real extension
- **WHEN** page code calls `__REDUX_DEVTOOLS_EXTENSION__.connect({ name: 'default' })` and then `init(state)` and `subscribe(fn)`
- **THEN** the hook's recorded connections contain one entry named `default` with the initial state and the subscribed listener

#### Scenario: send is not retained
- **WHEN** no real extension exists and page code calls `send(action, state)` 1000 times on a connection
- **THEN** the record's own keys are a subset of `name`, `initialState`, `listeners` and `real`, and no record field holds any sent action or state

#### Scenario: Real extension installed later
- **WHEN** another script assigns a real `__REDUX_DEVTOOLS_EXTENSION__` after the pre-hook ran, and page code then calls `connect`
- **THEN** the real extension's `connect` is called with the same options, and the connection is also recorded

#### Scenario: Later defineProperty and teardown
- **WHEN** another script calls `Object.defineProperty(window, '__REDUX_DEVTOOLS_EXTENSION__', { value: x, configurable: true })` after the pre-hook ran, or the pre-hook tears down after opt-out
- **THEN** the call does not throw, and after teardown the property has its original descriptor (or is absent if it was absent)
- **AND** if a real extension was assigned through the shim after the pre-hook ran, then after teardown `window.__REDUX_DEVTOOLS_EXTENSION__` is that real extension

### Requirement: Own Redux connections and shim reference
A connection opened with `connect(options)` where `options.__auDevtoolsOwn === true` SHALL be recorded like any other connection, but SHALL NOT call the real extension's `connect`, and none of its calls SHALL reach the real extension. The pre-hook object SHALL expose the shim as `redux.shim`, so the full hook can check that `window.__REDUX_DEVTOOLS_EXTENSION__` is still the shim.

#### Scenario: Shim reference on the pre-hook
- **WHEN** the pre-hook has installed the shim and no other script redefined the property
- **THEN** `window.__REDUX_DEVTOOLS_EXTENSION__ === window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.redux.shim`

#### Scenario: Own connection is recorded but not forwarded
- **WHEN** a real extension is present and page code calls `connect({ name: 'au-devtools:default', __auDevtoolsOwn: true })`, then `init(state)`, `subscribe(fn)` and `send(action, state)`
- **THEN** the real extension's `connect` is never called and it receives none of those calls
- **AND** the recorded connections contain an entry named `au-devtools:default` with the initial state and the listener

### Requirement: Redux shim is callable as a store enhancer
The shim value SHALL be callable, so pages that feature-detect it and call it as a store enhancer factory keep working. Without a real extension, calling it SHALL return a pass-through enhancer (`next => next`). With a real extension, calls and every member other than `connect` (for example `open`, `disconnect`, `notifyErrors`) SHALL forward to it.

#### Scenario: Callable without a real extension returns an identity enhancer
- **WHEN** no real extension exists and page code calls `window.__REDUX_DEVTOOLS_EXTENSION__ && window.__REDUX_DEVTOOLS_EXTENSION__()`
- **THEN** the call does not throw and returns a function `enhancer` with `enhancer(next) === next`

#### Scenario: Enhancer call forwards to a real extension
- **WHEN** a real extension function is present and page code calls `window.__REDUX_DEVTOOLS_EXTENSION__({ name: 'x' })`
- **THEN** the real extension is called once with `{ name: 'x' }` and its return value is returned unchanged
- **AND** `window.__REDUX_DEVTOOLS_EXTENSION__.open` is the real extension's `open`, bound to it

### Requirement: Pre-hook announces itself to the isolated-world detector
The pre-hook SHALL post `{ source: 'aurelia-devtools-prehook', type: 'ready' }` once after it installs, and `{ source: 'aurelia-devtools-prehook', type: 'disabled' }` when it stops or tears down because the page opted out. These are its only messages besides `detected`.

#### Scenario: Opted-out page posts disabled
- **WHEN** the page opts out through any supported flag
- **THEN** the pre-hook posts a `disabled` message and never posts `detected`

### Requirement: Full hook attaches to the pre-hook object
When DevTools injects the full hook, it SHALL add its methods to the existing pre-hook object instead of replacing it. It SHALL keep `apps`, the buffer and recorded connections, and it SHALL expose `getApps()`. When no pre-hook exists (sandboxed frame, tab opened before the extension loaded), the full hook SHALL install as before and find apps through the `$aurelia` scan.

#### Scenario: Attach keeps app records
- **WHEN** the full hook is injected into the fixture page after load
- **THEN** the global object is the same object as before injection, `__au_devtools_installed__` holds the build stamp (truthy), and `getApps()` returns one entry with `version: 2`

#### Scenario: No pre-hook fallback
- **WHEN** the full hook is injected into a page where the hook global does not exist
- **THEN** the hook installs and `getApps()` returns the apps found via the `$aurelia` scan

### Requirement: One page-side accessor provides app roots
App roots SHALL come from `getAppRecords(): { aurelia, container, host, version }[]` in `src/hook/apps.ts`: the non-stopped `pre.apps` entries as version 2 records, else the `$aurelia` DOM scan, plus version 1 records from the v1 host scan or from `pre.version === 1`. `getApps()` SHALL map these records to JSON-safe `AppSummary`. `installRouterEventTap` and later hook modules SHALL use `getAppRecords()` and SHALL NOT repeat the fallback.

#### Scenario: Records carry the root container
- **WHEN** the pre-hook recorded one started app
- **THEN** `getAppRecords()` returns one record with `version: 2` whose `container` is that app's `aurelia.container`

#### Scenario: v1 page with the pre-hook
- **WHEN** the pre-hook has `version: 1` and empty `apps`, and no v1 host is found
- **THEN** `getAppRecords()` returns one record `{ aurelia: null, container: null, host: null, version: 1 }` and `getApps()` returns one entry with `version: 1` and `host: ''`
