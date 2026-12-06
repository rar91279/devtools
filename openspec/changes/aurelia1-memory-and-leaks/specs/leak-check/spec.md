## ADDED Requirements

### Requirement: Aurelia 1 weak tracking
While a check is armed on Aurelia 1 the hook SHALL record each custom element controller's `unbind` with `WeakRef`s to the controller and its host, the name and the time, SHALL keep no strong reference, and SHALL restore `Controller.prototype.unbind` when the check ends.

#### Scenario: Leaky panel [unit]
- **WHEN** an unbound v1 component with a window `resize` listener added in `attached` is still alive after garbage collection
- **THEN** the report lists it with "Still listening on window for "resize" (added in attached())"

#### Scenario: Leaky panel in DevTools [e2e]
- **WHEN** the user runs the check on the v1 fixture with `?leak` and toggles the leaky panel off and on in steps 2 and 3
- **THEN** the results list `leaky-panel ×1` with the `resize` listener and the `leaky:ping` subscription reasons

### Requirement: Aurelia 1 kept for reuse
On Aurelia 1 a removed component still in memory SHALL count as kept for reuse when its view is held by a bound `if`/`else` that caches its view or by the router's current view ports.

#### Scenario: Cached if [unit]
- **WHEN** a removed v1 component's view is the cached view of a bound `if`
- **THEN** it is counted under "Kept for reuse by Aurelia" and not listed as a leak

## MODIFIED Requirements

### Requirement: Leak check contract
The hook SHALL expose `startLeakCheck()`, `nextLeakCheck()`, `finishLeakCheck(gc)`, `cancelLeakCheck()` and `getLeakCheckStatus()` on Aurelia 1 and Aurelia 2 pages, returning `{ step }` or a `LeakReport` and `{ error }` instead of throwing.

#### Scenario: Aurelia 1 [unit]
- **WHEN** `startLeakCheck()` runs on a page with only an Aurelia 1 app
- **THEN** it returns `{ step: 'first-trip' }`

### Requirement: Check guide
"Check for leaks" at the right end of the Memory toolbar SHALL replace the table with a three-step guide and disable Take snapshot, Clear and Check for leaks while the guide is shown. Step 1 SHALL offer "Start" and "Cancel", step 2 "Next" and "Cancel", step 3 "Check" and "Cancel". Focus SHALL move to each step heading and "Step <n> of 3" SHALL be announced.

#### Scenario: Steps [unit]
- **WHEN** the user presses "Check for leaks", "Start" and "Next"
- **THEN** step 3's text is shown, focus is on its heading and "Step 3 of 3" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Memory tab renders for a shell reporting Aurelia 1
- **THEN** the "Check for leaks" button is shown
