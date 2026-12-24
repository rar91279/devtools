## ADDED Requirements

### Requirement: Startup of the selected component
In the Aurelia panel the Lifecycle hooks section SHALL have a button "Measure startup" (title "Reloads the page and times this component's startup"). It SHALL reload the page once, record its start, stop by itself when the component is attached, and select the component again. When the current profile already holds the component's activation, its startup SHALL show without a reload. The Sources pane SHALL have no button.

#### Scenario: Measure [e2e]
- **WHEN** the user selects `slow-panel` and presses "Measure startup", on both fixtures
- **THEN** the page reloads once, `slow-panel` is selected again and its time line shows

#### Scenario: Known already [unit]
- **WHEN** the current profile holds an activation of the selected component
- **THEN** the time line shows and the page is not reloaded

#### Scenario: Recording runs [unit]
- **WHEN** the Profiler records
- **THEN** the button is disabled and its title says to stop the running recording first

### Requirement: Startup time line
The startup SHALL be one row per step the component has, in the order it ran, with a bar on a common axis and its time, own time and waiting told apart, asynchronous steps marked "async", then its children as one row and the total. Aurelia 2: constructor, hydrating, hydrated, created, binding, bound, attaching, attached, canLoad, loading, loaded, template compile and render. Aurelia 1: constructor, created, bind, attached, canActivate, activate. It SHALL be readable at 280 px.

#### Scenario: Async hook [unit]
- **WHEN** `attaching` runs 2 ms and then waits 300 ms for a request
- **THEN** its row shows 302 ms with the waiting part apart, the word "async" and what it waited for

#### Scenario: Only what exists [unit]
- **WHEN** the component has only `bound`
- **THEN** no row for `binding`, `attaching` or `attached` is shown

### Requirement: Component that appears later
When the component is not there after the reload, the section SHALL say what it waits for and offer Stop, and SHALL keep recording until the component activates. It SHALL NOT reload again by itself.

#### Scenario: Behind a route [e2e]
- **WHEN** the measured component is on a route that is not shown after the reload
- **THEN** the section says "Waiting for <name> to start. Open the view that shows it.", and the time line shows after the user opened it

### Requirement: Startup and other profiles
Measuring SHALL NOT replace a profile the user recorded or loaded. "Show in Profiler" SHALL open the measured activity beside it, with a way back. When only the name of the component could be matched, the result SHALL say that it may be another instance.

#### Scenario: Loaded profile stays [unit]
- **WHEN** a loaded profile is open and the user measures a startup
- **THEN** the Profiler still shows the loaded profile

#### Scenario: Guess [unit]
- **WHEN** the path does not match and two `user-card` exist
- **THEN** the first is shown with "Measured the first user-card found; it may be another instance."
