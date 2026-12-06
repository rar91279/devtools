## ADDED Requirements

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
On Aurelia 1 an activity without a navigation or activation SHALL be named "Activity".

#### Scenario: Request only [unit]
- **WHEN** an activity on a v1 page holds only a request
- **THEN** its trigger text is "Activity"

## MODIFIED Requirements

### Requirement: Profiling hook contract v3
The hook SHALL expose `startProfiling()`, `stopProfiling()` and `getProfilingStatus()` for Aurelia 1 and Aurelia 2 pages. `startProfiling` SHALL return `{ recording: true, activities, spans, truncated }`. `stopProfiling` SHALL return a `ProfileSnapshotV3` (`version: 3`, `timeOrigin`, `activities`, `otherRequests`) and end the recording; with nothing to return it SHALL return `{ error: 'not recording' }`. No method SHALL throw.

#### Scenario: Start and stop [unit]
- **WHEN** `startProfiling()` is called on a v2 page, a component activates and `stopProfiling()` is called
- **THEN** the snapshot has `version: 3`, `timeOrigin` equal to `performance.timeOrigin` and one activity with an `activate` span for that component

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startProfiling()` is called on a page with only an Aurelia 1 app
- **THEN** it returns `recording: true`
