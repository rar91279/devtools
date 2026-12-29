## MODIFIED Requirements

### Requirement: Frozen values offer no change
A field that cannot be written, as in a frozen object, SHALL offer neither "Edit value" nor "Delete", in the menu, by key or by click. Copy, Log to console and the sentence why it has no watch SHALL stay. The same SHALL hold for an item of a frozen array. A frozen or sealed array or object SHALL offer no "Add item" and no "Add property". A value of a sealed object SHALL stay editable. Aurelia 1 and Aurelia 2.

#### Scenario: Frozen object [unit]
- **WHEN** `limits` is frozen and `max` is shown
- **THEN** its menu has no "Edit value" and no "Delete", and F2 opens no editor

#### Scenario: Sealed object [unit]
- **WHEN** the holder of the value is sealed
- **THEN** "Edit value" is offered

#### Scenario: In Chrome [e2e]
- **WHEN** the frozen `limits` of the order form is opened, on both fixtures
- **THEN** `maxQuantity` has no "Edit value"

#### Scenario: Frozen array [unit]
- **WHEN** `tags` is a frozen array and its first item is shown, also in a group of a long array
- **THEN** the item has no "Edit value" and no "Delete", F2 opens no editor, and `tags` has no "Add item"

#### Scenario: Sealed array [unit]
- **WHEN** the array is sealed
- **THEN** an item has "Edit value" but no "Delete"

#### Scenario: Typed array [unit]
- **WHEN** the value is a `Uint8Array`
- **THEN** its items stay editable

#### Scenario: Frozen Map [unit]
- **WHEN** a Map is frozen
- **THEN** its entries stay editable and "Add entry" is offered, because a frozen Map can still change

#### Scenario: Frozen array in Chrome [e2e]
- **WHEN** a frozen array of the order form is opened, on both fixtures
- **THEN** its first item has no "Edit value"
