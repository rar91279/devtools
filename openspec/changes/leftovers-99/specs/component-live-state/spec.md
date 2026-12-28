## ADDED Requirements

### Requirement: Frozen values offer no change
A field that cannot be written, as in a frozen object, SHALL offer neither "Edit value" nor "Delete", in the menu, by key or by click. Copy, Log to console and the sentence why it has no watch SHALL stay. A value of a sealed object SHALL stay editable. Aurelia 1 and Aurelia 2.

#### Scenario: Frozen object [unit]
- **WHEN** `limits` is frozen and `max` is shown
- **THEN** its menu has no "Edit value" and no "Delete", and F2 opens no editor

#### Scenario: Sealed object [unit]
- **WHEN** the holder of the value is sealed
- **THEN** "Edit value" is offered

#### Scenario: In Chrome [e2e]
- **WHEN** the frozen `limits` of the order form is opened, on both fixtures
- **THEN** `maxQuantity` has no "Edit value"
