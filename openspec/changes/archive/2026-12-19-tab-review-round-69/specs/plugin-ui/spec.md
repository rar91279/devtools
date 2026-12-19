## ADDED Requirements

### Requirement: No repeated plugin title
`<plugin-content>` SHALL NOT show a section title equal to its result's label, since the panel already names it.

#### Scenario: No repeated plugin title [unit]
- **WHEN** the Cart panel's first section is titled "Cart"
- **THEN** that section shows no title, and a section titled "Items" keeps its title
