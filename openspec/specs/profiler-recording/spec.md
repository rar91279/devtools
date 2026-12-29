# profiler-recording Specification

## Purpose

The page hook records, on request from the Profiler tab, what an Aurelia 2 app does and how long it takes: activities made of typed spans (navigations, custom element activation, lifecycle and router hooks, template compiles and renders, binding updates), with the time spent waiting on promises, at no extra cost while not recording.

## Requirements

### Requirement: Profiling hook contract v3
The hook SHALL expose `startProfiling()`, `stopProfiling()` and `getProfilingStatus()` for Aurelia 1 and Aurelia 2 pages. `startProfiling` SHALL return `{ recording: true, activities, spans, truncated }`. `stopProfiling` SHALL return a `ProfileSnapshotV3` (`version: 3`, `timeOrigin`, `activities`, `otherRequests`) and end the recording; with nothing to return it SHALL return `{ error: 'not recording' }`. No method SHALL throw.

#### Scenario: Start and stop [unit]
- **WHEN** `startProfiling()` is called on a v2 page, a component activates and `stopProfiling()` is called
- **THEN** the snapshot has `version: 3`, `timeOrigin` equal to `performance.timeOrigin` and one activity with an `activate` span for that component

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startProfiling()` is called on a page with only an Aurelia 1 app
- **THEN** it returns `recording: true`

### Requirement: Aurelia 1 spans
While profiling an Aurelia 1 page, the hook SHALL record an `activate` span per controller from `bind` to the end of `attached`, a `deactivate` span from `detached` to the end of `unbind`, `hook` spans for the view model's `bind`, `attached`, `detached` and `unbind`, `router-hook` spans for `canActivate`, `activate`, `canDeactivate` and `deactivate`, and navigation spans from the v1 router, and SHALL restore every patched prototype on stop.

#### Scenario: Activation [unit]
- **WHEN** a v1 controller runs `bind` and `attached` while recording
- **THEN** the activity has one `activate` span for it with `bind` and `attached` hook spans inside

#### Scenario: Router hook waits [unit]
- **WHEN** a v1 view model's `activate` returns a promise that settles 30 ms later
- **THEN** a `router-hook` span `activate` has `waiting` 30

#### Scenario: Restore [unit]
- **WHEN** profiling stops
- **THEN** `Controller.prototype.bind` and every patched view-model hook are the originals again

### Requirement: Aurelia 1 activity fallback name
On Aurelia 1 an activity without an event, navigation or activation SHALL be named "Activity".

#### Scenario: Request only [unit]
- **WHEN** an activity on a v1 page holds only a request
- **THEN** its trigger text is "Activity"

### Requirement: Aurelia 1 event activities
On Aurelia 1 an activity started by a DOM event handled by an event binding SHALL be named after the event and handler, as on Aurelia 2; "Activity" stays the name of v1 activities without an event, navigation or activation.

#### Scenario: Click [unit]
- **WHEN** the profiler records on Aurelia 1 fakes and a v1 listener `click.trigger="increment()"` handles a click that starts an activity
- **THEN** the activity's trigger text is "click → increment()"

### Requirement: Activities
Records SHALL be grouped into activities. An activity SHALL open at the first record while none is open and close when no span is waiting, no request it started is in flight, and 100 ms passed without a record. An activity open for 30 s SHALL be closed with `cut: true`. No timer SHALL run while no activity is open.

#### Scenario: Two clicks [unit]
- **WHEN** two clicks update `counter` 500 ms apart while profiling
- **THEN** the snapshot has two activities in order

#### Scenario: Waiting keeps it open [unit]
- **WHEN** a component's `binding()` waits 300 ms
- **THEN** its activation, the wait and the work after it are in one activity

### Requirement: Activity names
Each activity SHALL carry a trigger from its first record: `navigation` "Navigation to <path>", `event` "<type> → <method>()", `activation` "<name> activate", otherwise `updates` "Updates". An activity still named "Updates" SHALL take the name of the first navigation or activation recorded in it, so an app start opened by its root template compile is named after the root activation.

#### Scenario: Navigation trigger [unit]
- **WHEN** the first record of an activity is a navigation start to `/users/1`
- **THEN** its trigger is `{ kind: 'navigation', text: 'Navigation to /users/1' }`

#### Scenario: App start [unit]
- **WHEN** an activity opens with a template compile, then `app` activates and a navigation to `/` starts
- **THEN** its trigger is `{ kind: 'activation', text: 'app activate' }`

### Requirement: Activation spans
While profiling, every custom element `activate` and `deactivate` SHALL produce a span of that kind with component id, name, start and end (return or settle), and `waiting` when it returned a promise. Template controllers, custom attributes and synthetic views SHALL produce none. The caller SHALL see the original return value and rejection.

#### Scenario: Rejection passes through [unit]
- **WHEN** an `activate` promise rejects while profiling
- **THEN** the caller receives the same rejection and the span is recorded

### Requirement: Lifecycle and router hook spans
While profiling, calls of a custom element view model's `binding`, `bound`, `attaching`, `attached`, `detaching` and `unbinding` SHALL produce `hook` spans, and `canLoad`, `loading`, `loaded`, `canUnload` and `unloading` SHALL produce `router-hook` spans, labelled with the hook name, with own time and `waiting` (return to settle) for a promise. Hooks defined as instance fields SHALL not be wrapped.

#### Scenario: Waiting binding [unit]
- **WHEN** a component's `binding` returns a promise that settles 30 ms after it returned
- **THEN** a `hook` span `binding` with `waiting` 30 lies inside that component's `activate` span

#### Scenario: Inherited hook [unit]
- **WHEN** `Child extends Base` and only `Base` defines `binding`
- **THEN** a `Child` activation records a `binding` span named after the child

#### Scenario: Router hook [unit]
- **WHEN** a routed view model's `loading()` runs during a navigation to `/users/1`
- **THEN** a `router-hook` span `loading` has that navigation span as its parent

### Requirement: Wrappers only while recording
View-model hook wrappers SHALL be installed only while recording, when a custom element is created (`Controller.$el`, before the router calls `canLoad`) or activated, at most once per prototype and hook, never on `Object.prototype`. At Stop and on the DevTools-closed message each SHALL be restored when the prototype still holds it, and left as a pass-through otherwise.

#### Scenario: Restore [unit]
- **WHEN** recording stops after `Base.prototype.binding` was wrapped
- **THEN** `Base.prototype.binding` is the original function again

#### Scenario: Someone wrapped after us [unit]
- **WHEN** another script replaced `Child.prototype.attached` after our wrapper and recording stops
- **THEN** their function stays in place and calls through our wrapper do no profiler work

### Requirement: Template spans
While profiling, each `TemplateCompiler.compile` call SHALL produce a `compile` span "<name> template compiled", and each `Rendering.render` call for a custom element controller SHALL produce a `render` span "<name> rendered". Both wrappers SHALL follow "Wrappers only while recording".

#### Scenario: Compiled once [unit]
- **WHEN** two instances of a new element activate while profiling
- **THEN** there is one `compile` span and two `render` spans for it

### Requirement: Navigation spans
While profiling, a router `navigation-start` message SHALL open a `navigation` span labelled with the path, ended by `navigation-end`, or by `navigation-cancel` or `navigation-error` with that outcome recorded.

#### Scenario: Cancelled [unit]
- **WHEN** a navigation is cancelled while profiling
- **THEN** its span ends at the cancel and is marked cancelled

### Requirement: Owner stack
Every profiler wrapper SHALL push the span it records before calling the original and pop it after the call returns or throws. The top of the stack SHALL be readable as the running owner and SHALL be empty outside wrapped calls.

#### Scenario: Throwing hook [unit]
- **WHEN** a wrapped `attached` throws
- **THEN** the owner stack is empty afterwards and the error reaches the caller

### Requirement: Update spans per activity
While profiling, binding `updateTarget` calls SHALL be summed per owning component and activity into one `update` span with `count`, the start of the first update and the total time. No values SHALL be recorded.

#### Scenario: Counter click [unit]
- **WHEN** a click updates two bindings of `counter`
- **THEN** the activity has one `update` span for `counter` with `count: 2`

### Requirement: Recording caps by activity
Recording SHALL stop by itself at 500 activities or 20,000 spans and set `truncated` to `'activities'` or `'spans'`, which `getProfilingStatus()` reports.

#### Scenario: Activity cap [unit]
- **WHEN** 501 activities are produced while profiling
- **THEN** the status has `recording: false`, `activities: 500` and `truncated: 'activities'`

### Requirement: Cost while not profiling
While not profiling, the lifecycle and `updateTarget` wrappers SHALL do no profiler work beyond one flag check, and no view-model, template or request wrapper SHALL be installed.

#### Scenario: Off [unit]
- **WHEN** 1,000 wrapped calls run with profiling, Timeline recording and the Performance track off
- **THEN** the profiler's clock is never read, nothing is stored and no view-model prototype is changed

### Requirement: Profiling stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL stop profiling, restore its wrappers and drop the recorded data.

#### Scenario: DevTools closed [unit]
- **WHEN** the devtools-closed message arrives while profiling
- **THEN** `getProfilingStatus()` returns `recording: false` and `activities: 0`, and wrapped prototypes hold their originals

### Requirement: Request spans
While profiling, each `fetch` call, each `XMLHttpRequest` send and each `HttpClient.fetch` call SHALL produce one `request` span with method, absolute URL, label "<METHOD> <path>", start, end, and status or `failed: true`. A `fetch` call made by an `HttpClient` already recorded for the same URL SHALL not produce a second span.

#### Scenario: Fetch in a hook [unit]
- **WHEN** `fetch('/users/1.json')` is called inside `user-detail`'s `loading()` while profiling
- **THEN** a `request` span "GET /users/1.json" with status 200 is recorded

#### Scenario: Fetch client [unit]
- **WHEN** the app calls `httpClient.fetch('users/1.json')` with base URL `/api/` and a 30 ms request interceptor
- **THEN** exactly one span for `/api/users/1.json` is recorded

### Requirement: Request attribution
A request SHALL carry `by: { spanId, how: 'in' }` when it was started synchronously inside a wrapped hook (top of the owner stack). Otherwise, when exactly one hook or activation span was waiting at its start, it SHALL carry `how: 'probably'` with that span; otherwise no `by`. A waiting span that is an ancestor of another waiting span (an `activate` waiting for its `binding`) SHALL not count as a second candidate.

#### Scenario: Probably [unit]
- **WHEN** a request starts after the first `await` in `loading()` while only that hook is waiting
- **THEN** its `by` names that `loading` span with `how: 'probably'`

#### Scenario: Two candidates [unit]
- **WHEN** a request starts while two hooks are waiting and none is running
- **THEN** it has no `by`

### Requirement: Request timing
While profiling, Resource Timing entries SHALL be observed with a `PerformanceObserver` and joined to requests: a `fetch` or XHR record within 5 ms of its call, an `HttpClient` record with the first unclaimed entry for its URL after its call. A joined request SHALL end at `responseEnd` and carry `connect`, `waitingForServer` and `download`, or `timing: 'hidden'` when `requestStart` is 0. An unjoined request SHALL end when its response promise settles, with `endsAt: 'headers'`.

#### Scenario: Hidden timing [unit]
- **WHEN** a cross-origin entry without `Timing-Allow-Origin` (zero `requestStart`) is joined
- **THEN** the request has `timing: 'hidden'` and ends at its `responseEnd`

### Requirement: Request wrappers only while recording
The `fetch`, `XMLHttpRequest` and `HttpClient.fetch` wrappers, the `Response.prototype` body read wrappers and the observer SHALL be installed at Record and removed at Stop, each restored only while it still holds our wrapper; a wrapper kept by the app (captured `fetch`) SHALL do no work beyond one flag check.

#### Scenario: Restored [unit]
- **WHEN** recording stops
- **THEN** `window.fetch`, `XMLHttpRequest.prototype.send` and `Response.prototype.json` are the originals

### Requirement: Other requests
A request without `by` SHALL not open an activity and SHALL not keep one open. With no activity open it SHALL be stored in the snapshot's `otherRequests`; with one open it SHALL be added to that activity as a top-level span.

#### Scenario: Polling [unit]
- **WHEN** the page polls every 50 ms for 1 s while profiling and nothing else happens
- **THEN** the snapshot has no activity and 20 `otherRequests`

#### Scenario: Owned request keeps it open [e2e]
- **WHEN** the user records on `/` and navigates to `/users/1` on the v2 fixture
- **THEN** the navigation's activity contains `GET /users/1.json` with `by` naming `user-detail`'s `loading` span

### Requirement: Profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL start profiling before the first custom element activates, so the app's first activation and its first requests are in the first activity. Without `profile: true` the flag SHALL not start profiling.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }`
- **WHEN** the hook installs and the root controller activates
- **THEN** `getProfilingStatus()` reports `recording: true` and the first activity holds the root `activate` span

