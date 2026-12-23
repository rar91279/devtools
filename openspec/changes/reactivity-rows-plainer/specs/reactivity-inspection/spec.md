## ADDED Requirements

### Requirement: Array index and element mark on hops
A repeat or `virtual-repeat` hop SHALL carry `index`, the zero-based position of the item, when the repeat's items are an Array and the name read is neither contextual nor destructured; for any other iterable it SHALL have none. A downstream hop to an element SHALL carry `mark`: `#<id>`, or else the first class; hops grouped over several views SHALL keep it only when it is the same for all. Both SHALL leave notes, grouping and hop order as they are. Aurelia 1 and Aurelia 2.

#### Scenario: Index only for an Array [unit]
- **WHEN** a child reads an item of an Array of 4, a keyed Array, a Map, a Set and a number
- **THEN** the first two hops have an `index` and the others have none

#### Scenario: Index of a recycled row [unit]
- **WHEN** a `virtual-repeat` row shows item 42 of 1000
- **THEN** its hop has `index` 41

#### Scenario: Mark [unit]
- **WHEN** bindings target the text of `<div class="user-avatar big">`, an `<input id="nick" class="field">` and a `<b>`
- **THEN** the marks are "user-avatar", "#nick" and none
