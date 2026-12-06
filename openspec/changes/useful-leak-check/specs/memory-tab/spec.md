## ADDED Requirements

### Requirement: First snapshot summary
After the first snapshot the Memory tab SHALL show one line above the counts table: `On the page: <n> components, <n> bindings. Most used: <name> ×<n>, …` with the five most frequent component names.

#### Scenario: First snapshot [unit]
- **WHEN** the first snapshot counts 3 `user-card`, 2 `counter` and 1 `app`, 6 components and 40 bindings
- **THEN** the line reads `On the page: 6 components, 40 bindings. Most used: user-card ×3, counter ×2, app ×1.`

### Requirement: Change summary
With two or more snapshots the line SHALL read `Since snapshot <n>: ` followed by every count row that changed between the last two snapshots, in table order, as `+<n> <measure>` or `−<n> <measure>` (singular for 1). Components SHALL be followed by up to five changed names in brackets, largest change first, as `<name> +<n>`. Without any change it SHALL read `Nothing changed since snapshot <n>.`

#### Scenario: One more card [unit]
- **WHEN** the second snapshot has one more `user-card` and 12 more bindings
- **THEN** the line reads `Since snapshot 1: +1 component (user-card +1), +12 bindings.`

#### Scenario: One more card in Chrome [e2e]
- **WHEN** the user takes a snapshot, presses Add User and takes another in real DevTools
- **THEN** the line starts with `Since snapshot 1: +1 component (user-card +1)`