#### Scenario: Reload and profile [e2e]
- **WHEN** the user presses "Reload and record" on the v2 fixture in real DevTools and then Stop
- **THEN** the first activity is "app activate" and contains the `app` activate row and the "Navigation to /" row

### Requirement: Aurelia 1 profile from startup
When the record-on-start flag holds `profile: true` at install, the hook SHALL catch the Aurelia 1 `Aurelia` instance when aurelia-framework sets `host.aurelia`, before the root is composed, and SHALL wrap that app's template compiles, routed view-models and controllers from there, so the root activation and its compile rows are in the first activity.

#### Scenario: Armed install [unit]
- **GIVEN** the flag `{ profile: true }` and fakes of aurelia-framework whose `_configureHost` sets `host.aurelia` before composing a root that binds and attaches
- **WHEN** the hook installs and the fake app starts
- **THEN** the first activity holds an `app` activate span and a "app template compiled" compile span, and `host.aurelia` is the `Aurelia` instance

#### Scenario: Reload and profile on Aurelia 1 [e2e]
- **WHEN** the user presses "Reload and record" on the Aurelia 1 fixture in real DevTools and then Stop
- **THEN** the first activity contains the `app` activate row and the "app template compiled" row; on the routed fixture it is named after the start page ("home-page activate"), because the router composes the start page before the root binds

