## MODIFIED Requirements

### Requirement: Computed rows open their source
Each Computed row SHALL have Open in Sources and Open in editor at the right end of the row (shared `open-actions`), opening the getter, or the setter when the property has no getter, on Aurelia 1 and 2. A failure SHALL show "Could not open <name> in Sources: <reason>" where the Lifecycle hooks show theirs.

#### Scenario: Getter in Sources [unit]
- **WHEN** Open in Sources is clicked on the Computed row `doubled`
- **THEN** the debug host is asked `openMemberSource(id, 'doubled')`

#### Scenario: Setter-only accessor [unit]
- **WHEN** the hook reads the member source of an accessor with only a setter
- **THEN** it returns the setter's original function

#### Scenario: Observed getter [unit]
- **WHEN** Aurelia 2 has replaced the getter `doubled` with the instance accessor of its computed observer
- **THEN** the hook returns the class's getter, not the observer's accessor

#### Scenario: Both fixtures [e2e]
- **WHEN** Open in Sources is used on Computed `doubled` of `counter` on the v2 and the Aurelia 1 fixture
- **THEN** Sources opens at the getter

#### Scenario: Computed rows under the filter [e2e]
- **WHEN** the property filter on `counter` is `doub` and then a text only a value holds
- **THEN** the Computed row `doubled` shows for the first and is hidden for the second

#### Scenario: Getter with @computed [unit]
- **WHEN** the member source of an Aurelia 2 getter with `@computed` is read, before and after something observes it
- **THEN** the hook returns the app's getter each time, no getter ran, and the app's own observer of the getter works afterwards
