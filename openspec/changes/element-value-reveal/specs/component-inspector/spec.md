## ADDED Requirements

### Requirement: Element values on the page
A property row whose value is a DOM element SHALL draw the page overlay around that element while the pointer is over the row, when Hover highlight is on, and clear it when the pointer leaves. The row menu of a row whose value is a DOM node SHALL offer "Reveal in Elements", which selects the node in the Elements panel and announces the result. Rows of other types SHALL NOT offer it.

#### Scenario: Hover an element row [e2e]
- **WHEN** the pointer moves over the row of a component property holding an element
- **THEN** the overlay box covers that element, and it goes when the pointer leaves

#### Scenario: Reveal an element value [e2e]
- **WHEN** the user picks Reveal in Elements on that row
- **THEN** the Elements panel selects that element

#### Scenario: Menu only on node rows [unit]
- **WHEN** the row menu opens on a string row
- **THEN** it has no Reveal in Elements item
