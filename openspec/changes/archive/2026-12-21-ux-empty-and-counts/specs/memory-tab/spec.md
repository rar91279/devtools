## MODIFIED Requirements

### Requirement: First snapshot summary
After the first snapshot the Memory tab SHALL show one line above the counts table: `On the page: <n> components, <n> bindings. Most used: <name> (<n> instances), …` with the five most frequent component names; a name counted once SHALL show without a count.

#### Scenario: First snapshot [unit]
- **WHEN** the first snapshot counts 3 `user-card`, 2 `counter` and 1 `app`, 6 components and 40 bindings
- **THEN** the line reads `On the page: 6 components, 40 bindings. Most used: user-card (3 instances), counter (2 instances), app.`
