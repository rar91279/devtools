## ADDED Requirements

### Requirement: Show an action in the Timeline
The selected action SHALL have a button "Show in Timeline" (`aria-label` "Show <action> in Timeline") that opens the Timeline tab at the moment of that action (`showMoment(t)`). For the `@init` row the button SHALL be disabled with the title "This is the initial state, so there is no moment to show.". Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state) alike.

#### Scenario: Action shown in the Timeline [e2e]
- **WHEN** the Timeline is recording, the user clicks the fixture's increment button, then selects the new action in the Store and activates "Show in Timeline"
- **THEN** the Timeline tab is active and its selected row is the click event or the row nearest to it in time

#### Scenario: Initial state [unit]
- **WHEN** the `@init` row is selected
- **THEN** "Show in Timeline" is disabled with that title