### Requirement: Aurelia 1 start-up trap is narrow
The Aurelia 1 start-up trap SHALL define the written property unchanged, SHALL be removed after the first write, SHALL NOT be installed without the `profile: true` flag, and SHALL NOT be installed when `Node.prototype` already defines `aurelia`.

#### Scenario: Not armed [unit]
- **WHEN** the hook installs without the flag
- **THEN** `Node.prototype` has no `aurelia` accessor

#### Scenario: Page defines aurelia [unit]
- **WHEN** `Node.prototype` already has an own `aurelia` property at an armed install
- **THEN** it is left unchanged and the `aurelia-composed` adoption is used

### Requirement: Slow interactions
While recording, when supported, the hook SHALL observe Event Timing entries of 200 ms or more and Long Animation Frames. It SHALL keep at most 100 interactions, the longest, and disconnect both observers on stop. Without support it SHALL leave `interactions` out.

#### Scenario: Observers end with the recording [unit]
- **WHEN** `stopProfiling()` is called
- **THEN** both observers were disconnected

#### Scenario: Not supported [unit]
- **WHEN** `PerformanceObserver.supportedEntryTypes` lacks `event`
- **THEN** no observer is created and the snapshot has no `interactions`

### Requirement: Slow interaction entries
`stopProfiling` SHALL return `interactions`, one per interaction id, described by the entry whose handlers ran longest (on a tie the longer entry, then the later one), with `type`, `target`, owner when known, `start`, `duration`, `inputDelay`, `processing`, `presentation` and the longest `script` of a covering frame (its `url` is empty when Chrome gives none).

