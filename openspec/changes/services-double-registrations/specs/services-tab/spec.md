## ADDED Requirements

### Requirement: Names registered in more than one container
A row of app origin whose name (without a `#n` copy suffix) is also an app registration of another container of the same app SHALL show "in <n> containers" after its name in the warning colour, with "also registered in <container labels>" in its title and accessible name, computed from the container list with no extra hook call. Resource rows are not marked; framework rows follow "Framework names in more than one container"; another app root does not count. Aurelia 1 and Aurelia 2.

#### Scenario: Late registration on Aurelia 2 [e2e]
- **WHEN** the v2 fixture is open and the user opens Services
- **THEN** the root row of ScopedCounter (by its fixture name) shows "in 2 containers" and its accessible name contains "also registered in service-scope", and no framework row is marked

#### Scenario: Two NewInstance.of instances on Aurelia 1 [e2e]
- **WHEN** the user selects the `service-scope` container on the v1 fixture
- **THEN** the `ScopedCounter` row shows "in 2 containers" and its accessible name contains "also registered in di-modes"

#### Scenario: Another app's root does not count [unit]
- **WHEN** `Root container` and `Root container (app 2)` both list `SessionStore` in `ownNames.app` and no other container does
- **THEN** neither row is marked

### Requirement: Notice for names in more than one container
When the selected container's app has names marked as registered in more than one container, the list SHALL show one line under the list header: "<n> service(s) registered in more than one container:" followed by the first 3 names as links and "+<m> more" for the rest. Activating a name SHALL select the first container (in tree order) that registers it and select its row, turning the App category on and clearing a text filter that would hide it. Without such names the line SHALL NOT be shown.

#### Scenario: Notice on the v2 fixture [e2e]
- **WHEN** the user opens Services on the v2 fixture
- **THEN** the line reads "1 service registered in more than one container:" with the ScopedCounter name as a link, and activating it selects that row in the Root container

#### Scenario: No duplicates [unit]
- **WHEN** no app name is in more than one container of the selected app
- **THEN** no notice is rendered

### Requirement: Framework names in more than one container
While the Framework category is on, a framework row whose name is also a framework registration of another container of the same app SHALL be marked like an app row, and the notice SHALL add a second line "Framework: <n> service(s) registered in more than one container:" with the same links, a link turning the Framework category on when needed. While Framework is off, no framework name SHALL be marked or named. Names Aurelia registers in every component container SHALL never be marked.

#### Scenario: Feature's own event aggregator [e2e]
- **WHEN** on the v2 fixture the user presses Framework in Services
- **THEN** the notice has the line "Framework: 1 service registered in more than one container:" naming `IEventAggregator`, and the `IEventAggregator` row of Root shows "in 2 containers"

#### Scenario: Framework off by default [unit]
- **WHEN** two containers of one app list `IEventAggregator` in `ownNames.framework` and Framework is off
- **THEN** no "Framework:" line is rendered

#### Scenario: Per-component providers [unit]
- **WHEN** two containers of one app list `INode` and `IController` in `ownNames.framework` and Framework is on
- **THEN** neither row is marked and the "Framework:" line does not name them

### Requirement: Registered in
Selecting a marked row SHALL add a "Registered in" group to the Registration section, read with one `listRegistrations` call per container of the app that registers the name, with one row "<container> · <lifetime> · <created | not created yet>" per container (the state only for singletons), each a link that selects that container and row, and one sentence under the rows saying how many instances exist.

#### Scenario: One created, one waiting [e2e]
- **WHEN** the user selects the ScopedCounter row in the v2 Root container
- **THEN** "Registered in" lists "Root container · singleton · created" and "service-scope · singleton · not created yet", and the sentence reads "One instance, in Root container. service-scope registered it too, but nothing resolved it there yet; the first resolve there creates a second instance."

#### Scenario: Transient in two containers [unit]
- **WHEN** the marked registration is transient in both containers
- **THEN** the rows show "transient" without a state and no sentence is shown

#### Scenario: Two instances [e2e]
- **WHEN** the user selects `ScopedCounter` in `service-scope` on the v1 fixture
- **THEN** the sentence reads "2 instances exist, one per container."

### Requirement: Matches in other containers
When the text filter hides every row of the selected container while other containers have matching rows under the active categories, the empty message SHALL add "Found in <container labels>." with each label a link selecting that container, keeping the filter.

#### Scenario: Filter with Root selected on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture the user types "ScopedCounter" with the Root container selected
- **THEN** the message reads `No services match "ScopedCounter". Found in service-scope, di-modes.` and activating `di-modes` selects that container with the row listed
