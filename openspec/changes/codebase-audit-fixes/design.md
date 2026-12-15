## Context

Ten independent fixes from the fourth audit. They touch the hook, the pre-hook, the shared locator and the two surfaces; each is small. `dev-server-class-locate` changes `source-locator.ts` first, so findings 2 and 7 build on its result.

## Decisions

### D1 Previews for values that cannot be returned by value (finding 1, Must fix, first)

Confirm once in real headless Chrome (an e2e probe through `e2e/helpers/devtools-cdp.ts`) that `chrome.devtools.inspectedWindow.eval('({a:1n})', cb)` calls back with `isException` / "Object couldn't be returned by value" and that `({a:NaN})` arrives as `{a:null}`; record the answers in Results. Then in `setValueOnDebugInfo` (`debug-values.ts`), for `bigint`, `symbol` and non-finite numbers set `debugInfo.value = previewValue(value)` and keep `debugInfo.type` (`bigint`, `symbol`, `number`); `evaluateInComponentContext` (`install.ts`) passes primitives through `serializePropertyValue` the same way. The inspector already formats by type; a `number` row whose value is the string `NaN` keeps the existing non-finite edit path ("Non-finite numbers reach the page") and BigInt edits keep their message ("BigInt edits say why they fail"). Nested values inside objects already go through the sanitizer; the probe checks that a nested `10n` also arrives as a preview.

### D2 Ambiguous function text (finding 2)

`findFunction` keeps scanning after the first hit: the same script from `offset + 1`, then the remaining scripts. A second hit returns `null`, so `locateForEditor` falls back to `byName` (components and routes) or `NOT_FOUND`. Cost: one more `indexOf` per script, on texts already cached; no extra fetch, since every script text was going to be read anyway when no hit came early. Trade-off: a unique text found in an early script now also reads the later scripts once per page (cached).

### D3 Watch owners (finding 3)

`watchComponent(id, owner)` and `unwatchComponent(id, owner)` keep a `Map<id, { owners: Set<string>, unsubscribers }>`; subscribe on the first owner, unsubscribe when the set empties. The owner is the surface name the shell already knows (`panel`, `elements`, `sources`). A call without an owner (older callers, tests) uses `'default'`. Watching an already watched id with a new owner adds the owner and does not subscribe again ("Unwatching stops pushes" double-watch scenario stays true).

### D4 Stopped apps leave the pre-hook (finding 4)

On `au-stopped` the entry is spliced out instead of being marked. `getAppRecords()` already filters `stopped` entries, so no consumer depends on a stopped entry's index; the `app-started` / `app-stopped` events keep their `appIndex` field as an event-time value (checked: nothing re-reads `hook.apps[appIndex]` later; the developer re-greps before the change). The splice is shorter than the mark, so the built size does not grow past 3840 bytes (measured after the build and recorded).

### D5 Throttle instead of debounce (finding 5)

Both timers become `this.timer ??= setTimeout(() => { this.timer = null; run(); }, delay)`, the pattern `schedulePluginRefresh` uses. Bursts of one change still run once, `delay` after the first change instead of after the last; a continuous stream runs once per `delay`. Fake-timer tests push a change every 100 ms for 1 s.

### D6 `undefined` arguments (finding 6)

`argumentSource` returns `'undefined'` for `undefined` before `JSON.stringify`.

### D7 Broken map references stay local (finding 7)

In `loadMap`, `readDataUrl(reference)` and `new URL(reference, url)` move inside the `try`; a throw gives the per-script `MAP_NOT_LOADED` error, which `mapFor` caches as a resolved `{ error }`, not a rejected promise.

### D8 Compact decoded maps (finding 8)

`SourceMap.lines` becomes one `Int32Array` per generated line with 4 numbers per segment (`column, source, originalLine, originalColumn`, `-1` source for one-field segments), sorted by column; `originalPositionFor` does the same binary search over `length / 4` entries. Same public API, same results on the existing source-map tests. Memory: 16 bytes per segment instead of an array object (about 70 to 100 bytes).

### D9 Delete the `setExpression` fallback (finding 9)

`manifest.json` declares `minimum_chrome_version` "111" (checked 2026-12-15); `ExtensionSidebarPane.setPage` exists since Chrome 19, so the fallback in `devtools.ts` lines 257-329 never runs. Delete it and anything only it used.

### D10 Delete `getAllInfo` (finding 10)

Delete the hook method, its type entry if any, and the test that only checks it is not called; grep `getAllInfo` afterwards finds nothing.

## Risks / Trade-offs

- D2 refuses some lookups that used to open the right file by luck (the first copy was the right one); the fallback names a choice or says it could not find the code, which is honest.
- D3 changes the watch call signature on the eval boundary; every caller is grepped and the hook keeps accepting the call without an owner.
- D5 changes the moment the reload runs from "after the burst" to "during the burst"; a reload may read a value one push early, which the next throttled reload corrects.
- D8 is the riskiest refactor; the existing VLQ, index-map and header tests plus a new large-map test must pass unchanged.

## Results

- D1 probe (Chrome for Testing 151, real headless DevTools, `e2e/tests/by-value-devtools.spec.ts`): `({a:1n})`, `({b:{c:10n}})` and `({s:Symbol("busy")})` call back with no value and `{ code: 'E_PROTOCOLERROR', details: ["Object couldn't be returned by value"], isError: true }`; `({a:NaN, b:Infinity})` arrives as `{a:null, b:null}`. Before the fix, selecting `counter` with `total = 10n` left the inspector on the previous component on both fixtures; after it the rows read `10n`, `Symbol(busy)`, `NaN`, `-Infinity` and Evaluate gives `2n` and `NaN`. The inspector shows bigint, symbol and number results from preview text unquoted. Nested values already went through the sanitizer and the preview, so only the top-level value needed the change.
- Pushed values are a separate path: `property-changed` pushes travel by postMessage and extension messaging, where a pushed `NaN` is expected to arrive as `null` (extension messaging serializes as JSON; not checked in real DevTools). Not part of finding 1; noted in `docs/team/backlog.md`.
- D3: the owner is the extension page's `location.pathname` (`/panel.html`, `/sidebar.html`, `/sources.html`), passed by `SidebarDebugHost`, so no surface code changed. A leak-check removal drops every owner (`dropComponent`). The new e2e (`shared-watch-devtools.spec.ts`) passes before and after the fix: real DevTools re-selects the Elements pane's node when the Elements panel is shown again, which watches again. It stays as a guard; the unit tests cover the owner logic.
- D4: built pre-hook 3737 bytes (3753 before).
- D5: the tree test pushes every 50 ms, because with fake timers a 100 ms push lets the 100 ms debounce fire exactly between pushes; it reads 9 or 10 times a second. The Reactivity test pushes every 100 ms and reloads 5 times a second (150, 350, 550, 750, 950 ms).
- D8: 2-million-segment map (2000 lines x 1000 segments, Bun, heap plus external after a forced GC): 118.4 MB and 329 ms to decode before, 42.2 MB and 188 ms after. The prod fixture's `index-*.js.map` (107,373 segments): 5.26 MB before, 1.23 MB after.
- Also fixed: two `sidebar-debug-host` tests still expected "Opened" for VS Code and Zed after editor-handoff-audit and failed even alone; they now expect the "Sent" wording.