#### Scenario: Phases [unit]
- **WHEN** an `event` entry `{ name: 'click', interactionId: 7, startTime: 100, processingStart: 104, processingEnd: 404, duration: 312 }` is observed while recording
- **THEN** the snapshot has one interaction with `duration: 312`, `inputDelay: 4`, `processing: 300`, `presentation: 8`

#### Scenario: Grouped by interaction [unit]
- **WHEN** `pointerdown` (220 ms) and `click` (312 ms) share `interactionId: 7`
- **THEN** there is one interaction with `type: 'click'`

#### Scenario: Handlers decide [unit]
- **WHEN** a `pointerdown` of 320 ms that ran its handlers for 1 ms and a `click` of 304 ms that ran them for 300 ms share an interaction id
- **THEN** the interaction is the `click` with `duration: 304`

#### Scenario: Longest script [unit]
- **WHEN** a `long-animation-frame` entry covering the processing has scripts of 20 ms and 298 ms
- **THEN** `script.duration` is 298 and `script.name` is that script's `sourceFunctionName`

#### Scenario: Tie [unit]
- **WHEN** `pointerup` and `click` of one interaction both last 312 ms
- **THEN** the interaction has `type: 'click'`

### Requirement: Aurelia 1 updates
While profiling an Aurelia 1 page, the hook SHALL time every binding `updateTarget` and record `update` spans per owning custom element, found through the Aurelia 1 binding index, as on Aurelia 2. An activity a v1 update opens SHALL be named "Updates".

