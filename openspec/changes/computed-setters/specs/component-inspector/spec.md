## ADDED Requirements

### Requirement: Computed setter rows show and edit their value
A Computed row whose accessor has a getter and a setter SHALL show its current value, read when the section loads, and SHALL be editable in place with the property list's editor for string, number, boolean, null and undefined values, on Aurelia 1 and Aurelia 2. A row whose value is an object or array SHALL NOT be editable. Getter-only rows SHALL keep showing their name only. The row SHALL keep Open in Sources, Open in editor, Log changes, Pause when changes and Log to console.

#### Scenario: Setter row is a typed, editable row [unit]
- **WHEN** `extractComputedProperties` reads a view-model with `get displayName()` / `set displayName(v)` and `get initials()` without a setter
- **THEN** `displayName` has a row with type `string` and `canEdit` true, and `initials` has no row

### Requirement: Computed setter writes
A commit on a Computed setter row SHALL write through the setter (on Aurelia 2 through the property's observer) and the row SHALL then show what the getter returns; a setter that throws SHALL show its message at the row.

#### Scenario: Aurelia 2 write goes through the observer [unit]
- **WHEN** `"Ada"` is committed on the v2 accessor `displayName`
- **THEN** the observer's `setValue` is called with `"Ada"` and the row shows the getter's new value

#### Scenario: Aurelia 1 write runs the setter [unit]
- **WHEN** `"Ada"` is committed on a plain accessor of an Aurelia 1 view-model
- **THEN** the setter runs with `"Ada"`

#### Scenario: Throwing setter [unit]
- **WHEN** the setter throws `Error('read only now')`
- **THEN** the row shows "read only now" and the value is unchanged

#### Scenario: Object value [unit]
- **WHEN** the setter row's current value is an object
- **THEN** the row has no edit control

#### Scenario: Edit through the setter in Chrome [e2e]
- **WHEN** on each fixture the user selects `user-card` and sets Computed `displayName` to `Ada`
- **THEN** the page text bound to the card's `name` reads `Ada` and the row shows `Ada`
