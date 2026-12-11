## ADDED Requirements

### Requirement: Store picker across a reload
After a page reload or navigation, the Store tab SHALL ask for the store the user had chosen and show it when the new page has a store of that name, and SHALL fall back to the page's default store otherwise.

#### Scenario: Second store kept [unit]
- **WHEN** the user watches the second store with Keep on reload on and the page reloads with the same two stores
- **THEN** the first snapshot is asked for the second store, the picker shows it and its kept rows show above the divider

#### Scenario: Store gone after reload [unit]
- **WHEN** the user watched a store the new page does not have
- **THEN** the picker shows the page's default store

#### Scenario: Aurelia 2 second store [e2e]
- **WHEN** on the v2 fixture the user picks the second store, ticks Keep on reload, dispatches once and reloads the page
- **THEN** the picker still shows the second store and the earlier row shows above the "Page reloaded at" divider
