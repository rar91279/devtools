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

#### Scenario: The page takes the edit [unit]
- **WHEN** a value of a sealed object, an item of a sealed array or the value of an entry of a frozen Map is edited
- **THEN** the page has the new value, and "Add" or "Delete" sent to a sealed or frozen object or array is refused and changes nothing

#### Scenario: Frozen Map [unit]
- **WHEN** a Map is frozen
- **THEN** its entries stay editable and "Add entry" is offered, because a frozen Map can still change

#### Scenario: Frozen array in Chrome [e2e]
- **WHEN** a frozen array of the order form is opened, on both fixtures
- **THEN** its first item has no "Edit value"

### Requirement: Nested values are edited by path
A nested Bindables or Properties row SHALL be written by `setPropertyPath(componentId, path, value)` from a top-level name. The hook SHALL change an array item with `splice`, a key by assignment and a Map entry's value with `Map.prototype.set` under its original key, SHALL refuse Set items, getters, frozen objects and arrays with "This value cannot be changed here" and SHALL answer "The value at <path> is no longer there" for a missing step. Pending and errors SHALL match top-level edits.

#### Scenario: Object key updates the page [e2e]
- **WHEN** the user expands `app` > `users` > `0` and edits `name` to `Ann`
- **THEN** the first `user-card` on the page shows `Ann` within 500 ms

#### Scenario: Array item through splice [unit]
- **WHEN** `setPropertyPath(id, ['tags', 1], 'b')` runs on a view-model whose `tags` array has a `splice` spy
- **THEN** `splice` was called with `(1, 1, 'b')` and the result is `{ ok: true }`

#### Scenario: Missing step [unit]
- **WHEN** `setPropertyPath(id, ['users', 5, 'name'], 'x')` runs and `users` has 2 items
- **THEN** it returns `{ error: 'The value at users[5].name is no longer there' }`

#### Scenario: Map refused [unit]
- **WHEN** a path step into a Map or a Set is a plain name or number instead of an entry segment
- **THEN** it returns `{ error: 'This value cannot be changed here' }`

#### Scenario: Map entry value [unit]
- **WHEN** the value of the `roleCounts` entry with key `admin` is edited to 5
- **THEN** `Map.prototype.set` was called with the original key and 5

#### Scenario: Map entry gone [unit]
- **WHEN** the entry's key was deleted from the Map after the row was shown
- **THEN** it returns `{ error: 'The value at roleCounts[2] is no longer there' }` and the Map is unchanged

#### Scenario: Object key by identity [unit]
- **WHEN** a Map has two object keys with the same preview and the second entry is edited
- **THEN** only the second key's value changes

#### Scenario: Edit in the page [e2e]
- **WHEN** a `teams[0].roleCounts` value is edited on the v2 fixture (`?scopes`)
- **THEN** the page's rendered count for that role changes
