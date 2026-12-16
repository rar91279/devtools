## ADDED Requirements

### Requirement: Component count counts elements
The Components tab count SHALL count custom elements only and name custom attributes and template controllers together as a second part ("19 components · 28 attributes"), left out when there are none. The search line and the tree announcement SHALL use the element count.

#### Scenario: Mixed tree [unit]
- **WHEN** the tree has 3 custom elements, 2 custom attributes and 1 template controller
- **THEN** the count reads "3 components · 3 attributes"

#### Scenario: Elements only [unit]
- **WHEN** the tree has 1 custom element and nothing else
- **THEN** the count reads "1 component"
