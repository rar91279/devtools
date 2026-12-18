## ADDED Requirements

### Requirement: Notice hidden when its names are in view
When every name the notice for names in more than one container would list is a row of the current list of the selected container, the notice SHALL NOT be shown.

#### Scenario: Names already in view [unit]
- **WHEN** the only name registered in more than one container is `ScopedCounter` and the selected container's list shows its row
- **THEN** no notice is rendered

### Requirement: Detail header state text
The registration detail header SHALL show the lifetime and, for a singleton, its state as one muted text without a border ("singleton · created", "singleton · not created yet"), at every panel width, ellipsized when narrow.

#### Scenario: Narrow panel [unit]
- **WHEN** a created singleton is selected and the tab is narrower than the narrow breakpoint
- **THEN** the header text "singleton · created" is rendered and has no border

## MODIFIED Requirements

### Requirement: Registration detail
Selecting a row SHALL show a read-only Registration section as a facts list (see `devtools-panel` "Detail facts"): origin ("Aurelia" for framework rows, none for app rows), key kind, and `aliasOf` or `count` only where present; no key, lifetime or container row, all without quotes. Instantiated singletons and instances SHALL also show a State section with the shared `<property-list>`, expandable and editable.

#### Scenario: Plain facts [unit]
- **WHEN** a framework `IEventAggregator` singleton is selected
- **THEN** the Registration `dl` has Origin "Aurelia" and Key kind, no Key, Lifetime or Container row, no value in quotes and no Alias or Count row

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

### Requirement: Names registered in more than one container
A row of app origin whose name (without a `#n` copy suffix) is also an app registration of another container of the same app SHALL show "in <n> containers" after its name as muted text, with "also registered in <container labels>" in its title and accessible name, computed from the container list with no extra hook call. Resource rows are not marked; framework rows follow "Framework names in more than one container"; another app root does not count. Aurelia 1 and Aurelia 2.

#### Scenario: Late registration on Aurelia 2 [e2e]
- **WHEN** the v2 fixture is open and the user opens Services
- **THEN** the root row of ScopedCounter (by its fixture name) shows "in 2 containers" and its accessible name contains "also registered in service-scope", and no framework row is marked

#### Scenario: Two NewInstance.of instances on Aurelia 1 [e2e]
- **WHEN** the user selects the `service-scope` container on the v1 fixture
- **THEN** the `ScopedCounter` row shows "in 2 containers" and its accessible name contains "also registered in di-modes"

#### Scenario: Another app's root does not count [unit]
- **WHEN** `Root container` and `Root container (app 2)` both list `SessionStore` in `ownNames.app` and no other container does
- **THEN** neither row is marked

### Requirement: Registration table header
The registration list SHALL have a header row "Service", "Lifetime", "Created", plus "Origin" only while the Framework chip is pressed (otherwise no origin column). A created singleton SHALL show "yes" under Created and a singleton not created yet a muted "no"; other rows show nothing there. Accessible names SHALL stay as today.

#### Scenario: App only [unit]
- **WHEN** the Framework chip is not pressed
- **THEN** the header reads "Service", "Lifetime", "Created" and no row shows an origin

#### Scenario: Not created yet [unit]
- **WHEN** the list shows a singleton that is not created yet
- **THEN** its Created cell reads "no" in the muted colour

### Requirement: Detail toolbar order
The Services detail toolbar SHALL show, from the left, the service name and the lifetime and state text (see "Detail header state text") next to each other, and "Open in Sources" and "Open in editor" at the right end.

#### Scenario: Created singleton [e2e]
- **WHEN** the user selects a singleton that was created
- **THEN** the header text reads "singleton · created" without a border and the open actions end at the toolbar's right edge

### Requirement: Notice for names in more than one container
When the selected container's app has names marked as registered in more than one container, the list SHALL show one line under the list header: "<n> service(s) registered in more than one container:" followed by the first 3 names as links and "+<m> more" for the rest. Activating a name SHALL select the first container (in tree order) that registers it and select its row, turning the App category on and clearing a text filter that would hide it. Without such names the line SHALL NOT be shown.

#### Scenario: Notice on the v2 fixture [e2e]
- **WHEN** the user opens Services on the v2 fixture, where the Root list shows ScopedCounter, and then types a filter that hides every row
- **THEN** no line is shown at first; with the filter the line reads "1 service registered in more than one container:" with the ScopedCounter name as a link, and activating it selects that row in the Root container

#### Scenario: No duplicates [unit]
- **WHEN** no app name is in more than one container of the selected app
- **THEN** no notice is rendered

### Requirement: Framework names in more than one container
While the Framework category is on, a framework row whose name is also a framework registration of another container of the same app SHALL be marked like an app row, and the notice SHALL add a second line "Framework: <n> service(s) registered in more than one container:" with the same links, a link turning the Framework category on when needed. While Framework is off, no framework name SHALL be marked or named. Names Aurelia registers in every component container SHALL never be marked.

#### Scenario: Feature's own event aggregator [e2e]
- **WHEN** on the v2 fixture the user presses Framework in Services with the Root container selected
- **THEN** the `IEventAggregator` row of Root shows "in 2 containers" in the muted colour and no notice is shown, because the list shows `IEventAggregator`

#### Scenario: Framework off by default [unit]
- **WHEN** two containers of one app list `IEventAggregator` in `ownNames.framework` and Framework is off
- **THEN** no "Framework:" line is rendered

#### Scenario: Per-component providers [unit]
- **WHEN** two containers of one app list `INode` and `IController` in `ownNames.framework` and Framework is on
- **THEN** neither row is marked and the "Framework:" line does not name them
