## MODIFIED Requirements

### Requirement: Garbage collection from the panel
After the allocation rounds (see "Collection by allocation") the panel SHALL run `queryObjects(function AureliaDevtoolsGc() {})` in the inspected page when the Command Line API has it and call `finishLeakCheck(true, listeners, $0)`; otherwise it SHALL call `finishLeakCheck(false, listeners)`. The report SHALL carry `gc: 'full'` after `queryObjects`, else `gc: 'none'`.

#### Scenario: Without the Command Line API [unit]
- **WHEN** the eval reports that `queryObjects` is missing
- **THEN** `finishLeakCheck(false)` is called

### Requirement: Leak reasons
For each leaked component the report SHALL list every reason that applies, in this order: a window or document listener it added that is still registered, a message subscription it made that was not disposed, an interval it started that still runs, a signal listener it added that is still registered, its host element selected in the Elements panel (`$0`), and bindings still bound. The hook that added an item SHALL be named when it was a wrapped hook.

#### Scenario: Two reasons [unit]
- **WHEN** a leaked component left a `resize` listener from `attached()` and a subscription to "leaky:ping" from `binding()`
- **THEN** both reasons are listed in that order with `attached` and `binding`

#### Scenario: Selected element [unit]
- **WHEN** the removed component's host element is passed as `$0`
- **THEN** its reasons include `{ kind: 'selected' }`

### Requirement: Leak reason words
The panel SHALL word the reasons as `Still listening on <window|document> for "<type>" (added in <hook>())`, `Message subscription to "<channel>" was not disposed (added in <hook>())`, `Interval still running (started in <hook>())`, `Still listening to signal "<name>" (added in <hook>())`, `Selected in the Elements panel ($0). Select another element to free it.`, `<n> bindings are still bound` and `Still referenced from <path>`, leaving out the hook part when no hook is named.

#### Scenario: Constructor listener [unit]
- **WHEN** the listener reason has no hook
- **THEN** it reads `Still listening on window for "resize"`

### Requirement: Check results
While checking the guide SHALL say "Collecting garbage and counting…". With no leak it SHALL say "No leaks found. Everything the second round trip removed was freed." Otherwise it SHALL show "<n> removed components are still in memory" and one row per name "<name> ×<count> · removed <s> s ago · still in memory after garbage collection" with its reasons, "Open in Sources" and "Log to console" (see "Weak console log").

#### Scenario: Leaky fixture [e2e]
- **WHEN** on the v2 fixture with `?leak` the user presses Start, toggles the leaky panel twice, Next, toggles it twice and Check in real DevTools
- **THEN** a row for `leaky-panel` lists `Still listening on window for "resize" (added in attached())`

#### Scenario: No leak [e2e]
- **WHEN** the same steps run without `?leak` toggling `toggled-panel`
- **THEN** the guide says "No leaks found. Everything the second round trip removed was freed."

## ADDED Requirements

### Requirement: Weak console log
"Log to console" on a result row SHALL log a `WeakRef` to each view-model of that name still in memory, never the view-model itself, and SHALL have the title "Logs a weak reference, so the component can still be freed."

#### Scenario: Weak log [unit]
- **WHEN** "Log to console" runs for a leaked component
- **THEN** the page console gets a `WeakRef` whose `deref()` is the view-model

### Requirement: No reason help
A leaked row without any reason SHALL say `No reason the extension can see. In Chrome's Memory panel, take a heap snapshot, type <ClassName> into the Class filter, select a row and read Retainers: the first entry that is not Aurelia's keeps it.` with the row's `className`, the view-model's class name the report carries.

#### Scenario: No reason [unit]
- **WHEN** a leaked `home-page` row with `className: 'HomePage'` has no reason
- **THEN** its one line names `HomePage` as above

### Requirement: Retaining path
A leaked component without a listener, message, interval, signal or selected reason SHALL also get the first retaining path the hook finds, as `{ kind: 'path', path }`. The search SHALL start from the page's own `window` data properties and the app's root service instances, search breadth first without calling getters or entering DOM nodes and functions, and stop at depth 8 or 20 000 objects.

#### Scenario: Kept in a window property [unit]
- **WHEN** a removed component's view-model is in `window.pageCache.pages[0]` after the garbage collection
- **THEN** its reasons are `{ kind: 'path', path: 'window.pageCache.pages[0]' }`

#### Scenario: Kept by a service [unit]
- **WHEN** a root singleton `UserStore` keeps the view-model in `pages`, a Map value
- **THEN** the path is `service UserStore.pages.get("home")`

### Requirement: Collection by allocation
The panel's Check SHALL call the hook's `collectLeakGarbage()` up to 5 times while it returns a number above 0. Each call SHALL allocate short-lived arrays in the page (about 400 MB in 40 MB steps) before it reads any weak reference, then return how many second-trip components would still be reported.

#### Scenario: Pressure stops early [unit]
- **WHEN** `collectLeakGarbage()` returns 2 and then 0
- **THEN** it was called twice before `finishLeakCheck`

#### Scenario: Route round trip [e2e]
- **WHEN** on the v2 and the v1 fixture the user presses Start on Home, opens About, User 1 and Home, presses Next, does the same again, opens User 1 and presses Check in real DevTools
- **THEN** the guide says "No leaks found. Everything the second round trip removed was freed."
