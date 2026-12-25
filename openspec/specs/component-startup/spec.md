# component-startup Specification

## Purpose

Measure startup in the Aurelia panel's inspector: how the selected component starts, step by step, with the time of each step and what it waited for.

## Requirements

### Requirement: Startup of the selected component
In the Aurelia panel the Lifecycle hooks section SHALL have a button "Measure startup" (title "Reloads the page and times this component's startup"). It SHALL reload the page once, record its start, stop by itself when the component is attached, and select the component again. When the last measurement or the Profiler's recording of this page already holds the component's activation, its startup SHALL show without a reload.

#### Scenario: Measure [e2e]
- **WHEN** the user selects the routed `user-detail`, whose `loading` or `activate` waits for a request, and presses "Measure startup", on both fixtures
- **THEN** the page reloads once, `user-detail` is selected again and its time line shows the hook as async with the request

#### Scenario: Known already [unit]
- **WHEN** the current profile holds an activation of the selected component
- **THEN** the time line shows and the page is not reloaded

#### Scenario: Recording runs [unit]
- **WHEN** the Profiler records
- **THEN** the button is disabled and its title says to stop the running recording first

#### Scenario: While it measures [unit]
- **WHEN** the page reloads for the measurement
- **THEN** the panel says so above the inspector, with a Stop button

#### Scenario: Other surfaces [unit]
- **WHEN** the inspector stands in the Elements or Sources pane
- **THEN** it has no button

#### Scenario: Component in an iframe
- **WHEN** a component of an iframe is selected
- **THEN** the button is disabled and its title says why

### Requirement: Startup time line
The startup SHALL be one row per step the component has, in the order it ran, with a bar on a common axis and its time, own time and waiting told apart, asynchronous steps marked "async", then its children as one row and the total. It SHALL be readable at 280 px.

#### Scenario: Async hook [unit]
- **WHEN** `attaching` runs 2 ms and then waits 300 ms for a request
- **THEN** its row shows 302 ms with the waiting part apart, the word "async" and what it waited for

#### Scenario: Only what exists [unit]
- **WHEN** the component has only `bound`
- **THEN** no row for `binding`, `attaching` or `attached` is shown

### Requirement: Startup steps
The steps SHALL be, on Aurelia 2, constructor, hydrating, compile, hydrated, render, created, binding, bound, attaching, attached, canLoad, loading and loaded; on Aurelia 1, constructor, render, created, bind, attached, canActivate and activate. What a step waited for SHALL stand under its row.

#### Scenario: Aurelia 1 [unit]
- **WHEN** the profile comes from an Aurelia 1 page
- **THEN** no compile row is shown, since the template compiles with its module

### Requirement: Component that appears later
When the component is not there after the reload, the panel SHALL say what it waits for and offer Stop, and SHALL keep recording until the component activates. It SHALL NOT reload again by itself.

#### Scenario: Behind a button [e2e]
- **WHEN** the measured `slow-panel` or `profile-card` is not shown after the reload
- **THEN** the panel says "Waiting for <name> to start. Open the view that shows it.", and the time line shows after the user opened it

### Requirement: Startup and other profiles
Measuring SHALL NOT replace a profile the user recorded or loaded. "Show in Profiler" SHALL open the measured activity beside it, with a way back. When only the name of the component could be matched, the result SHALL say that it may be another instance.

#### Scenario: Loaded profile stays [unit]
- **WHEN** a loaded profile is open and the user measures a startup
- **THEN** the Profiler still shows the loaded profile

#### Scenario: Guess [unit]
- **WHEN** the path does not match and two `user-card` exist
- **THEN** the first is shown with "Measured the first user-card found; it may be another instance."

### Requirement: Measurement reads the tree on change
While a startup is measured, the panel SHALL read the component tree of the page only after the tree or an activation changed since the last read, and once more to confirm that the measured component is attached. It SHALL keep reading while the page cannot push a change. A push SHALL NOT move the end of the measurement by more than one of these reads.

#### Scenario: Quiet page [unit]
- **WHEN** the measured component is not there and the page reports no change for 3 seconds
- **THEN** the tree is read once

#### Scenario: No push to come [unit]
- **WHEN** the panel is hidden, or an activation runs whose start the page did not see or has not reported yet
- **THEN** the tree is read every 600 ms

#### Scenario: Long activation reported late [unit]
- **WHEN** the component is in the first read and the next read shows it still activating
- **THEN** the measurement goes on

#### Scenario: Activation ends [unit]
- **WHEN** only the end of the measured component's activation is pushed
- **THEN** the measurement ends by itself

### Requirement: After Stop
After Stop the progress line SHALL stay, its button disabled, until the page has answered; then the result or the message SHALL take its place. An answer that comes after the page was left or another row was picked SHALL be dropped and SHALL NOT move the selection.

#### Scenario: Slow answer [unit]
- **WHEN** Stop is pressed and the page answers after a second
- **THEN** the progress line is shown until then and no empty moment lies between

#### Scenario: Row picked before the result [unit]
- **WHEN** another row is picked while the tree is read for the result
- **THEN** that row stays selected and no result shows

### Requirement: Measuring again
A measurement that was stopped or replaced SHALL NOT select a component any more, also when its last tree read answers after a new measurement has begun.

#### Scenario: Pressed again [unit]
- **WHEN** a measurement of `counter` is stopped while the tree is being read, another component is picked and measured, and then the first read answers
- **THEN** `counter` is not selected

### Requirement: One bar colour
All bars of the startup time line SHALL have one colour. Own time, the rest and waiting SHALL be told apart by strength and pattern, and in words in the row's title.

#### Scenario: Steps and children [unit]
- **WHEN** a startup has a constructor, a hook and children
- **THEN** their bars use the same colour token
