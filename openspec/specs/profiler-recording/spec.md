# profiler-recording Specification

## Purpose

The page hook records, on request from the Profiler tab, how long Aurelia 2 custom elements take to activate and deactivate and how much time their binding updates take, grouped into animation frames, at no extra cost while not recording.

## Requirements

### Requirement: Profiling hook contract
The hook SHALL expose `startProfiling()`, `stopProfiling()` and `getProfilingStatus()`. `startProfiling` SHALL return a `ProfilingStatus` with `recording: true`, or `{ error: 'unsupported' }` when only Aurelia 1 apps are on the page. `stopProfiling` SHALL return a `ProfileSnapshot` and end the recording; a recording that stopped itself at a cap SHALL be returned by the next `stopProfiling`, once; with no recording to return it SHALL return `{ error: 'not recording' }`. No method SHALL throw.

#### Scenario: Start and stop [unit]
- **WHEN** `startProfiling()` is called on a v2 page, a component activates, and `stopProfiling()` is called
- **THEN** the snapshot has one frame with an `activate` span for that component and `truncated: false`

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startProfiling()` is called on a page with only an Aurelia 1 app
- **THEN** it returns `{ error: 'unsupported' }`

### Requirement: Spans for custom element activation
While profiling, every custom element `activate` and `deactivate` SHALL produce a `ProfileSpan` with the component id, definition name, hook, start, end (when the call returns or its promise settles) and the id of the nearest custom element ancestor. Template controllers, custom attributes and synthetic views SHALL produce no span. The app SHALL see the original return value and rejection.

#### Scenario: Nested activation [unit]
- **WHEN** a parent activates a child during its own `activate` and the parent's promise settles later
- **THEN** the child span lies inside the parent span and has the parent's id as `parentId`

#### Scenario: Rejection passes through [unit]
- **WHEN** an `activate` promise rejects while profiling
- **THEN** the caller receives the same rejection and the span is recorded

### Requirement: Awaited time
When a custom element `activate` or `deactivate` returns a promise while profiling, its span SHALL carry `awaited`: the milliseconds from the call returning to the promise settling. A call that returns no promise SHALL have no `awaited`.

#### Scenario: Awaiting hook [unit]
- **WHEN** a component's `attaching` returns a promise that settles 30 ms after its `activate` returned
- **THEN** its span ends when the promise settled and has `awaited: 30`

### Requirement: Update cost per component
While profiling, each binding `updateTarget` SHALL add one to its owning component's update count and its duration to the component's update time, per frame. Each component's entry SHALL also carry `start`, when its first update in the frame began. No values SHALL be recorded.

#### Scenario: Counter click [unit]
- **WHEN** a click updates two bindings of `counter` while profiling
- **THEN** the frame's updates contain `counter` with `count: 2`, a time ≥ 0 and the start of the first update

### Requirement: Frames
Records SHALL be grouped into frames: a frame opens at the first record after an idle period and closes on the next animation frame, or after 100 ms when no animation frame came. A span SHALL belong to the frame in which it started; a span that ends after its frame closed SHALL be marked `async: true`. No animation frame SHALL be requested while nothing is recorded.

#### Scenario: Two clicks, two frames [unit]
- **WHEN** two clicks update `counter` in different animation frames
- **THEN** the snapshot has two frames in order

### Requirement: Recording caps
Recording SHALL stop by itself at 500 frames or 20,000 spans and set `truncated: true`, which `getProfilingStatus()` reports.

#### Scenario: Frame cap [unit]
- **WHEN** 501 frames are produced while profiling
- **THEN** the status has `recording: false`, `frames: 500` and `truncated: true`

### Requirement: Cost while not profiling
While not profiling, the lifecycle and `updateTarget` wrappers SHALL do no profiler work beyond one flag check.

#### Scenario: Off [unit]
- **WHEN** 1,000 wrapped calls run with profiling, Timeline recording and the Performance track off
- **THEN** the profiler's clock is never read and nothing is stored

### Requirement: Profiling stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL stop profiling and drop the recorded data.

#### Scenario: DevTools closed [unit]
- **WHEN** the devtools-closed message arrives while profiling
- **THEN** `getProfilingStatus()` returns `recording: false` and `frames: 0`
