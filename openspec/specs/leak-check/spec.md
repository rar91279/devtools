# leak-check Specification

## Purpose

The leak check of the Memory tab guides two round trips through the app, tracks with weak references the Aurelia 2 custom elements the second one removes, makes Chrome collect garbage (short-lived allocations in the page, then `queryObjects` from the DevTools Command Line API), and reports the removed components still in memory with reasons, the counts that grew and the components Aurelia keeps for reuse.

## Requirements

### Requirement: Leak check contract
The hook SHALL expose `startLeakCheck()`, `nextLeakCheck()`, `finishLeakCheck(gc)`, `cancelLeakCheck()` and `getLeakCheckStatus()` on Aurelia 1 and Aurelia 2 pages, returning `{ step }` or a `LeakReport` and `{ error }` instead of throwing.

A check that an agent began SHALL report `agent: true`. The panel's Start SHALL then answer an `error` that says so, and its Cancel SHALL leave that check alone.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startLeakCheck()` runs on a page with only an Aurelia 1 app
- **THEN** it returns `{ step: 'first-trip' }`

#### Scenario: Agent's check [unit]
- **WHEN** an agent has begun a check and the panel calls `startLeakCheck()` or `cancelLeakCheck()`
- **THEN** the first returns an `error` and the agent's check goes on

### Requirement: Weak tracking while armed
While a check is armed the hook SHALL record each custom element `deactivate` and `dispose` with `WeakRef`s to the controller and its host, the name, the time and whether it was disposed, and SHALL keep no strong reference to either.

#### Scenario: No strong reference [unit]
- **WHEN** a tracked controller is dropped and the fake `WeakRef` reports it collected
- **THEN** no record of the hook still refers to it

### Requirement: Owner attribution while armed
While a check is armed, window and document `addEventListener`, `setInterval`, event aggregator `subscribe` and `ISignaler.addSignalListener` calls made inside a wrapped hook SHALL be recorded with the owning component and hook, and their removal, clearing or disposal SHALL be noted. Calls on other targets SHALL only cost one identity check. All wrappers SHALL be restored at the end of the check when still ours.

#### Scenario: Listener in attached [unit]
- **WHEN** a component adds a `resize` listener on window inside its wrapped `attached()` and never removes it
- **THEN** the record names that component and `attached`

### Requirement: Classification after garbage collection
`finishLeakCheck(gc)` SHALL consider only controllers deactivated during the second round trip and not active again. A freed one SHALL not be reported. One still in memory SHALL be reported as leaked when it is disposed or no controller of the app or of an open dialog reaches it any more (children and the views of template controllers, active or not), else as kept for reuse.

#### Scenario: Disposed and alive [unit]
- **WHEN** a disposed controller's `WeakRef` still dereferences at Check
- **THEN** it is listed under `leaked`

#### Scenario: Cached if view [unit]
- **WHEN** a controller was deactivated but not disposed and its `if` still holds its view
- **THEN** it is listed under `kept`

#### Scenario: Dropped view still in memory [unit]
- **WHEN** a controller was deactivated, not disposed, no controller of the app reaches it and its `WeakRef` still dereferences
- **THEN** it is listed under `leaked`

#### Scenario: Cached if in an open dialog [unit]
- **WHEN** a component left through an `if` of an open dialog that keeps its view, on Aurelia 2
- **THEN** it is listed under `kept`

#### Scenario: Closed dialog [unit]
- **WHEN** the dialog is closed and something still holds its component
- **THEN** it is listed under `leaked`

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

### Requirement: Check guide
"Check for leaks" at the left end of the Memory toolbar SHALL replace the table with a three-step guide and disable Take snapshot, Clear and Check for leaks while the guide is shown. Step 1 SHALL offer "Start" and "Cancel", step 2 "Next" and "Cancel", step 3 "Check" and "Cancel". Focus SHALL move to each step heading and "Step <n> of 3" SHALL be announced.

