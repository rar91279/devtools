## MODIFIED Requirements

### Requirement: Component count in words
The Components status bar SHALL count custom elements as "<n> components" and custom attributes, without template controllers, as a second item ("19 components" and "4 attributes"), left out when there are none. The tree announcement SHALL use the element count. The tree search field SHALL have the `aria-label` "Find component".

#### Scenario: Count [unit]
- **WHEN** the tree has 32 custom elements and nothing else
- **THEN** the status bar reads "32 components"

#### Scenario: Mixed tree [unit]
- **WHEN** the tree has 3 custom elements, 2 custom attributes and 1 template controller
- **THEN** the status items are "3 components" and "2 attributes"

#### Scenario: Elements only [unit]
- **WHEN** the tree has 1 custom element and 1 custom attribute
- **THEN** the status items are "1 component" and "1 attribute"

#### Scenario: Both fixtures [e2e]
- **WHEN** the Components tab shows the Aurelia 2 or the Aurelia 1 fixture
- **THEN** the status bar reads "<elements> components", followed by "<attributes> attributes" with the number of custom-attribute nodes when there are any
