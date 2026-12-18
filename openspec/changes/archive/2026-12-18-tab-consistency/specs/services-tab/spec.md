## MODIFIED Requirements

### Requirement: Category filters
App registrations SHALL always be listed. The tab SHALL offer one chip, Framework (`layer-chip`, default not pressed), that adds Aurelia's own registrations. Resource registrations SHALL NOT be listed (the Resources tab shows them). The Framework state SHALL persist in `au-devtools.services.filters` and fall back to the default when the stored value is invalid; a stored value from before, with an `app` or `resource` field, SHALL still load, and a stored `app: false` SHALL be ignored.

#### Scenario: Defaults hide framework rows
- **WHEN** the Services tab opens with default filters on the fixture
- **THEN** the root list contains `AuthService`, `ApiClient` and `IAppConfig` and no option named starting "IEventAggregator"

#### Scenario: Framework toggle
- **WHEN** the user presses the Framework chip
- **THEN** it has `aria-pressed="true"` and an option starting "IEventAggregator" appears

#### Scenario: All categories off
- **WHEN** the Framework chip is not pressed
- **THEN** app rows are still listed and no text "All categories are filtered out" is shown

#### Scenario: Old saved filter [unit]
- **WHEN** the stored filter is `{ app: true, framework: true, resource: true }`
- **THEN** Framework is pressed and no resource row is listed

#### Scenario: App hidden before [unit]
- **WHEN** the stored filter is `{ app: false, framework: false }`
- **THEN** `AuthService` is listed and there is no App chip

### Requirement: Keyboard and narrow layout
The Framework chip SHALL be one tab stop, the tree and list SHALL each be one tab stop with arrow, Home/End and type-ahead navigation, Enter on a row SHALL move focus into the detail, and Ctrl/Cmd+F SHALL focus the text filter. At a 380px pane width the tab SHALL have no horizontal scroll.

#### Scenario: Keyboard path
- **WHEN** the user tabs to the Framework chip, toggles it twice with Space, types "auth" in the filter, tabs to the list and presses Enter on `AuthService` after it was created
- **THEN** focus lands in the detail and the State region is visible

#### Scenario: Narrow pane
- **WHEN** the panel is 380px wide
- **THEN** `scrollWidth <= clientWidth` for the tab panel and the chip keeps the accessible name Framework

### Requirement: Counts with units
Container tree rows SHALL show their count as "<n> services". The status bar SHALL show "<n> services" for the selected container and, while the Framework chip hides some, "<m> hidden"; the list SHALL have no header row.

#### Scenario: Filtered root [unit]
- **WHEN** the root container has 185 registrations, 11 of them app ones, and Framework is off
- **THEN** the status bar items are "11 services" and "174 hidden", and no `.services-header` exists

### Requirement: Hidden count without resources
The status bar's "N hidden" SHALL count only rows that the Framework chip hides (the text filter's count is the match item); resource rows SHALL NOT be counted.

#### Scenario: Resource rows not hidden [unit]
- **WHEN** a container has 2 app, 3 framework and 4 resource rows and Framework is off
- **THEN** the status bar reads "2 services" and "3 hidden"

### Requirement: Text filter
A search input named "Filter services" SHALL filter rows by case-insensitive substring of name or string key, combined with the Framework chip, update tree counts and the status bar match item, and follow `devtools-panel` "One filter field". With the `.*` toggle on (see ui-theme "Filter regular expression toggle") the text SHALL be matched as a regular expression.

#### Scenario: Filter by name
- **WHEN** the user types "auth"
- **THEN** only the `AuthService` option remains and the status bar match item reads "1 match"

#### Scenario: No match
- **WHEN** the filter matches no row
- **THEN** the list shows `No services match "<text>".`

### Requirement: Registration detail
Selecting a row SHALL show a read-only Registration section as a facts list (see `devtools-panel` "Detail facts"): key, key kind, lifetime, origin ("Aurelia" for framework rows, no row for app rows), container, and `aliasOf` or `count` only where present, all without quotes. Instantiated singletons and instances SHALL also show a State section with the shared `<property-list>`, expandable and editable.

#### Scenario: Plain facts [unit]
- **WHEN** a framework `IEventAggregator` singleton is selected
- **THEN** the Registration `dl` has Origin "Aurelia", no value in quotes and no Alias or Count row

#### Scenario: Instantiated service state
- **WHEN** `AuthService` is created and the user selects it
- **THEN** a region named "State" contains a `property-list` with its properties

#### Scenario: Edit service state
- **WHEN** the user edits a State value of `AuthService`
- **THEN** the hook receives `setServiceProperty` with JSON-encoded arguments and the list is re-read

#### Scenario: Not created yet
- **WHEN** the user selects `AuthService` before first use
- **THEN** the detail shows "Not created yet" and no button matches `/instantiate|resolve/i`

#### Scenario: Transient detail
- **WHEN** the user selects `ApiClient`
- **THEN** the detail shows "A new instance is created on every resolve." and no State section
