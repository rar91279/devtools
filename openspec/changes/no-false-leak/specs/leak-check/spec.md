## MODIFIED Requirements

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