#### Scenario: Steps [unit]
- **WHEN** the user presses "Check for leaks", "Start" and "Next"
- **THEN** step 3's text is shown, focus is on its heading and "Step 3 of 3" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Memory tab renders for a shell reporting Aurelia 1
- **THEN** the "Check for leaks" button is shown

### Requirement: Check waits for the Profiler
"Check" SHALL not run while the Profiler records: step 3 SHALL stay with an alert "Stop recording in the Profiler first: it keeps removed components in memory", and "Check" SHALL work after the recording stopped.

#### Scenario: Recording began during the check [unit]
- **WHEN** the user presses "Check" while the Profiler records, stops it and presses "Check" again
- **THEN** the first press shows the alert at step 3 and the second one gives the results

### Requirement: Check guide words
Step 1 SHALL read "Go to the page you want to start from, for example Home."; step 2 "Now open the view you want to check and come back to where you started. This first round trip fills Aurelia's caches, so it does not count."; step 3 "Do the same round trip once more." An agent SHALL get the same texts with its next call.

#### Scenario: Step 2 [unit]
- **WHEN** the user presses "Check for leaks" and "Start"
- **THEN** step 2 reads the text above

### Requirement: Check results
While checking the guide SHALL say "Collecting garbage and counting…". With no leak it SHALL say "No leaks found. Everything the second round trip removed was freed." Otherwise it SHALL show "<n> removed components are still in memory" and one row per name, "<name>" for one instance and "<name> (<count> instances)" for more, with its reasons, then "Open in Sources", "Open in editor" and "More actions for <name>" with "Log to console" (see "Weak console log") at the row's end.

#### Scenario: Leaky fixture [e2e]
- **WHEN** on the v2 fixture with `?leak` the user presses Start, toggles the leaky panel twice, Next, toggles it twice and Check in real DevTools
- **THEN** a row for `leaky-panel` lists `Still listening on window for "resize" (added in attached())`

#### Scenario: No leak [e2e]
- **WHEN** the same steps run without `?leak` toggling `toggled-panel`
- **THEN** the guide says "No leaks found. Everything the second round trip removed was freed."

#### Scenario: Action order [unit]
- **WHEN** a leak row is shown
- **THEN** its "Open in Sources" button comes before "More actions" in DOM order, and the menu holds "Log to console"

### Requirement: Growth lines
Under the rows the results SHALL list each count that grew between Next and Check as "<measure>: <before> → <after> on the second round trip.", except a measure a shown leak reason already explains: Components while any leak row is listed, Window and document listeners for a "Still listening on" reason, Message subscribers for a subscription reason, Signal subscribers for a signal reason and Bindings for a "bindings are still bound" reason.

#### Scenario: One more subscriber [unit]
- **WHEN** Message subscribers went from 9 at Next to 10 at Check and no leak row is listed
- **THEN** the results show "Message subscribers: 9 → 10 on the second round trip."

#### Scenario: Explained by a reason [unit]
- **WHEN** one leak row with a "Message subscription ... was not disposed" reason is listed, and Components and Message subscribers each grew by one
- **THEN** neither the Components nor the Message subscribers growth line is shown

### Requirement: Kept, footer and next steps
The results SHALL then show a collapsed disclosure "Kept for reuse by Aurelia (<n>)" with "These are expected: cached views and reused route components.", and always "Objects you logged to the Console or selected in Elements stay in memory until you clear the Console or select another element." "Start again" SHALL return to step 1 and "Close" SHALL bring the table back.

#### Scenario: Kept collapsed [unit]
- **WHEN** a report has two kept components
- **THEN** "Kept for reuse by Aurelia (2)" has `aria-expanded="false"`

### Requirement: Check without garbage collection
When the report has `gc: 'none'`, step 3 SHALL read "The extension cannot run garbage collection here. Press Collect garbage (trash can icon) in Chrome's Memory panel, then press Check." and result rows SHALL read "still in memory <s> s after removal".

#### Scenario: Bridged panel [unit]
- **WHEN** a report with `gc: 'none'` is shown
- **THEN** the row reads "still in memory 12 s after removal"

