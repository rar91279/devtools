## ADDED Requirements

### Requirement: Columns button at the end of the header row
The Keys and Missing tables' Columns button SHALL sit at the right end of the header row, as in Memory and the other tables, not inside the Key header cell. The Key column handle and the header's context menu SHALL keep working, and no header text SHALL lie under the button, also with columns hidden. Aurelia 1 and Aurelia 2.

#### Scenario: Not in the Key cell [unit]
- **WHEN** the Keys view and the Missing view show rows
- **THEN** neither table's Key header cell contains a `column-menu`, and each table has one `column-menu`

#### Scenario: Place [e2e]
- **WHEN** the i18n Keys view shows the v2 fixture's keys, and the Missing view shows a recorded row
- **THEN** in each table the Columns button's right edge is within 8 px of the header row's right edge, it overlaps the header row vertically, and its left edge is right of the last shown header text
