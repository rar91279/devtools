# Design

## Context

`prehook.ts` installs, at `document_start` on every page and frame: the hook global, four capture listeners on `document` (`au-started`, `au-stopped`, `aurelia-composed`, `DOMContentLoaded`), the `eventLookup` setter on `Object.prototype`, and an accessor for `__REDUX_DEVTOOLS_EXTENSION__` returning a `Proxy`. `teardown()` undoes all of it, but runs only on opt-out. The isolated-world detector ignores its own `au-started`/`aurelia-composed` fallbacks once it has seen a pre-hook message, so the pre-hook's listeners must stay for late detection. Built size today: 3940 bytes (limit 4096; user decision 2026-12-06: no growth). A prototype of this design measured 3927 bytes.

## Decisions

**D1 When.** One `load` listener on `window` (`{ once: true }`) starts one 3 s timeout. When it fires and `hook.version` is null and no event aggregator was seen, the pre-hook stands down. No repeating timer, nothing on Aurelia pages.

**D2 Seen.** The `trapEventAggregators` callback sets a local `seen = 1` before recording; an aggregator created before load (v1 bootstrapper, v2 router) keeps everything in place even if the app reports late.

**D3 Stand down.** Split `teardown` into `quiet()` (untrap, restore the Redux descriptor, keep a real extension assigned through the setter) and the rest (remove listeners, delete the global, post `disabled`). Standing down calls only `quiet()`; listeners, the hook object, its buffer and `redux.connections` stay. A connection made before standing down keeps forwarding to the real extension through its own wrapper.

**D4 Bytes.** Drop the pre-hook's `__AURELIA_DEVTOOLS_VERSION__` write (readers fall back to `hook.version`, and `sidebar-debug-host.ts` also reads `__AURELIA_DEVTOOLS_DETECTED_VERSION__`); make `win` a required parameter of `hasDevtoolsOptedOut`/`applyDevtoolsOptOutState` (all callers pass it); one `MAX = 200` for events and connections; `enumerable: !!originalRedux?.enumerable`. `tests/prehook.spec.ts` lowers the size check to 3940. If the build is still above 3940 after D4, stop and report the numbers; the item then moves to round 15 (user decision).

**D5 Late apps.** An app that starts more than 3 s after `load` is still detected and inspected; it loses only startup subscription stacks ("Subscribed at") and Store time travel through the shim, exactly as on a page where the pre-hook did not run. The user guide says so.

## Copy

User guide, new section "What the extension does on other pages" under "Install":

"The extension asks Chrome for access to all sites so it can find Aurelia on any page you open. On every page it adds a small script that waits for Aurelia to start. If no Aurelia app starts within 3 seconds after the page has loaded, the script removes everything it added and only listens for Aurelia's start events. The inspector code runs only while DevTools is open on an Aurelia page. Nothing is sent to any server; settings stay in Chrome's extension storage. To turn the extension off for one app, see Opting out."

Known limitations line: "An app that starts more than 3 seconds after the page has loaded shows no "Subscribed at" for subscriptions made at startup and no time travel in the Store tab."

## Risks

| Risk | Mitigation |
|---|---|
| Slow-booting apps (lazy root fetched after `load`) lose Store time travel | D2 keeps everything once an event aggregator exists; documented (D5); ASK USER on the 3 s |
| A page reads `Object.prototype.eventLookup` between install and stand-down | unchanged from today, now limited to about 3 s after load |
| Byte budget | measured 3927 in a prototype; D4 stop rule |
