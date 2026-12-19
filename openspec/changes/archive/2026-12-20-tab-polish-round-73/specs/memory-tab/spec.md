## ADDED Requirements

### Requirement: Creations section header
The creations block SHALL be a shared collapsible section named "Where objects are created": a `section-header` button with `aria-expanded`, a disclosure and the title in sentence case (no uppercase transform), open by default. Starting Record creations SHALL open it. No other Memory heading SHALL be uppercase.

#### Scenario: Header [unit]
- **WHEN** the Memory tab is shown
- **THEN** the region "Where objects are created" has a button with `aria-expanded="true"` whose `.section-title` reads "Where objects are created", and the tab has no `h2`

#### Scenario: Collapse and record [unit]
- **WHEN** the user collapses the section and then presses Record creations
- **THEN** the section is open again

### Requirement: Columns button at the end of the header row
The counts table's Columns button SHALL sit at the right end of the header row, as in the other tables, not inside the Measure header cell, and the Measure column handle SHALL keep working.

#### Scenario: Place [e2e]
- **WHEN** the Memory tab shows two snapshots on the v2 fixture
- **THEN** the Columns button's right edge is within 8 px of the header row's right edge, and the "Measure" text and the button do not overlap