### Requirement: Check ends cleanly
Cancel, a finished check and the DevTools-closed message SHALL restore every leak-check wrapper (only where still ours) and drop all records.

#### Scenario: Cancel [unit]
- **WHEN** the user presses Cancel at step 3
- **THEN** `EventTarget.prototype.addEventListener` and `window.setInterval` are the originals and the counts table is shown again

### Requirement: Aurelia 1 weak tracking
While a check is armed on Aurelia 1 the hook SHALL record each custom element controller's `unbind` with `WeakRef`s to the controller and its host, the name and the time, SHALL keep no strong reference, and SHALL restore `Controller.prototype.unbind` when the check ends.

#### Scenario: Leaky panel [unit]
- **WHEN** an unbound v1 component with a window `resize` listener added in `attached` is still alive after garbage collection
- **THEN** the report lists it with "Still listening on window for "resize" (added in attached())"

#### Scenario: Leaky panel in DevTools [e2e]
- **WHEN** the user runs the check on the v1 fixture with `?leak` and toggles the leaky panel off and on in steps 2 and 3
- **THEN** the results list `leaky-panel` with the `resize` listener and the `leaky:ping` subscription reasons

### Requirement: Aurelia 1 kept for reuse
On Aurelia 1 a removed component still in memory SHALL count as kept for reuse when its view is held by an `if`/`else` of the app that caches its view, also when a hidden or cached view holds that `if`, or by the router's current view ports.

#### Scenario: Cached if [unit]
- **WHEN** a removed v1 component's view is the cached view of a bound `if`
- **THEN** it is counted under "Kept for reuse by Aurelia" and not listed as a leak

#### Scenario: Cached if in a layout page or a dialog [unit]
- **WHEN** that `if` stands in the page of a router layout or in an open dialog
- **THEN** the component is counted as kept for reuse too

#### Scenario: If inside a hidden view [unit]
- **WHEN** an `if` hid its component before the `if` or cached row around it was hidden
- **THEN** the component is counted as kept for reuse too

### Requirement: Aurelia 1 view caches are no leaks
On Aurelia 1 a removed component SHALL count as kept for reuse when it stands in a view that waits in the cache of its view factory (`view-cache` on a template or on a `repeat`), or in the default content of a slot in a hidden cached `if`, also when that content is never shown. When a listener, message, interval or signal of the component in a view cache is still there, it SHALL be reported as leaked with that reason.

#### Scenario: Layout with view-cache [unit]
- **WHEN** a layout with `view-cache="*"` and its page left the page and wait in the cache
- **THEN** both are counted under "Kept for reuse by Aurelia" and none is listed as a leak

#### Scenario: Rows of a repeat with view-cache [unit]
- **WHEN** the rows of a `repeat` with `view-cache="*"` were removed
- **THEN** the components in them are counted as kept

#### Scenario: Slot that hands its content on [unit]
- **WHEN** the default content of a plain slot directly in another component stands in a hidden cached `if`
- **THEN** its components are counted as kept

#### Scenario: Listener left behind [unit]
- **WHEN** a component in a cached layout did not remove its window listener
- **THEN** it is reported with the listener as the reason

#### Scenario: Planted leak [unit]
- **WHEN** a removed component is held by a global array and its view is in no cache
- **THEN** it is reported as before

#### Scenario: Cached layout in Chrome [e2e]
- **WHEN** the leak check runs over two pages of the Aurelia 1 fixture that share a layout with `view-cache`
- **THEN** no component is listed as leaked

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
The panel's Check SHALL call the hook's `collectLeakGarbage()` up to 5 times while it returns a number above 0. Each call SHALL allocate short-lived arrays in the page (about 400 MB in 40 MB steps) before it reads any weak reference, then return how many second-trip components would still be reported. When the last round leaves some, the panel SHALL run one full collection in an eval of its own and one more round before the report.

#### Scenario: Pressure stops early [unit]
- **WHEN** `collectLeakGarbage()` returns 2 and then 0
- **THEN** it was called twice before `finishLeakCheck`

