## ADDED Requirements

### Requirement: Pinned path value at dispatch
While a path is pinned for a store, the hook SHALL store on each new record a short preview (at most 80 characters) of the path's value in the new state, or "–" when a step of the path is missing; without a pin it SHALL read no path at dispatch. The path SHALL be read from the hook's copy of the state, so reading it SHALL NOT invoke page getters or throw into the app's dispatch.

#### Scenario: Pinned preview [unit]
- **WHEN** `cart.total` is pinned and an action sets `cart.total` to 42
- **THEN** the new record has `pinned` "42"

#### Scenario: Missing path [unit]
- **WHEN** the pinned path does not exist in the new state
- **THEN** the record has `pinned` "–"

#### Scenario: No pin, no read [unit]
- **WHEN** no path is pinned and an action is pushed
- **THEN** the record has no pinned value

#### Scenario: No getter call for the pin [unit]
- **WHEN** `cart.total` is pinned and an action is pushed whose state has a getter at `cart`
- **THEN** the getter runs no more often than without a pin

### Requirement: Setting a pin fills kept records
`storePin(storeName, path)` SHALL set the store's pin, fill `pinned` for every record whose state is still kept and mark records whose state was dropped as not kept; `storePin(storeName, null)` SHALL clear the pin and stop the work at dispatch.

#### Scenario: Kept and dropped records [unit]
- **WHEN** a pin is set on a store whose oldest record's state was dropped by the budget
- **THEN** kept records get their previews and the oldest record is marked not kept

#### Scenario: Unpin [unit]
- **WHEN** the pin is cleared and another action is pushed
- **THEN** the new record has no `pinned` and no path is read
