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
