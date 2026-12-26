## ADDED Requirements

### Requirement: Router attributes stay out of the tree
The tree SHALL leave out the router's own link attributes (`href` and `load` on Aurelia 2, `route-href` on Aurelia 1, by the version of the frame), except while the search matches one or one is selected. No setting SHALL exist for it, and no note SHALL speak of one. Template controllers and all other custom attributes SHALL stay. The command palette and the agent tools SHALL still list them. An app's own attribute with such a name is left out too, because the tree data hold only the name.

#### Scenario: First open [e2e]
- **WHEN** the panel opens on the Aurelia 2 or the Aurelia 1 fixture
- **THEN** no row reads `a[href]`, `a[load]` or `a[route-href]`

#### Scenario: Search [unit]
- **WHEN** the user searches `href`
- **THEN** the `a[href]` rows are matches

#### Scenario: Selected on the page [unit]
- **WHEN** a link with such an attribute is selected from outside the tree
- **THEN** its row is shown and no note about a tree setting appears

#### Scenario: Row in a closed parent [unit]
- **WHEN** a link in the panel selects such an attribute whose parent row is closed
- **THEN** the parent opens and the attribute's row has the focus

#### Scenario: Own attribute [unit]
- **WHEN** a component's template uses the app's attribute `tooltip`
- **THEN** its row is listed

## MODIFIED Requirements

### Requirement: Component count in words
The Components status bar SHALL count custom elements as "<n> components" and custom attributes, without template controllers, as a second item ("19 components" and "4 attributes"), left out when there are none. Only rows that the tree lists without a search SHALL count, so neither router attributes that are not selected nor rows hidden by a tree setting. The tree announcement SHALL use the element count. The tree search field SHALL have the `aria-label` "Find component".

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
- **THEN** the status bar reads "<elements> components", followed by "<attributes> attributes" with the number of listed custom-attribute rows when there are any

#### Scenario: Hidden rows [unit]
- **WHEN** the three Hide settings are on
- **THEN** the status bar counts neither framework elements nor custom attributes