#### Scenario: Route round trip [e2e]
- **WHEN** on the v2 and the v1 fixture the user presses Start on Home, opens About, User 1 and Home, presses Next, does the same again, opens User 1 and presses Check in real DevTools
- **THEN** the guide says "No leaks found. Everything the second round trip removed was freed."

#### Scenario: One more collection [unit]
- **WHEN** `collectLeakGarbage()` returns 1 five times
- **THEN** a full collection and a sixth call follow, then `finishLeakCheck`

#### Scenario: Planted leak [e2e]
- **WHEN** a component is kept by a listener, also right after a Profiler recording
- **THEN** it is reported with its listener

### Requirement: Inspected values are bounded
The hook SHALL keep inspected values for the last 16 components read, with one id per owner and name, and when Check collects it SHALL delete the entries of the components the check saw removed and stop its live watch of them, using the check's own ids so that no removed component is read again before the garbage collection. The hook SHALL keep no other reference to the last component read. A deleted id SHALL expand and copy to nothing, without an error.

#### Scenario: Re-reads do not grow [unit]
- **WHEN** one component is read 1000 times
- **THEN** the number of inspected value entries is the same as after the first read

#### Scenario: Last 16 components [unit]
- **WHEN** 20 different components are read
- **THEN** only the entries of the last 16 are kept, and an expanded value of the last one still expands

#### Scenario: Inspected component removed [e2e]
- **WHEN** a component on a route of the v2 fixture is selected (so the inspector watches it live), a value of it is expanded, the route is left and Check runs
- **THEN** the component is not reported as still in memory

### Requirement: Instance ids are released
Where `FinalizationRegistry` exists, the hook SHALL delete a component's instance id from its registry after the controller is garbage collected.

#### Scenario: Collected controller [unit]
- **WHEN** the finalization callback runs for a controller's id
- **THEN** the instance registry no longer has that id

### Requirement: Track updates ring is weak
Where `WeakRef` exists, the Track updates ring SHALL hold bindings weakly, and recent updates SHALL skip bindings that were collected.

#### Scenario: Collected binding [unit]
- **WHEN** a ring entry's binding is collected
- **THEN** the component's recent updates leave it out and keep the live entries

### Requirement: Rare false report is documented
The Memory page's Check for leaks section and the Known limitations on the Troubleshooting page SHALL say that on both Aurelia versions Chrome sometimes keeps a removed component past the check's garbage collection although nothing holds it, so it shows with "No reason the extension can see", and that running the check again confirms it. Beyond "Collection by allocation" the panel SHALL NOT wait or repeat for it: measured waits of up to 15 s did not free such a component.

#### Scenario: Guide names the false report on both versions [manual]
- **WHEN** a reader opens the Check for leaks section of the Memory page
- **THEN** it says "On Aurelia 1 and Aurelia 2, Chrome sometimes keeps a removed component past the check's garbage collection although nothing holds it, so it shows with "No reason the extension can see". Press Start again and repeat the round trips to confirm."

#### Scenario: No extra wait [unit]
- **WHEN** `collectLeakGarbage()` returns 1 five times
- **THEN** the panel runs the one more collection and calls `finishLeakCheck`, without a wait

#### Scenario: Start again confirms [e2e]
- **WHEN** on either fixture a check whose second trip removes only freed components reports removed components with no reason other than "No reason the extension can see", with the page's CPU throttled 4x, twenty times
- **THEN** the e2e presses Start again once, repeats the round trips, and the second result says no leaks were found

### Requirement: Aurelia 1 router hook reasons
While a check is armed on Aurelia 1, a listener, subscription, interval or signal listener added in a routed view-model's `canActivate`, `activate`, `canDeactivate` or `deactivate` SHALL be attributed to that component with the hook name, also when the hook ran before the component's controller existed. The check SHALL hold no strong reference to a view-model for this.

