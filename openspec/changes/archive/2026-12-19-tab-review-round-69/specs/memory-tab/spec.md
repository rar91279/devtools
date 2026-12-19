## MODIFIED Requirements

### Requirement: Memory notes only where they apply
The creations explanation SHALL show only as the creations empty state; on a page that is not cross-origin isolated the "Page memory is only reported on cross-origin isolated pages…" text SHALL be the one line under the table, in place of the Page memory row. While the leak check is open the Memory toolbar SHALL NOT be rendered.

#### Scenario: Visit after recording [unit]
- **WHEN** the Memory tab shows recorded creations on a page that is not cross-origin isolated
- **THEN** the creations explanation is not rendered, there is no Page memory row and the isolation text is the line under the table
