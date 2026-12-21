## MODIFIED Requirements

### Requirement: Page memory row
On cross-origin isolated pages the table SHALL have a row "Page memory" with "<n> MB (measured by Chrome)", or "Measuring… Chrome measures at its next garbage collection, up to 20 s." while measuring. Otherwise there SHALL be no such row and no text about page memory.

#### Scenario: Not isolated [unit]
- **WHEN** the snapshot reports `pageMemory: { state: 'not-isolated' }`
- **THEN** there is no "Page memory" row and no "cross-origin isolated" text in the tab

### Requirement: Creation scope note
The section SHALL say "Record creations to see where Aurelia creates components, views, bindings and subscriptions, with their stacks." and "Recording slows the page until Stop. For the whole JavaScript heap, use Chrome's Memory panel." and, when capped, "Stacks stopped at the limit; totals are still exact."

#### Scenario: Note [unit]
- **WHEN** the section renders before any recording
- **THEN** it contains both sentences of the scope note

### Requirement: Memory notes only where they apply
The creations explanation SHALL show only as the creations empty state. While the leak check is open the Memory toolbar SHALL NOT be rendered.

#### Scenario: Visit after recording [unit]
- **WHEN** the Memory tab shows recorded creations on a page that is not cross-origin isolated
- **THEN** the creations explanation is not rendered, there is no Page memory row and no line under the table