#### Scenario: Subscription in activate [unit]
- **WHEN** a v1 routed view-model subscribes to "leaky:ping" in `activate` before its controller binds, and the component is later removed and still alive after garbage collection
- **THEN** its reasons include the subscription "added in activate()"

#### Scenario: Never bound [unit]
- **WHEN** a routed view-model adds a listener in `canActivate` and its navigation is cancelled before `bind`
- **THEN** no reason is reported and the pending entry is held only by a `WeakMap`

#### Scenario: Fixture [e2e]
- **WHEN** the user runs the check on the Aurelia 1 fixture with `?leak` and makes a round trip through the `leaky-page` route
- **THEN** the results list `leaky-page` with the subscription reason "added in activate()"

### Requirement: Removed components are not read during the check
While a leak check is in its second trip, the hook SHALL answer every controller lookup by id for a component the check counts as removed with "no component" without reading that component's weak reference, on Aurelia 1 and Aurelia 2. Live components SHALL resolve as before, and after the check finishes or is cancelled a removed component that is still alive SHALL resolve again.

#### Scenario: Removed id in the second trip [unit]
- **GIVEN** a leak check whose first trip removed `user-detail`
- **WHEN** the second trip runs and `getControllerByInstanceId` is called with that component's id
- **THEN** it returns `null` and the id's weak reference is not dereferenced

#### Scenario: Live id in the second trip [unit]
- **WHEN** the same lookup is made for a component on the page
- **THEN** its controller is returned

#### Scenario: After the check [unit]
- **WHEN** the check finishes or is cancelled and the removed component is still alive
- **THEN** the lookup returns its controller again

#### Scenario: inspectAurelia during the check [unit]
- **WHEN** `inspectAurelia` is called with a view-model during the second trip
- **THEN** no removed component's weak reference is dereferenced

#### Scenario: Inspected component during Start again [e2e]
- **GIVEN** the user selected a route component in the panel and expanded one of its values
- **WHEN** the user starts a leak check, navigates away and back, and presses Start again on either fixture
- **THEN** the report lists no leaked component

### Requirement: Weak reference reads are listed
Every `.deref()` call in the page hook's source SHALL appear in a test allowlist by file and enclosing function, each with its reason; a new call SHALL fail the test until it is routed through the guarded controller lookup or added with its reason.

#### Scenario: Planted read [unit]
- **WHEN** a hook source gains a `.deref()` call in a function that is not on the list
- **THEN** the test fails and names the file and the function

### Requirement: Leak line without removal time
After a full garbage collection each leak line SHALL read "<component>" (one instance) or "<component> (<n> instances)", without the time since removal, followed by its reasons. Without a full garbage collection the line keeps "· still in memory <n> s after removal", the only evidence it has.

#### Scenario: Leaky panel [unit]
- **WHEN** one `leaky-panel` leaked
- **THEN** its line starts with "leaky-panel", contains no "ago" and no "×"

### Requirement: Last leak result kept for agents
The hook SHALL keep the leaked rows of the last finished Check for leaks as plain data (name, count, first reason), with no reference to a view-model, and SHALL clear them when a new check starts or the page navigates.

#### Scenario: Kept and cleared [unit]
- **WHEN** a check finishes with `user-card` leaked twice, and later a new check starts
- **THEN** the kept rows list `user-card` with count 2 after the first check and are empty after the start

### Requirement: Views of an if without cache
A removed component that only an Aurelia 2 `if` with `cache: false` still holds SHALL be reported as leaked when a listener, message, interval or signal it added is still there, and SHALL count as kept otherwise, because that `if` holds its last view until it makes the next one.

#### Scenario: Listener left behind [unit]
- **WHEN** a component leaves through an `if` with `cache: false` and does not remove its window listener
- **THEN** the check reports it with the listener as the reason

### Requirement: No all-clear while a count grew
With no leaked component but a growth line, the guide and the agent answer SHALL say "No leaked component found, but these counts grew." instead of "No leaks found".

#### Scenario: Views grew [unit]
- **WHEN** nothing leaked and Views went from 1 to 2
- **THEN** the result does not say "No leaks found"