#### Scenario: Click updates counter [unit]
- **WHEN** the profiler records on Aurelia 1 fakes and a binding in `counter`'s view runs `updateTarget`
- **THEN** the activity has one `update` span named `counter` with `count` 1

#### Scenario: Not patched while idle [unit]
- **WHEN** neither Track updates nor the profiler is on, on an Aurelia 1 page
- **THEN** no `updateTarget` prototype is wrapped by a tree change

### Requirement: Aurelia 1 templates
While profiling an Aurelia 1 page, the hook SHALL record a `compile` span "<name> template compiled" for each outermost `ViewCompiler.prototype.compile` call, `<name>` the view file name without extension, and a `render` span "<name> rendered" with the component id for each custom element view created by `HtmlBehaviorResource.prototype.create`, not including the view-model constructor. Template-controller views SHALL give no span. Stop SHALL restore every patched prototype.

#### Scenario: Compile once [unit]
- **WHEN** `compile` runs for `pages/report-page.html` and calls itself once for a nested part while recording
- **THEN** there is one `compile` span "report-page template compiled"

#### Scenario: Render named [unit]
- **WHEN** a v1 custom element `user-detail` is created while recording
- **THEN** there is one `render` span "user-detail rendered" with the component id of the controller created

#### Scenario: Template-controller view [unit]
- **WHEN** a `BoundViewFactory` creates a `repeat` item view while recording
- **THEN** no `render` span is added for that view

#### Scenario: Restore [unit]
- **WHEN** profiling stops
- **THEN** `ViewCompiler.prototype.compile`, `HtmlBehaviorResource.prototype.create` and `ViewFactory.prototype.create` are the originals again

### Requirement: Aurelia 1 router hooks before the controller
While profiling an Aurelia 1 page, a `router-hook` span of a routed view-model whose controller does not exist yet SHALL be named after the view-model's element name, else its class name in kebab case, and SHALL get the controller's component id when that controller binds. The routed view-models SHALL be reached through one wrap of `CompositionEngine.prototype.ensureViewModel`, restored on stop.

#### Scenario: Activate before bind [unit]
- **WHEN** a v1 navigation to `/users/1` runs `UserDetail.activate` before its controller's `bind`, while recording
- **THEN** the `router-hook` span `activate` names `user-detail`, and after `bind` it carries that controller's `componentId`

#### Scenario: Restore [unit]
- **WHEN** profiling stops
- **THEN** `CompositionEngine.prototype.ensureViewModel` is the original again

