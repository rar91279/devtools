## ADDED Requirements

### Requirement: Scrollbar beside the rows only
In Components, Router and Store the search row and the head SHALL stand outside the scrolling area, so its scrollbar stands beside the rows only, also in the History of the Router. A column header SHALL stay in line with its rows.

#### Scenario: Long list [e2e]
- **WHEN** the list is longer than the pane
- **THEN** the scroller starts below the search row, and header and cells start at the same place

### Requirement: Same height and air for menus and bars
Rows of the Columns menu SHALL be as high as rows of the other menus. The address bar of the Router SHALL have the side space of the other bars, `--space-2`.

#### Scenario: Measured [e2e]
- **WHEN** the Columns menu and a "More actions" menu are open one after the other
- **THEN** their rows have the same height
