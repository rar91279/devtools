## ADDED Requirements

### Requirement: Change row words
A watched-change row SHALL show the type word "Change" and `<old> → <new>` as its summary, and its detail SHALL show the old and new value as property rows. The Events chip title SHALL say that it also shows watched property changes.

#### Scenario: Two clicks on a watched counter [e2e]
- **WHEN** Log changes is on for the counter's `value`, the Timeline records and + is clicked twice
- **THEN** two Change rows read `1 → 2` and `2 → 3`