#### Scenario: Fixture [e2e]
- **WHEN** the Profiler records a navigation to `/users/1` on the Aurelia 1 fixture
- **THEN** the `activate` router-hook row names `user-detail`

### Requirement: Own update time inside activation spans
While profiling, the profiler SHALL note for each binding update the span on top of its owner stack (an activation, a hook, a router hook or a template row), and at snapshot SHALL give that span `ownUpdates`: the update time of its own component's bindings that ran while it was on top, on Aurelia 1 and Aurelia 2. Updates of other components' bindings, and updates while no span is on top, SHALL NOT count in it.

#### Scenario: Own updates in binding [unit]
- **WHEN** a component's own bindings update for 5 ms inside its activation while recording
- **THEN** its activation span has `ownUpdates` 5

#### Scenario: Own updates in a hook [unit]
- **WHEN** an Aurelia 1 `bind` hook updates its component's bindings for 4 ms
- **THEN** the `bind` hook span has `ownUpdates` 4

#### Scenario: Child updates stay with the child [unit]
- **WHEN** a parent's hook causes a child component's bindings to update for 3 ms
- **THEN** the parent's span has no `ownUpdates` from them and the child's Updates hold the 3 ms

### Requirement: Saved own update time
A saved profile SHALL accept a span's `ownUpdates` only as a finite number of 0 or more and SHALL load a span without it.

#### Scenario: Saved profile field [unit]
- **WHEN** a profile file has a span with `ownUpdates: "5"`
- **THEN** it is rejected; a span without the field loads

### Requirement: Body read time
While profiling, a body read (`json`, `text`, `arrayBuffer`, `blob`, `formData`) on a recorded `fetch` or `HttpClient` response SHALL add `read: { start, end }` (call to settle) to the request, pass the page's result or error on unchanged, and end the request at the read if later. Unrecorded responses, reads after Stop and XHR SHALL add nothing. Saved profiles SHALL load with or without `read`.

#### Scenario: Read recorded [unit]
- **WHEN** a recorded fetch's response is read with `json()` that settles after `responseEnd`
- **THEN** the request has `read` with the call time as `start` and the settle time as `end`, and its span ends at `read.end`

#### Scenario: Not recorded [unit]
- **WHEN** a response from an unrecorded request is read, or a read happens after Stop
- **THEN** nothing is recorded

### Requirement: Activity waits for a body read
An activity SHALL stay open while a recorded body read is pending, up to its existing 30 s cut; a read that settles after the activity closed SHALL NOT be added.

#### Scenario: Activity waits for the read [unit]
- **WHEN** the activity's last hook ends while a recorded read is pending
- **THEN** the activity stays open until the read settles

#### Scenario: Never settles [unit]
- **WHEN** a recorded read never settles
- **THEN** the activity is cut at 30 s as before

### Requirement: Long animation frames per activity
While the Profiler records, the hook SHALL keep the long animation frames Chrome reports (at most 200, the longest) and SHALL attach to each activity the frames that overlap it, up to five, longest first, each with its duration, blocking duration and longest script when Chrome names one. Nothing SHALL be observed outside a recording.

#### Scenario: Overlapping frames attach longest first [unit]
- **WHEN** frames of 80 ms and 150 ms overlap an activity
- **THEN** the activity's `frames` lists the 150 ms frame first

#### Scenario: Frame outside every activity [unit]
- **WHEN** a frame ends before the first activity starts
- **THEN** no activity lists it

#### Scenario: Cap [unit]
- **WHEN** 250 frames were observed
- **THEN** the 200 longest are kept

#### Scenario: Saved profile with frames [unit]
- **WHEN** a saved profile has `frames` with a non-numeric `duration`
- **THEN** the file is rejected as not a profile, and one without `frames` loads

### Requirement: Per-binding stats in update spans
At Stop, each update span SHALL carry its component's bindings, longest first, at most 10, each with expression text (at most 120 characters), target when known (as the Components tab's recent updates name it), update count and time, plus the number left out. It SHALL be built from the stats kept while recording, with no new work per update. Saved profiles SHALL keep these fields.

