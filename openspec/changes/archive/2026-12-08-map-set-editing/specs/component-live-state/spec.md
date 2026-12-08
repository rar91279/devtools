## MODIFIED Requirements

### Requirement: Nested values are edited by path
A nested Bindables or Properties row SHALL be written by `setPropertyPath(componentId, path, value)` from a top-level name. The hook SHALL change an array item with `splice`, a key by assignment and a Map entry's value with `Map.prototype.set` under its original key, SHALL refuse Set items, getter-only and frozen parents with "This value cannot be changed here" and SHALL answer "The value at <path> is no longer there" for a missing step. Pending and errors SHALL match top-level edits.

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

## ADDED Requirements

### Requirement: Map and Set entries are added and deleted
More actions SHALL offer "Add entry" on a Map row (fields "New entry key" and "New entry value"; an existing key replaces its value), "Add item" on a Set row, and "Delete" on each Map entry and Set item, through the Map and Set methods so the app's observers fire. Map keys and Set items SHALL NOT be edited in place.

#### Scenario: Add entry with an existing key [unit]
- **WHEN** Add entry runs with key `admin` on a Map that has it
- **THEN** `Map.prototype.set` replaces the value and no second entry appears

#### Scenario: Set add and delete [unit]
- **WHEN** Add item `x` and then Delete on that item run on a Set
- **THEN** `Set.prototype.add('x')` and `Set.prototype.delete('x')` were called

#### Scenario: Both fixtures [e2e]
- **WHEN** an entry is added to and deleted from `teams[0].roleCounts` on the v2 fixture, and the same on the Aurelia 1 fixture's Map and Set
- **THEN** the page and the inspector show the entry, then no longer
