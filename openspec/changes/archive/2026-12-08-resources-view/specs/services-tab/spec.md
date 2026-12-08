## MODIFIED Requirements

### Requirement: Category filters
The tab SHALL offer toggle buttons App (default pressed) and Framework (default not pressed) in a toolbar named "Service categories". Categories combine with OR. Resource registrations SHALL NOT be listed (the Resources tab shows them). Chip state SHALL persist and fall back to the defaults when the stored value is invalid; a stored value from before, with a `resource` field, SHALL still load.

#### Scenario: Defaults hide framework rows
- **WHEN** the Services tab opens with default filters on the fixture
- **THEN** the root list contains `AuthService`, `ApiClient` and `IAppConfig` and no option named starting "IEventAggregator"

#### Scenario: Framework toggle
- **WHEN** the user presses the Framework button
- **THEN** it has `aria-pressed="true"` and an option starting "IEventAggregator" appears

#### Scenario: All categories off
- **WHEN** both buttons are not pressed
- **THEN** the list shows "All categories are filtered out. Turn on App or Framework."

#### Scenario: Old saved filter [unit]
- **WHEN** the stored filter is `{ app: true, framework: true, resource: true }`
- **THEN** App and Framework are pressed and no resource row is listed

### Requirement: Keyboard and narrow layout
The chips SHALL form one tab stop with Left/Right movement, the tree and list SHALL each be one tab stop with arrow, Home/End and type-ahead navigation, Enter on a row SHALL move focus into the detail, and Ctrl/Cmd+F SHALL focus the text filter. At a 380px pane width the tab SHALL have no horizontal scroll.

#### Scenario: Keyboard path
- **WHEN** the user tabs to the chips, toggles Framework twice with Space, types "auth" in the filter, tabs to the list and presses Enter on `AuthService` after it was created
- **THEN** focus lands in the detail and the State region is visible

#### Scenario: Narrow pane
- **WHEN** the panel is 380px wide
- **THEN** `scrollWidth <= clientWidth` for the tab panel and the chips keep the accessible names App and Framework
