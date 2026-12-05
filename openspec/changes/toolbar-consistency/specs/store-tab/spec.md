## ADDED Requirements

### Requirement: Refresh store state
The Store toolbar SHALL end with the shared Refresh button ("Refresh store state", "Reload store state from the page"). It SHALL pull the store snapshot once and announce "<n> actions", on Aurelia 1 (aurelia-store) and Aurelia 2 (@aurelia/state).

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh store state" with 3 actions logged
- **THEN** the snapshot is pulled once and "3 actions" is announced

#### Scenario: Aurelia 1 store [e2e]
- **WHEN** the user opens the Store tab on the Aurelia 1 fixture and activates "Refresh store state"
- **THEN** the action log still lists the fixture's actions and no error notice is shown
