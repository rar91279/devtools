## ADDED Requirements

### Requirement: Most updated order
The Components search SHALL accept the qualifier `sort:updates`, which lists the rows that pass the rest of the search and have an update count as a flat list ordered by count, highest first (ties in tree order), and leaves out rows without a count; the unknown-filter message SHALL name it.

#### Scenario: Ordered flat [unit]
- **WHEN** rows `a`, `b` and `c` have update counts 1, 7 and 3 and the search is `sort:updates`
- **THEN** the tree shows `b`, `c`, `a`, all at the first level, each counted as a match

#### Scenario: Rows without updates left out [unit]
- **WHEN** the search is `is:updated sort:updates` or `sort:updates` and row `d` has no count
- **THEN** `d` is not listed

#### Scenario: Most updated first [e2e]
- **WHEN** on the v2 fixture with Track updates on the user clicks the counter 5 times and searches `sort:updates`
- **THEN** the first row is the counter component

#### Scenario: Aurelia 1 most updated first [e2e]
- **WHEN** the same is done on the v1 fixture
- **THEN** the first row is the counter component
