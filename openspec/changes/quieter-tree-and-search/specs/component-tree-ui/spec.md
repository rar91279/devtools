## ADDED Requirements

### Requirement: Template controllers are quiet
In the Components tree the names of template controllers and `au-slot` SHALL have the grey of their condition; components and attributes keep their colour, and the selected row keeps its accent. No row SHALL be hidden or marked by this.

#### Scenario: Colours [unit]
- **WHEN** the tree shows `counter` below `if`
- **THEN** the row of `if` has the class of the quiet name and `counter` has not

### Requirement: The only match is selected
When Find component has exactly one match and no component is selected, the match SHALL be selected as by Enter ("1 of 1") and the focus SHALL stay in the field. An existing selection SHALL never be replaced by typing. A match in another frame than the one the other tabs read SHALL wait for Enter, because going there builds those tabs again.

#### Scenario: Nothing selected [unit]
- **WHEN** the user types a text with one match
- **THEN** its row is selected and the field has the focus

#### Scenario: Something selected [unit]
- **WHEN** `app` is selected and the user types a text with one match
- **THEN** `app` stays selected

## MODIFIED Requirements

### Requirement: Router attributes stay out of the tree
The tree SHALL leave out the router's own link attributes (`href` and `load` on Aurelia 2, `route-href` on Aurelia 1, by the version of the frame), except while the search matches one or one is selected. No setting SHALL exist for it, and no note SHALL speak of one. Template controllers and all other custom attributes SHALL stay. The agent tools SHALL still list them, the command palette once something is typed. An app's own attribute with such a name is left out too: the tree knows only the name.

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
