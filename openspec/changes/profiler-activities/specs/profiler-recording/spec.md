## ADDED Requirements

### Requirement: Profiling hook contract v3
The hook SHALL expose `startProfiling()`, `stopProfiling()` and `getProfilingStatus()`. `startProfiling` SHALL return `{ recording: true, activities, spans, truncated }`, or `{ error: 'unsupported' }` when only Aurelia 1 apps are on the page. `stopProfiling` SHALL return a `ProfileSnapshotV3` (`version: 3`, `timeOrigin`, `activities`, `otherRequests`) and end the recording; with nothing to return it SHALL return `{ error: 'not recording' }`. No method SHALL throw.

#### Scenario: Start and stop [unit]
- **WHEN** `startProfiling()` is called on a v2 page, a component activates and `stopProfiling()` is called
- **THEN** the snapshot has `version: 3`, `timeOrigin` equal to `performance.timeOrigin` and one activity with an `activate` span for that component

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startProfiling()` is called on a page with only an Aurelia 1 app
- **THEN** it returns `{ error: 'unsupported' }`

### Requirement: Activities
Records SHALL be grouped into activities. An activity SHALL open at the first record while none is open and close when no span is waiting, no request it started is in flight, and 100 ms passed without a record. An activity open for 30 s SHALL be closed with `cut: true`. No timer SHALL run while no activity is open.

#### Scenario: Two clicks [unit]
- **WHEN** two clicks update `counter` 500 ms apart while profiling
- **THEN** the snapshot has two activities in order

#### Scenario: Waiting keeps it open [unit]
- **WHEN** a component's `binding()` waits 300 ms
- **THEN** its activation, the wait and the work after it are in one activity

### Requirement: Activity names
Each activity SHALL carry a trigger from its first record: `navigation` "Navigation to <path>", `event` "<type> → <method>()", `activation` "<name> activate", otherwise `updates` "Updates".

#### Scenario: Navigation trigger [unit]
- **WHEN** the first record of an activity is a navigation start to `/users/1`
- **THEN** its trigger is `{ kind: 'navigation', text: 'Navigation to /users/1' }`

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Profiling hook contract
**Reason**: Replaced by "Profiling hook contract v3" (activities, `timeOrigin`).
**Migration**: The panel reads v3 through the adapter of this change, then directly in `profiler-waterfall`.

### Requirement: Spans for custom element activation
**Reason**: Replaced by "Activation spans" (parent from the owner stack, `waiting`).
**Migration**: None.

### Requirement: Awaited time
**Reason**: Replaced by `waiting` on every span kind.
**Migration**: None.

### Requirement: Update cost per component
**Reason**: Replaced by "Update spans per activity".
**Migration**: None.

### Requirement: Frames
**Reason**: Replaced by "Activities"; frames split async work.
**Migration**: None.

### Requirement: Recording caps
**Reason**: Replaced by "Recording caps by activity".
**Migration**: None.
