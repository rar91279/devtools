## MODIFIED Requirements

### Requirement: Component count in words
The Components toolbar SHALL count custom elements as "<n> components" and name custom attributes and template controllers together as a second part ("19 components · 28 attributes"), left out when there are none. The tree announcement SHALL use the element count; the search count title SHALL name both parts ("3 of 19 components · 28 attributes match"). The tree search field SHALL have the `aria-label` "Find component".

#### Scenario: Count [unit]
- **WHEN** the tree has 32 custom elements and nothing else
- **THEN** the toolbar reads "32 components"

#### Scenario: Mixed tree [unit]
- **WHEN** the tree has 3 custom elements, 2 custom attributes and 1 template controller
- **THEN** the count reads "3 components · 3 attributes"

#### Scenario: Elements only [unit]
- **WHEN** the tree has 1 custom element and 1 custom attribute
- **THEN** the count reads "1 component · 1 attribute"

#### Scenario: Both fixtures [e2e]
- **WHEN** the Components tab shows the Aurelia 2 or the Aurelia 1 fixture
- **THEN** the count reads "<elements> components · <attributes> attributes" with the numbers of custom-element and other tree nodes
