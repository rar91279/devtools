## MODIFIED Requirements

### Requirement: Store picker across a reload
After a page reload or navigation, the Store tab SHALL ask for the store the user had chosen and show it when the new page has a store of that name. While the navigation retries last and the page has not yet registered the chosen store, the tab SHALL show the page's default store and keep asking for the chosen one, and SHALL switch to it once the page registers it. It SHALL fall back to the page's default store for good only when the retries run out without that store.

#### Scenario: Second store kept [unit]
- **WHEN** the user watches the second store with Keep on reload on and the page reloads with the same two stores
- **THEN** the first snapshot is asked for the second store, the picker shows it and its kept rows show above the divider

#### Scenario: Read lost to the reload [unit]
- **WHEN** the user watched `cart`, the page reloads, the first read fails because the old page is gone, and the page already lists `cart`
- **THEN** the tab asks for `cart` again at once and the picker shows it without showing the default store first

#### Scenario: Chosen store registered late [unit]
- **WHEN** the user watched `cart`, the page reloads, and the first read after the reload answers `No store named "cart"` while the next answers `ok` with `cart`
- **THEN** the picker ends on `cart` and its kept rows show above the divider

#### Scenario: Store gone after reload [unit]
- **WHEN** the user watched a store the new page does not have and the navigation retries run out
- **THEN** the picker shows the page's default store

#### Scenario: Aurelia 2 second store [e2e]
- **WHEN** on the v2 fixture the user picks the second store, ticks Keep on reload, dispatches once and reloads the page, twenty times in a row
- **THEN** each time the picker shows the second store and the earlier row shows above the "Page reloaded at" divider