#### Scenario: Top ten bindings [unit]
- **WHEN** an activity holds updates of 12 bindings of one component
- **THEN** its update span lists 10 bindings by time, longest first, and 2 left out

#### Scenario: Aurelia 1 expression [unit]
- **WHEN** an Aurelia 1 interpolation binding of `message` updates while recording
- **THEN** the update span lists it with the expression `message`

#### Scenario: Old profile [unit]
- **WHEN** a saved profile without binding fields is imported
- **THEN** it loads and its update rows show as before

### Requirement: Start while recording changes nothing
`startProfiling()` while profiling SHALL return the current status, keep the recorded activities and create no second resource observer.

#### Scenario: Double start [unit]
- **WHEN** profiling records one activity and `startProfiling()` is called again
- **THEN** the status still shows one activity and exactly one resource `PerformanceObserver` is observing

### Requirement: Settled requests are not kept without a timing entry
A request that settled without a Resource Timing entry SHALL leave the pending join list 5 s after it settled, at the next request settle or entry batch, without a timer; its span SHALL keep the headers end.

#### Scenario: No entry comes [unit]
- **WHEN** 100 fetches settle without Resource Timing entries during a recording and 6 s later one more fetch settles
- **THEN** the pending list holds at most that last fetch and the 100 spans keep `endsAt: 'headers'`

#### Scenario: Late entry within the wait [unit]
- **WHEN** a fetch settles and its entry arrives 1 s later
- **THEN** the span ends at the entry's `responseEnd`

### Requirement: Activity cause
An activity that opens while the Timeline holds a cause SHALL keep that cause (`rowId`, `label`, `parent`, strings only) as `cause`; with no cause held it SHALL have none. Aurelia 1 and Aurelia 2.

#### Scenario: Click starts an activity [unit]
- **WHEN** the Timeline and the Profiler record and a recorded click handler writes a binding that opens an activity
- **THEN** the activity's `cause.label` is the click row's label

#### Scenario: Timeline off [unit]
- **WHEN** only the Profiler records
- **THEN** no activity has a `cause`

### Requirement: Creation steps while recording
While a profile records, the hook SHALL also time `hydrating`, `hydrated` and `created` on Aurelia 2 and `created` on Aurelia 1, and the constructor on both, as hook spans of their component. A constructor under the clock's resolution SHALL give no span. The wrappers SHALL exist only while recording and SHALL be gone after it.

#### Scenario: Aurelia 2 [unit]
- **WHEN** a component with `hydrating` and `created` is created while recording
- **THEN** both spans carry its component id and stand before `binding`

#### Scenario: Aurelia 1 [unit]
- **WHEN** a component with `created` is composed while recording
- **THEN** the span stands before `bind`

#### Scenario: After the recording [unit]
- **WHEN** the recording stops
- **THEN** the class has its own methods again

### Requirement: Handlers of an activity
While the Profiler records, an activity SHALL list its handled DOM events in `events` with start and "<event> → <handler>", at most 100, and the longest script of a frame or slow interaction SHALL carry its start. An activity without a handled event SHALL have no `events`. Nothing SHALL be kept outside a recording. A saved profile without these fields SHALL load, and one with wrong types in them SHALL be rejected.

#### Scenario: Two clicks [unit]
- **WHEN** `increment()` and 60 ms later `slowClick()` run in one activity
- **THEN** it lists both with their starts

#### Scenario: Many events [unit]
- **WHEN** 150 events are handled in one activity
- **THEN** it lists the first 100

#### Scenario: Older file [unit]
- **WHEN** a saved profile has neither field
- **THEN** it loads

### Requirement: Aurelia 1 router hooks of composed classes
A `canActivate` or `activate` row that ran before its Aurelia 1 component existed SHALL use the name the tree gives that component, also for a class without a name of its own.

#### Scenario: Dialog [e2e]
- **WHEN** a dialog whose class has an `activate` method opens while the Profiler records
- **THEN** its rows are named `form-dialog` and none is named `dynamic-element`
