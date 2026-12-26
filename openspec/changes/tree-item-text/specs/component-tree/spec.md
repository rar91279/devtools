## ADDED Requirements

### Requirement: Item text in the snapshot
A component directly in a `repeat` SHALL carry `item`: the value of the repeat's key when it is a text or a number, else its first text on the page, on one line and at most 20 characters. It SHALL be left out when there is neither, and when Hide values hides the key or a property that holds the text. Reading the tree SHALL run no app getter and take at most 10 % longer at 5,000 components.

#### Scenario: Text [unit]
- **WHEN** `user-card` in a `repeat` without a key renders "John Doe"
- **THEN** its node has `item` "John Doe"

#### Scenario: Key [unit]
- **WHEN** the `repeat` on Aurelia 2 has `key: id` and the item's id is 7
- **THEN** its node has `item` "7"

#### Scenario: Hidden value [unit]
- **WHEN** the component's text is the value of its property `token` and Hide values holds `token`
- **THEN** its node has no `item`

#### Scenario: Not repeated [unit]
- **WHEN** a component stands outside a `repeat`
- **THEN** its node has no `item`
